import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export const generateInvoicePDF = async (invoice, items) => {
    const htmlRows = items.map(item => `
    <tr>
      <td>${item.product.name}</td>
      <td>${item.quantity}</td>
      <td>₹${item.product.price.toFixed(2)}</td>
      <td>${item.product.gst_rate}%</td>
      <td>₹${(item.quantity * item.product.price).toFixed(2)}</td>
    </tr>
  `).join('');

    const htmlContent = `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
        <style>
          body { font-family: 'Helvetica Neue', 'Helvetica', Arial, sans-serif; padding: 40px; }
          .header { text-align: center; margin-bottom: 40px; }
          .title { font-size: 32px; font-weight: bold; color: #333; }
          .inv-details { margin-bottom: 30px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background-color: #f2f2f7; color: #333; }
          .totals { width: 50%; float: right; }
          .totals-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
          .grand-total { font-weight: bold; font-size: 20px; border-top: 2px solid #333; padding-top: 12px; margin-top: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">INVOICE</div>
        </div>
        
        <div class="inv-details">
          <strong>Invoice Number:</strong> ${invoice.invoice_number}<br>
          <strong>Date:</strong> ${new Date(invoice.created_at).toLocaleDateString()}<br>
          <strong>Payment Mode:</strong> ${invoice.payment_mode || 'Cash'}
        </div>

        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Price</th>
              <th>GST</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${htmlRows}
          </tbody>
        </table>

        <div class="totals">
          <div class="totals-row">
            <span>Subtotal</span>
            <span>₹${invoice.subtotal.toFixed(2)}</span>
          </div>
          <div class="totals-row">
            <span>CGST</span>
            <span>₹${invoice.cgst_total.toFixed(2)}</span>
          </div>
          <div class="totals-row">
            <span>SGST</span>
            <span>₹${invoice.sgst_total.toFixed(2)}</span>
          </div>
          <div class="totals-row">
            <span>IGST</span>
            <span>₹${invoice.igst_total.toFixed(2)}</span>
          </div>
          <div class="totals-row grand-total">
            <span>Grand Total</span>
            <span>₹${invoice.grand_total.toFixed(2)}</span>
          </div>
        </div>
      </body>
    </html>
  `;

    try {
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (error) {
        console.error("Error generating or sharing PDF", error);
        throw error;
    }
};
