import * as SQLite from 'expo-sqlite';

let dbInstance = null;

export const getDB = () => {
    if (!dbInstance) {
        dbInstance = SQLite.openDatabaseSync('billingApp_v2.db'); // new db name to avoid migration issues
    }
    return dbInstance;
};

export const initDB = () => {
    const db = getDB();

    db.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    -- Customers
    CREATE TABLE IF NOT EXISTS Customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      gstin TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Products: only cost_price stored, NO selling price
    CREATE TABLE IF NOT EXISTS Products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT,
      barcode TEXT,
      unit TEXT DEFAULT 'pcs',
      cost_price REAL NOT NULL DEFAULT 0,
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      image_uri TEXT
    );

    -- Invoices: tracks billing total, payment received, due
    CREATE TABLE IF NOT EXISTS Invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT UNIQUE NOT NULL,
      customer_id INTEGER,
      customer_name TEXT,
      total_amount REAL NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL DEFAULT 0,
      due_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'unpaid' CHECK(status IN ('paid', 'partial', 'unpaid')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(customer_id) REFERENCES Customers(id) ON DELETE SET NULL
    );

    -- InvoiceItems: selling_price entered by user per item, cost_price snapshot
    CREATE TABLE IF NOT EXISTS InvoiceItems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      cost_price REAL NOT NULL,
      selling_price REAL NOT NULL,
      total_amount REAL NOT NULL,
      profit REAL NOT NULL,
      FOREIGN KEY(invoice_id) REFERENCES Invoices(id) ON DELETE CASCADE,
      FOREIGN KEY(product_id) REFERENCES Products(id)
    );

    -- Payments: full payment history per invoice
    CREATE TABLE IF NOT EXISTS Payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      mode TEXT NOT NULL DEFAULT 'Cash' CHECK(mode IN ('Cash', 'Online')),
      prev_balance REAL NOT NULL DEFAULT 0,
      updated_balance REAL NOT NULL DEFAULT 0,
      paid_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(invoice_id) REFERENCES Invoices(id) ON DELETE CASCADE
    );

    -- BalanceTracking: stores starting and current balance for Cash and Online
    CREATE TABLE IF NOT EXISTS BalanceTracking (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL UNIQUE CHECK(mode IN ('Cash', 'Online')),
      starting_balance REAL NOT NULL DEFAULT 0,
      current_balance REAL NOT NULL DEFAULT 0,
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

    // Safe migrations for existing databases
    try { db.execSync(`ALTER TABLE Products ADD COLUMN unit TEXT DEFAULT 'pcs';`); } catch (_) { }
    try { db.execSync(`CREATE TABLE IF NOT EXISTS BalanceTracking (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL UNIQUE CHECK(mode IN ('Cash', 'Online')),
      starting_balance REAL NOT NULL DEFAULT 0,
      current_balance REAL NOT NULL DEFAULT 0,
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
    );`); } catch (_) { }

    // Add prev_balance and updated_balance columns to Payments if they don't exist
    try { db.execSync(`ALTER TABLE Payments ADD COLUMN prev_balance REAL NOT NULL DEFAULT 0;`); } catch (_) { }
    try { db.execSync(`ALTER TABLE Payments ADD COLUMN updated_balance REAL NOT NULL DEFAULT 0;`); } catch (_) { }

    // Initialize balance tracking if empty
    const checkBalance = db.getFirstSync('SELECT COUNT(*) as count FROM BalanceTracking');
    if (checkBalance.count === 0) {
        try {
            db.runSync('INSERT INTO BalanceTracking (mode, starting_balance, current_balance) VALUES (?, ?, ?)', 'Cash', 0, 0);
            db.runSync('INSERT INTO BalanceTracking (mode, starting_balance, current_balance) VALUES (?, ?, ?)', 'Online', 0, 0);
        } catch (_) { }
    }
};
