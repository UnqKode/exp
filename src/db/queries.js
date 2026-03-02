import { getDB } from './schema';

// Helper: Ensure balance record exists, create if missing
const ensureBalance = (mode) => {
    const db = getDB();
    let balance = db.getFirstSync('SELECT * FROM BalanceTracking WHERE mode = ?', mode);
    if (!balance) {
        try {
            db.runSync('INSERT INTO BalanceTracking (mode, starting_balance, current_balance) VALUES (?, ?, ?)', mode, 0, 0);
            balance = db.getFirstSync('SELECT * FROM BalanceTracking WHERE mode = ?', mode);
        } catch (_) {
            // If insert fails (duplicate), retrieve it
            balance = db.getFirstSync('SELECT * FROM BalanceTracking WHERE mode = ?', mode);
        }
    }
    return balance;
};

export const dbQueries = {

    // ─── Customers ───────────────────────────────────────────────────────────
    getCustomers: () => {
        return getDB().getAllSync('SELECT * FROM Customers ORDER BY name ASC');
    },

    addCustomer: (name, phone, email, address, gstin) => {
        return getDB().runSync(
            'INSERT INTO Customers (name, phone, email, address, gstin) VALUES (?, ?, ?, ?, ?)',
            name ?? null, phone ?? null, email ?? null, address ?? null, gstin ?? null
        );
    },

    deleteCustomer: (id) => {
        return getDB().runSync('DELETE FROM Customers WHERE id = ?', id);
    },

    // ─── Products ────────────────────────────────────────────────────────────
    getProducts: () => {
        return getDB().getAllSync('SELECT * FROM Products ORDER BY name ASC');
    },

    addProduct: (name, sku, barcode, unit, cost_price, stock_quantity, image_uri) => {
        return getDB().runSync(
            'INSERT INTO Products (name, sku, barcode, unit, cost_price, stock_quantity, image_uri) VALUES (?, ?, ?, ?, ?, ?, ?)',
            name ?? null, sku ?? null, barcode ?? null, unit ?? 'pcs', cost_price ?? 0, stock_quantity ?? 0, image_uri ?? null
        );
    },

    deleteProduct: (id) => {
        return getDB().runSync('DELETE FROM Products WHERE id = ?', id);
    },

    updateProduct: (id, name, sku, barcode, unit, cost_price, stock_quantity, image_uri) => {
        return getDB().runSync(
            'UPDATE Products SET name=?, sku=?, barcode=?, unit=?, cost_price=?, stock_quantity=?, image_uri=? WHERE id=?',
            name ?? null, sku ?? null, barcode ?? null, unit ?? 'pcs',
            cost_price ?? 0, stock_quantity ?? 0, image_uri ?? null, id
        );
    },

    getStockSummary: () => {
        const row = getDB().getFirstSync(
            'SELECT SUM(stock_quantity * cost_price) as total_stock_value, SUM(stock_quantity) as total_units FROM Products'
        );
        return row || { total_stock_value: 0, total_units: 0 };
    },

    // ─── Invoices ────────────────────────────────────────────────────────────
    /**
     * Create a new invoice transactionally.
     * items: [{ product: { id, name, cost_price, stock_quantity }, quantity, sellingPrice }]
     * paymentCash: amount paid by cash
     * paymentOnline: amount paid online
     */
    createInvoice: (customerId, customerName, items, paymentCash, paymentOnline) => {
        const db = getDB();
        db.execSync('BEGIN TRANSACTION;');
        try {
            // Validate stock first
            for (const item of items) {
                const product = db.getFirstSync('SELECT stock_quantity FROM Products WHERE id = ?', item.product.id);
                if (!product || product.stock_quantity < item.quantity) {
                    throw new Error(`Insufficient stock for "${item.product.name}". Available: ${product?.stock_quantity ?? 0}`);
                }
            }

            // Calculate totals
            let totalAmount = 0;
            let totalProfit = 0;
            for (const item of items) {
                totalAmount += item.sellingPrice * item.quantity;
                totalProfit += (item.sellingPrice - item.product.cost_price) * item.quantity;
            }

            const amountPaid = (paymentCash || 0) + (paymentOnline || 0);
            const dueAmount = totalAmount - amountPaid;
            const status = dueAmount <= 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid';

            const invoiceNumber = `INV-${Date.now()}`;
            const inv = db.runSync(
                `INSERT INTO Invoices (invoice_number, customer_id, customer_name, total_amount, amount_paid, due_amount, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                invoiceNumber, customerId ?? null, customerName ?? null,
                totalAmount, amountPaid, Math.max(0, dueAmount), status
            );
            const invoiceId = inv.lastInsertRowId;

            // Insert line items + deduct stock
            for (const item of items) {
                const lineTotal = item.sellingPrice * item.quantity;
                const lineProfit = (item.sellingPrice - item.product.cost_price) * item.quantity;
                db.runSync(
                    `INSERT INTO InvoiceItems (invoice_id, product_id, product_name, quantity, cost_price, selling_price, total_amount, profit)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    invoiceId, item.product.id, item.product.name, item.quantity,
                    item.product.cost_price, item.sellingPrice, lineTotal, lineProfit
                );
                db.runSync(
                    'UPDATE Products SET stock_quantity = stock_quantity - ? WHERE id = ?',
                    item.quantity, item.product.id
                );
            }

            // Insert payment records with balance tracking
            if ((paymentCash || 0) > 0) {
                const cashBalance = ensureBalance('Cash');
                const cashPrevBalance = cashBalance?.current_balance || 0;
                const cashUpdatedBalance = cashPrevBalance + paymentCash;
                db.runSync(
                    'INSERT INTO Payments (invoice_id, amount, mode, prev_balance, updated_balance) VALUES (?, ?, ?, ?, ?)',
                    invoiceId, paymentCash, 'Cash', cashPrevBalance, cashUpdatedBalance
                );
                db.runSync(
                    'UPDATE BalanceTracking SET current_balance = ?, last_updated = CURRENT_TIMESTAMP WHERE mode = ?',
                    cashUpdatedBalance, 'Cash'
                );
            }
            if ((paymentOnline || 0) > 0) {
                const onlineBalance = ensureBalance('Online');
                const onlinePrevBalance = onlineBalance?.current_balance || 0;
                const onlineUpdatedBalance = onlinePrevBalance + paymentOnline;
                db.runSync(
                    'INSERT INTO Payments (invoice_id, amount, mode, prev_balance, updated_balance) VALUES (?, ?, ?, ?, ?)',
                    invoiceId, paymentOnline, 'Online', onlinePrevBalance, onlineUpdatedBalance
                );
                db.runSync(
                    'UPDATE BalanceTracking SET current_balance = ?, last_updated = CURRENT_TIMESTAMP WHERE mode = ?',
                    onlineUpdatedBalance, 'Online'
                );
            }

            db.execSync('COMMIT;');
            return { invoiceId, invoiceNumber, totalAmount, amountPaid, dueAmount, totalProfit };

        } catch (e) {
            db.execSync('ROLLBACK;');
            throw e;
        }
    },

    /**
     * Delete an invoice — restores all stock, deducts payments from balance transactionally.
     * If any operation fails, invoice is NOT deleted.
     */
    deleteInvoice: (invoiceId) => {
        const db = getDB();
        db.execSync('BEGIN TRANSACTION;');
        try {
            const items = db.getAllSync('SELECT * FROM InvoiceItems WHERE invoice_id = ?', invoiceId);
            // Restore stock for each item
            for (const item of items) {
                db.runSync(
                    'UPDATE Products SET stock_quantity = stock_quantity + ? WHERE id = ?',
                    item.quantity, item.product_id
                );
            }

            // Get all payments for this invoice and deduct from balances
            const payments = db.getAllSync('SELECT * FROM Payments WHERE invoice_id = ?', invoiceId);
            for (const payment of payments) {
                const balance = db.getFirstSync('SELECT * FROM BalanceTracking WHERE mode = ?', payment.mode);
                if (balance) {
                    const newBalance = balance.current_balance - payment.amount;
                    db.runSync(
                        'UPDATE BalanceTracking SET current_balance = ?, last_updated = CURRENT_TIMESTAMP WHERE mode = ?',
                        newBalance, payment.mode
                    );
                }
            }

            // Delete invoice (cascades to items and payments via FK ON DELETE CASCADE)
            db.runSync('DELETE FROM Invoices WHERE id = ?', invoiceId);
            db.execSync('COMMIT;');
        } catch (e) {
            db.execSync('ROLLBACK;');
            throw e;
        }
    },

    /**
     * Add a payment to an existing invoice, updating due and status.
     */
    addPayment: (invoiceId, amount, mode) => {
        const db = getDB();
        db.execSync('BEGIN TRANSACTION;');
        try {
            const invoice = db.getFirstSync('SELECT * FROM Invoices WHERE id = ?', invoiceId);
            if (!invoice) throw new Error('Invoice not found');

            const newPaid = invoice.amount_paid + amount;
            const newDue = Math.max(0, invoice.total_amount - newPaid);
            const newStatus = newDue <= 0 ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

            db.runSync(
                'UPDATE Invoices SET amount_paid = ?, due_amount = ?, status = ? WHERE id = ?',
                newPaid, newDue, newStatus, invoiceId
            );

            // Get or create balance and calculate updated balance
            const balance = ensureBalance(mode || 'Cash');
            const prevBalance = balance?.current_balance || 0;
            const updatedBalance = prevBalance + amount;

            db.runSync(
                'INSERT INTO Payments (invoice_id, amount, mode, prev_balance, updated_balance) VALUES (?, ?, ?, ?, ?)',
                invoiceId, amount, mode || 'Cash', prevBalance, updatedBalance
            );

            // Update balance tracking
            db.runSync(
                'UPDATE BalanceTracking SET current_balance = ?, last_updated = CURRENT_TIMESTAMP WHERE mode = ?',
                updatedBalance, mode || 'Cash'
            );

            db.execSync('COMMIT;');
        } catch (e) {
            db.execSync('ROLLBACK;');
            throw e;
        }
    },

    // Clear all remaining due on an invoice in one shot
    clearDue: (invoiceId, mode = 'Cash') => {
        const db = getDB();
        db.execSync('BEGIN TRANSACTION;');
        try {
            const invoice = db.getFirstSync('SELECT * FROM Invoices WHERE id = ?', invoiceId);
            if (!invoice) throw new Error('Invoice not found');
            if (invoice.due_amount <= 0) return;

            db.runSync('UPDATE Invoices SET amount_paid = total_amount, due_amount = 0, status = ? WHERE id = ?', 'paid', invoiceId);
            db.runSync('INSERT INTO Payments (invoice_id, amount, mode) VALUES (?, ?, ?)', invoiceId, invoice.due_amount, mode);
            db.execSync('COMMIT;');
        } catch (e) {
            db.execSync('ROLLBACK;');
            throw e;
        }
    },

    // Increase or decrease stock quantity for a product
    adjustStock: (productId, delta) => {
        const db = getDB();
        const product = db.getFirstSync('SELECT stock_quantity FROM Products WHERE id = ?', productId);
        if (!product) throw new Error('Product not found');
        const newQty = Math.max(0, product.stock_quantity + delta);
        db.runSync('UPDATE Products SET stock_quantity = ? WHERE id = ?', newQty, productId);
        return newQty;
    },

    getInvoices: (limit = 50, startDate = null) => {
        if (startDate) {
            return getDB().getAllSync(
                'SELECT * FROM Invoices WHERE created_at >= ? ORDER BY created_at DESC LIMIT ?',
                startDate, limit
            );
        }
        return getDB().getAllSync('SELECT * FROM Invoices ORDER BY created_at DESC LIMIT ?', limit);
    },

    getInvoiceDetail: (invoiceId) => {
        const db = getDB();
        const invoice = db.getFirstSync('SELECT * FROM Invoices WHERE id = ?', invoiceId);
        const items = db.getAllSync('SELECT * FROM InvoiceItems WHERE invoice_id = ?', invoiceId);
        const payments = db.getAllSync('SELECT * FROM Payments WHERE invoice_id = ? ORDER BY paid_at ASC', invoiceId);
        return { invoice, items, payments };
    },

    // Search invoices by customer name or item name, optionally filter by status
    searchInvoices: (query = '', status = 'all', startDate = null) => {
        const db = getDB();
        const q = `%${query}%`;
        let sql = `
            SELECT DISTINCT i.*
            FROM Invoices i
            LEFT JOIN InvoiceItems ii ON ii.invoice_id = i.id
            WHERE (i.customer_name LIKE ? OR ii.product_name LIKE ?)
        `;
        const params = [q, q];
        if (status && status !== 'all') { sql += ` AND i.status = ?`; params.push(status); }
        if (startDate) { sql += ` AND i.created_at >= ?`; params.push(startDate); }
        sql += ` ORDER BY i.created_at DESC LIMIT 100`;
        return db.getAllSync(sql, ...params);
    },

    // Per-customer analytics: total billed, paid, due, profit
    getCustomerAnalytics: () => {
        return getDB().getAllSync(`
            SELECT
                COALESCE(i.customer_name, 'Walk-in') as customer_name,
                COUNT(i.id) as invoice_count,
                SUM(i.total_amount) as total_billed,
                SUM(i.amount_paid) as total_paid,
                SUM(i.due_amount) as total_due,
                SUM(ii.profit) as total_profit
            FROM Invoices i
            LEFT JOIN InvoiceItems ii ON ii.invoice_id = i.id
            GROUP BY COALESCE(i.customer_name, 'Walk-in')
            ORDER BY total_billed DESC
        `);
    },

    // Per-product analytics: total sold, revenue, profit
    getProductAnalytics: () => {
        return getDB().getAllSync(`
            SELECT
                ii.product_name,
                SUM(ii.quantity) as total_sold,
                SUM(ii.total_amount) as total_revenue,
                SUM(ii.profit) as total_profit,
                AVG(ii.selling_price) as avg_selling_price,
                ii.cost_price
            FROM InvoiceItems ii
            GROUP BY ii.product_name
            ORDER BY total_revenue DESC
        `);
    },

    getDueInvoices: (startDate = null) => {
        if (startDate) {
            return getDB().getAllSync(
                'SELECT * FROM Invoices WHERE due_amount > 0 AND created_at >= ? ORDER BY created_at DESC',
                startDate
            );
        }
        return getDB().getAllSync('SELECT * FROM Invoices WHERE due_amount > 0 ORDER BY created_at DESC');
    },

    // ─── Analytics ───────────────────────────────────────────────────────────
    getAnalyticsSummary: (startDate = null) => {
        const db = getDB();
        const dateFilter = startDate ? `WHERE created_at >= '${startDate}'` : '';
        const itemsDateFilter = startDate
            ? `WHERE ii.invoice_id IN (SELECT id FROM Invoices WHERE created_at >= '${startDate}')`
            : '';
        const paymentsDateFilter = startDate
            ? `WHERE invoice_id IN (SELECT id FROM Invoices WHERE created_at >= '${startDate}')`
            : '';

        const inv = db.getFirstSync(`
            SELECT COUNT(*) as invoice_count, SUM(total_amount) as total_revenue,
                   SUM(amount_paid) as total_collected, SUM(due_amount) as total_due
            FROM Invoices ${dateFilter}
        `);

        const profit = db.getFirstSync(`
            SELECT SUM(ii.profit) as total_profit FROM InvoiceItems ii ${itemsDateFilter}
        `);

        const cash = db.getFirstSync(`
            SELECT SUM(amount) as total FROM Payments WHERE mode = 'Cash' ${paymentsDateFilter ? 'AND ' + paymentsDateFilter.replace('WHERE ', '') : ''}
        `);

        const online = db.getFirstSync(`
            SELECT SUM(amount) as total FROM Payments WHERE mode = 'Online' ${paymentsDateFilter ? 'AND ' + paymentsDateFilter.replace('WHERE ', '') : ''}
        `);

        const stock = db.getFirstSync(
            'SELECT SUM(stock_quantity * cost_price) as total_stock_value FROM Products'
        );

        return {
            invoiceCount: inv?.invoice_count || 0,
            totalRevenue: inv?.total_revenue || 0,
            totalCollected: inv?.total_collected || 0,
            totalDue: inv?.total_due || 0,
            totalProfit: profit?.total_profit || 0,
            cashCollected: cash?.total || 0,
            onlineCollected: online?.total || 0,
            totalStockValue: stock?.total_stock_value || 0,
        };
    },

    getRecentInvoices: (limit = 10) => {
        return getDB().getAllSync(
            'SELECT * FROM Invoices ORDER BY created_at DESC LIMIT ?', limit
        );
    },

    // Detail: all invoices + items + payments for a specific customer name
    getCustomerDetail: (customerName) => {
        const db = getDB();
        const name = customerName === 'Walk-in' ? null : customerName;
        const invoices = name
            ? db.getAllSync(`SELECT * FROM Invoices WHERE customer_name = ? ORDER BY created_at DESC`, name)
            : db.getAllSync(`SELECT * FROM Invoices WHERE customer_name IS NULL ORDER BY created_at DESC`);

        const invoiceIds = invoices.map(i => i.id);
        if (invoiceIds.length === 0) return { invoices: [], items: [], payments: [], summary: {} };

        const placeholders = invoiceIds.map(() => '?').join(',');
        const items = db.getAllSync(
            `SELECT ii.*, i.created_at as invoice_date, i.invoice_number FROM InvoiceItems ii
             JOIN Invoices i ON i.id = ii.invoice_id
             WHERE ii.invoice_id IN (${placeholders}) ORDER BY i.created_at DESC`,
            ...invoiceIds
        );
        const payments = db.getAllSync(
            `SELECT p.*, i.invoice_number FROM Payments p
             JOIN Invoices i ON i.id = p.invoice_id
             WHERE p.invoice_id IN (${placeholders}) ORDER BY p.paid_at DESC`,
            ...invoiceIds
        );
        const summary = db.getFirstSync(
            `SELECT COUNT(*) as invoice_count, SUM(total_amount) as total_billed,
                    SUM(amount_paid) as total_paid, SUM(due_amount) as total_due,
                    SUM(ii.profit) as total_profit
             FROM Invoices i LEFT JOIN InvoiceItems ii ON ii.invoice_id = i.id
             WHERE i.id IN (${placeholders})`,
            ...invoiceIds
        );
        return { invoices, items, payments, summary: summary || {} };
    },

    // Detail: all sales for a specific product name
    getProductDetail: (productName) => {
        const db = getDB();
        const items = db.getAllSync(
            `SELECT ii.*, i.customer_name, i.created_at as invoice_date, i.invoice_number
             FROM InvoiceItems ii JOIN Invoices i ON i.id = ii.invoice_id
             WHERE ii.product_name = ? ORDER BY i.created_at DESC`,
            productName
        );
        const summary = db.getFirstSync(
            `SELECT SUM(ii.quantity) as total_sold,
                    SUM(ii.total_amount) as total_revenue,
                    SUM(ii.profit) as total_profit,
                    MAX(ii.profit) as max_profit,
                    MIN(ii.profit) as min_profit,
                    AVG(ii.selling_price) as avg_selling_price,
                    MAX(ii.selling_price) as max_selling_price,
                    MIN(ii.selling_price) as min_selling_price,
                    COUNT(DISTINCT i.customer_name) as unique_buyers
             FROM InvoiceItems ii JOIN Invoices i ON i.id = ii.invoice_id
             WHERE ii.product_name = ?`,
            productName
        );
        return { items, summary: summary || {} };
    },

    // Get all payments with invoice numbers, ordered by date
    getAllPayments: () => {
        return getDB().getAllSync(`
            SELECT p.id, p.invoice_id, p.amount, p.mode, p.prev_balance, p.updated_balance, p.paid_at, i.invoice_number
            FROM Payments p
            JOIN Invoices i ON i.id = p.invoice_id
            ORDER BY p.paid_at ASC
        `);
    },

    // ─── Balance Tracking ────────────────────────────────────────────────────
    getBalance: (mode) => {
        return getDB().getFirstSync(
            'SELECT * FROM BalanceTracking WHERE mode = ?',
            mode
        );
    },

    getBalances: () => {
        return getDB().getAllSync('SELECT * FROM BalanceTracking ORDER BY mode ASC');
    },

    setStartingBalance: (mode, amount) => {
        const db = getDB();
        const existing = db.getFirstSync('SELECT * FROM BalanceTracking WHERE mode = ?', mode);
        if (existing) {
            db.runSync(
                'UPDATE BalanceTracking SET starting_balance = ?, current_balance = ?, last_updated = CURRENT_TIMESTAMP WHERE mode = ?',
                amount, amount, mode
            );
        } else {
            db.runSync(
                'INSERT INTO BalanceTracking (mode, starting_balance, current_balance) VALUES (?, ?, ?)',
                mode, amount, amount
            );
        }
    },

    updateBalanceAfterPayment: (mode, amount) => {
        const db = getDB();
        const balance = db.getFirstSync('SELECT * FROM BalanceTracking WHERE mode = ?', mode);
        if (balance) {
            const newBalance = balance.current_balance + amount;
            db.runSync(
                'UPDATE BalanceTracking SET current_balance = ?, last_updated = CURRENT_TIMESTAMP WHERE mode = ?',
                newBalance, mode
            );
        }
    },

    // Delete a payment and update balance
    deletePayment: (paymentId) => {
        const db = getDB();
        db.execSync('BEGIN TRANSACTION;');
        try {
            const payment = db.getFirstSync('SELECT * FROM Payments WHERE id = ?', paymentId);
            if (!payment) throw new Error('Payment not found');

            // Subtract from balance
            const balance = db.getFirstSync('SELECT * FROM BalanceTracking WHERE mode = ?', payment.mode);
            if (balance) {
                const newBalance = balance.current_balance - payment.amount;
                db.runSync(
                    'UPDATE BalanceTracking SET current_balance = ?, last_updated = CURRENT_TIMESTAMP WHERE mode = ?',
                    newBalance, payment.mode
                );
            }

            // Update invoice due amount
            const invoice = db.getFirstSync('SELECT * FROM Invoices WHERE id = ?', payment.invoice_id);
            if (invoice) {
                const newAmountPaid = Math.max(0, invoice.amount_paid - payment.amount);
                const newDueAmount = invoice.total_amount - newAmountPaid;
                const newStatus = newDueAmount <= 0 ? 'paid' : newAmountPaid > 0 ? 'partial' : 'unpaid';
                db.runSync(
                    'UPDATE Invoices SET amount_paid = ?, due_amount = ?, status = ? WHERE id = ?',
                    newAmountPaid, newDueAmount, newStatus, payment.invoice_id
                );
            }

            // Delete payment
            db.runSync('DELETE FROM Payments WHERE id = ?', paymentId);
            db.execSync('COMMIT;');
        } catch (e) {
            db.execSync('ROLLBACK;');
            throw e;
        }
    },

    // Clear all payments and reset balances
    clearAllPayments: () => {
        const db = getDB();
        db.execSync('BEGIN TRANSACTION;');
        try {
            // Get all payments before deletion to update invoices
            const payments = db.getAllSync('SELECT * FROM Payments');
            
            // Reset invoice amounts and status
            db.runSync('UPDATE Invoices SET amount_paid = 0, due_amount = total_amount, status = ?', 'unpaid');
            
            // Delete all payments
            db.runSync('DELETE FROM Payments');
            
            // Reset balances to starting balance
            db.runSync(
                'UPDATE BalanceTracking SET current_balance = starting_balance, last_updated = CURRENT_TIMESTAMP'
            );
            
            db.execSync('COMMIT;');
        } catch (e) {
            db.execSync('ROLLBACK;');
            throw e;
        }
    }
};
