import { Button } from "@/components/ui/button";
import { FileText, Printer, Download } from "lucide-react";

interface QuoteData {
  orderNumber?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  organizationName?: string;
  garmentStyle: string;
  garmentColor: string;
  quantity: number;
  printLocations: Array<{ location: string; colors: number }>;
  pricing: {
    garmentTotal: number;
    decorationTotal: number;
    handlingTotal: number;
    overheadAmount: number;
    rushFee: number;
    sizeUpchargeTotal?: number;
    subtotal?: number;
    salesTax?: number;
    total: number;
    pricePerPiece: number;
    feesTotal?: number;
    paidAmount?: number;
    creditCardFeeEnabled?: boolean;
    creditCardFeeRate?: number;
    creditCardFeeAmount?: number;
    customerDiscountPercent?: number;
    customerDiscountAmount?: number;
    manualDiscountAmount?: number;
    manualDiscountType?: string;
    manualDiscountValue?: number;
    manualDiscountNote?: string;
    shippingCost?: number;
  };
  isRushOrder: boolean;
  validDays?: number;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

function formatLocation(location: string): string {
  return location
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function generateQuoteHTML(data: QuoteData): string {
  const today = new Date();
  const validUntil = new Date(today.getTime() + (data.validDays || 30) * 24 * 60 * 60 * 1000);
  const quoteNumber = data.orderNumber || `Q-${Date.now().toString(36).toUpperCase()}`;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Quote ${quoteNumber} - Neighborhood Print Shop</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
          line-height: 1.5; 
          color: #1a1a1a; 
          padding: 40px;
          max-width: 800px;
          margin: 0 auto;
        }
        .header { 
          display: flex; 
          justify-content: space-between; 
          align-items: flex-start; 
          margin-bottom: 40px; 
          padding-bottom: 20px; 
          border-bottom: 2px solid #e5e7eb; 
        }
        .logo { font-size: 24px; font-weight: bold; color: #2563eb; }
        .logo-tagline { font-size: 12px; color: #6b7280; margin-top: 4px; }
        .quote-info { text-align: right; }
        .quote-number { font-size: 20px; font-weight: bold; color: #1a1a1a; }
        .quote-date { font-size: 14px; color: #6b7280; }
        .section { margin-bottom: 30px; }
        .section-title { 
          font-size: 14px; 
          font-weight: 600; 
          text-transform: uppercase; 
          letter-spacing: 0.5px; 
          color: #6b7280; 
          margin-bottom: 12px; 
        }
        .customer-info { background: #f9fafb; padding: 16px; border-radius: 8px; }
        .customer-info p { margin: 4px 0; }
        .customer-info .name { font-weight: 600; font-size: 16px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e5e7eb; }
        th { background: #f9fafb; font-weight: 600; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; }
        .text-right { text-align: right; }
        .totals { margin-top: 20px; }
        .totals-row { display: flex; justify-content: space-between; padding: 8px 0; }
        .totals-row.final { 
          font-size: 18px; 
          font-weight: bold; 
          border-top: 2px solid #1a1a1a; 
          margin-top: 8px; 
          padding-top: 12px; 
        }
        .terms { 
          background: #fef3c7; 
          padding: 16px; 
          border-radius: 8px; 
          font-size: 13px; 
          margin-top: 30px; 
        }
        .terms-title { font-weight: 600; margin-bottom: 8px; }
        .terms ul { margin-left: 20px; }
        .terms li { margin: 4px 0; }
        .footer { 
          margin-top: 40px; 
          padding-top: 20px; 
          border-top: 1px solid #e5e7eb; 
          text-align: center; 
          font-size: 13px; 
          color: #6b7280; 
        }
        .valid-until { color: #dc2626; font-weight: 600; }
        .rush-badge { 
          display: inline-block; 
          background: #fef3c7; 
          color: #92400e; 
          padding: 4px 8px; 
          border-radius: 4px; 
          font-size: 12px; 
          font-weight: 600; 
        }
        @media print {
          body { padding: 20px; }
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="logo">Neighborhood Print Shop</div>
          <div class="logo-tagline">Custom Screen Printing & Apparel</div>
        </div>
        <div class="quote-info">
          <div class="quote-number">Quote #${quoteNumber}</div>
          <div class="quote-date">Date: ${today.toLocaleDateString()}</div>
          <div class="quote-date valid-until">Valid Until: ${validUntil.toLocaleDateString()}</div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">Customer Information</div>
        <div class="customer-info">
          <p class="name">${data.customerName}</p>
          ${data.organizationName ? `<p>${data.organizationName}</p>` : ""}
          <p>${data.customerEmail}</p>
          ${data.customerPhone ? `<p>${data.customerPhone}</p>` : ""}
        </div>
      </div>

      <div class="section">
        <div class="section-title">Order Details ${data.isRushOrder ? '<span class="rush-badge">RUSH ORDER</span>' : ""}</div>
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Details</th>
              <th class="text-right">Qty</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>${data.garmentStyle}</strong></td>
              <td>Color: ${data.garmentColor}</td>
              <td class="text-right">${data.quantity}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="section">
        <div class="section-title">Print Locations</div>
        <table>
          <thead>
            <tr>
              <th>Location</th>
              <th class="text-right">Colors</th>
            </tr>
          </thead>
          <tbody>
            ${data.printLocations
              .map(
                (loc) => `
              <tr>
                <td>${formatLocation(loc.location)}</td>
                <td class="text-right">${loc.colors} color${loc.colors > 1 ? "s" : ""}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>

      <div class="section">
        <div class="section-title">Pricing Summary</div>
        <div class="totals">
          <div class="totals-row">
            <span>Item Total (${data.quantity} pcs)</span>
            <span>${formatCurrency((data.pricing.garmentTotal + data.pricing.decorationTotal + (data.pricing.sizeUpchargeTotal || 0)) + data.pricing.overheadAmount)}</span>
          </div>
          ${
            (data.pricing.sizeUpchargeTotal || 0) > 0
              ? `
          <div class="totals-row" style="font-size: 13px; color: #6b7280; padding-left: 12px;">
            <span>incl. Size Upcharges (2XL+)</span>
            <span>${formatCurrency(data.pricing.sizeUpchargeTotal || 0)}</span>
          </div>
          `
              : ""
          }
          ${
            (data.pricing.feesTotal || 0) > 0
              ? `
          <div class="totals-row">
            <span>Fees</span>
            <span>${formatCurrency(data.pricing.feesTotal || 0)}</span>
          </div>
          `
              : ""
          }
          ${
            data.pricing.rushFee > 0
              ? `
          <div class="totals-row">
            <span>Rush Order Premium (25%)</span>
            <span>${formatCurrency(data.pricing.rushFee)}</span>
          </div>
          `
              : ""
          }
          ${
            data.pricing.subtotal !== undefined
              ? `
          <div class="totals-row">
            <span>Sub Total</span>
            <span>${formatCurrency(data.pricing.subtotal)}</span>
          </div>
          `
              : ""
          }
          <div class="totals-row">
            <span>Tax (7.25%)</span>
            <span>${formatCurrency(data.pricing.salesTax || 0)}</span>
          </div>
          ${
            (data.pricing.shippingCost || 0) > 0
              ? `
          <div class="totals-row">
            <span>Shipping</span>
            <span>${formatCurrency(data.pricing.shippingCost || 0)}</span>
          </div>
          `
              : ""
          }
          ${
            (data.pricing.customerDiscountAmount || 0) > 0
              ? `
          <div class="totals-row" style="color: #16a34a;">
            <span>Customer Discount (${Math.round((data.pricing.customerDiscountPercent || 0) * 100)}%)</span>
            <span>-${formatCurrency(data.pricing.customerDiscountAmount || 0)}</span>
          </div>
          `
              : ""
          }
          ${
            (data.pricing.manualDiscountAmount || 0) > 0
              ? `
          <div class="totals-row" style="color: #16a34a;">
            <span>Discount${data.pricing.manualDiscountType === "percentage" ? ` (${data.pricing.manualDiscountValue}%)` : ""}${data.pricing.manualDiscountNote ? ` — ${data.pricing.manualDiscountNote}` : ""}</span>
            <span>-${formatCurrency(data.pricing.manualDiscountAmount || 0)}</span>
          </div>
          `
              : ""
          }
          ${
            data.pricing.creditCardFeeEnabled && (data.pricing.creditCardFeeAmount || 0) > 0
              ? `
          <div class="totals-row">
            <span>Credit Card Fee (${data.pricing.creditCardFeeRate || 3}%)</span>
            <span>${formatCurrency(data.pricing.creditCardFeeAmount || 0)}</span>
          </div>
          `
              : ""
          }
          <div class="totals-row final">
            <span>Total Due</span>
            <span>${formatCurrency(data.pricing.total)}</span>
          </div>
          <div class="totals-row">
            <span>Paid</span>
            <span>${formatCurrency(data.pricing.paidAmount || 0)}</span>
          </div>
          <div class="totals-row" style="font-weight: 600; color: #2563eb;">
            <span>Amount Outstanding</span>
            <span>${formatCurrency(data.pricing.total - (data.pricing.paidAmount || 0))}</span>
          </div>
        </div>
      </div>

      <div class="terms">
        <div class="terms-title">Terms & Conditions</div>
        <ul>
          <li>This quote is valid for 30 days from the date above</li>
          <li>100% payment due before production begins</li>
          <li>Standard production time: 10-14 business days after proof approval</li>
          ${data.isRushOrder ? "<li>Rush production time: 5-7 business days after proof approval</li>" : ""}
          <li>Artwork must be provided in vector format (AI, EPS, PDF) or high-resolution PNG</li>
          <li>Final pricing may vary based on artwork complexity and final specifications</li>
        </ul>
      </div>

      <div class="footer">
        <p>All proceeds support Home Front ministries' Gospel education and training programs.</p>
        <p style="margin-top: 8px;">Questions? Contact us at support@neighborhoodclt.com</p>
      </div>
    </body>
    </html>
  `;
}

export function QuoteDownloadButton({
  quoteData,
  variant = "default",
}: {
  quoteData: QuoteData;
  variant?: "default" | "outline" | "ghost";
}) {
  const handleDownload = () => {
    const html = generateQuoteHTML(quoteData);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Quote-${quoteData.orderNumber || Date.now()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Button variant={variant} onClick={handleDownload} data-testid="button-download-quote">
      <Download className="h-4 w-4 mr-2" />
      Download Quote
    </Button>
  );
}

export function QuotePrintButton({
  quoteData,
  variant = "default",
}: {
  quoteData: QuoteData;
  variant?: "default" | "outline" | "ghost";
}) {
  const handlePrint = () => {
    const html = generateQuoteHTML(quoteData);
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 250);
    }
  };

  return (
    <Button variant={variant} onClick={handlePrint} data-testid="button-print-quote">
      <Printer className="h-4 w-4 mr-2" />
      Print Quote
    </Button>
  );
}

export function QuotePreviewButton({
  quoteData,
  variant = "default",
}: {
  quoteData: QuoteData;
  variant?: "default" | "outline" | "ghost";
}) {
  const handlePreview = () => {
    const html = generateQuoteHTML(quoteData);
    const previewWindow = window.open("", "_blank");
    if (previewWindow) {
      previewWindow.document.write(html);
      previewWindow.document.close();
    }
  };

  return (
    <Button variant={variant} onClick={handlePreview} data-testid="button-preview-quote">
      <FileText className="h-4 w-4 mr-2" />
      View Quote
    </Button>
  );
}
