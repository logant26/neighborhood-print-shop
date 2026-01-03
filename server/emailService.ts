type EmailTemplate = 'order_confirmation' | 'payment_received' | 'proof_ready' | 'order_shipped' | 'order_status_update';

interface EmailData {
  to: string;
  orderNumber: string;
  customerName?: string;
  trackingNumber?: string;
  proofUrl?: string;
  status?: string;
  totalAmount?: number;
  depositAmount?: number;
}

const emailTemplates: Record<EmailTemplate, { subject: string; getBody: (data: EmailData) => string }> = {
  order_confirmation: {
    subject: 'Order Confirmation - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Thank you for your order with Neighborhood Print Shop!

Order Number: ${data.orderNumber}
${data.totalAmount ? `Total Amount: $${data.totalAmount.toFixed(2)}` : ''}
${data.depositAmount ? `Deposit Paid: $${data.depositAmount.toFixed(2)}` : ''}

You can track your order status at:
${process.env.REPLIT_DEPLOYMENT_URL || 'https://your-site.com'}/track-order?order=${data.orderNumber}

What happens next:
1. Our design team will review your artwork
2. We'll send you a digital proof for approval
3. Once approved, production begins (10-14 business days standard)
4. We'll notify you when your order ships

All proceeds support Home Front ministries' Gospel education and training programs.

Thank you for your support!
Neighborhood Print Shop
    `.trim()
  },
  
  payment_received: {
    subject: 'Payment Received - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

We have received your payment for order ${data.orderNumber}.

${data.depositAmount ? `Amount Received: $${data.depositAmount.toFixed(2)}` : ''}
${data.totalAmount && data.depositAmount && data.totalAmount > data.depositAmount 
  ? `Remaining Balance: $${(data.totalAmount - data.depositAmount).toFixed(2)}` : ''}

Your order is now in our production queue.

Track your order: ${process.env.REPLIT_DEPLOYMENT_URL || 'https://your-site.com'}/track-order?order=${data.orderNumber}

Thank you for your business!
Neighborhood Print Shop
    `.trim()
  },
  
  proof_ready: {
    subject: 'Your Proof is Ready - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Great news! Your digital proof for order ${data.orderNumber} is ready for review.

Please review your proof and approve it so we can begin production:
${data.proofUrl || `${process.env.REPLIT_DEPLOYMENT_URL || 'https://your-site.com'}/track-order?order=${data.orderNumber}`}

Please review carefully for:
- Spelling and text accuracy
- Color representation (note: screen colors may vary from print)
- Design placement
- Size and quantity

Once approved, we cannot make changes to your order.

Thank you!
Neighborhood Print Shop
    `.trim()
  },
  
  order_shipped: {
    subject: 'Your Order Has Shipped - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Your order ${data.orderNumber} has shipped!

${data.trackingNumber ? `Tracking Number: ${data.trackingNumber}` : ''}

You can track your package using the tracking number above.

Thank you for choosing Neighborhood Print Shop. All proceeds support Home Front ministries.

Neighborhood Print Shop
    `.trim()
  },
  
  order_status_update: {
    subject: 'Order Status Update - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Your order ${data.orderNumber} status has been updated.

New Status: ${data.status?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Updated'}

Track your order: ${process.env.REPLIT_DEPLOYMENT_URL || 'https://your-site.com'}/track-order?order=${data.orderNumber}

Thank you!
Neighborhood Print Shop
    `.trim()
  }
};

export async function sendOrderEmail(template: EmailTemplate, data: EmailData): Promise<boolean> {
  const templateConfig = emailTemplates[template];
  if (!templateConfig) {
    console.error(`Email template "${template}" not found`);
    return false;
  }

  const subject = templateConfig.subject;
  const body = templateConfig.getBody(data);

  console.log(`[Email Service] Would send email to ${data.to}:`);
  console.log(`Subject: ${subject}`);
  console.log(`Body preview: ${body.substring(0, 200)}...`);

  return true;
}

export async function sendOrderConfirmation(email: string, orderNumber: string, customerName?: string, totalAmount?: number, depositAmount?: number) {
  return sendOrderEmail('order_confirmation', { to: email, orderNumber, customerName, totalAmount, depositAmount });
}

export async function sendPaymentReceived(email: string, orderNumber: string, customerName?: string, depositAmount?: number, totalAmount?: number) {
  return sendOrderEmail('payment_received', { to: email, orderNumber, customerName, depositAmount, totalAmount });
}

export async function sendProofReady(email: string, orderNumber: string, customerName?: string, proofUrl?: string) {
  return sendOrderEmail('proof_ready', { to: email, orderNumber, customerName, proofUrl });
}

export async function sendOrderShipped(email: string, orderNumber: string, customerName?: string, trackingNumber?: string) {
  return sendOrderEmail('order_shipped', { to: email, orderNumber, customerName, trackingNumber });
}

export async function sendStatusUpdate(email: string, orderNumber: string, status: string, customerName?: string) {
  return sendOrderEmail('order_status_update', { to: email, orderNumber, status, customerName });
}
