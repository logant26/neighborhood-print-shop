import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const ADMIN_EMAIL = 'support@neighborhoodclt.com';
const FROM_EMAIL = 'Neighborhood Print Shop <orders@orders.neighborhoodclt.com>';

// Get the correct site URL for email links
function getSiteUrl(): string {
  // In production, use REPLIT_DOMAINS (comma-separated list of domains)
  if (process.env.REPLIT_DOMAINS) {
    const domains = process.env.REPLIT_DOMAINS.split(',');
    // Use the first domain (primary production domain)
    return `https://${domains[0]}`;
  }
  // In development, use REPLIT_DEV_DOMAIN
  if (process.env.REPLIT_DEV_DOMAIN) {
    return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  }
  // Fallback for local dev
  return 'http://localhost:5000';
}

type EmailTemplate = 'order_confirmation' | 'quote_confirmation' | 'payment_received' | 'proof_ready' | 'order_shipped' | 'order_status_update' | 'admin_new_order' | 'abandoned_cart';

interface EmailData {
  to: string;
  orderNumber: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  trackingNumber?: string;
  proofUrl?: string;
  status?: string;
  totalAmount?: number;
  depositAmount?: number;
  orderDetails?: string;
  cartId?: string;
  garmentInfo?: string;
}

const emailTemplates: Record<EmailTemplate, { subject: (data: EmailData) => string; getBody: (data: EmailData) => string }> = {
  admin_new_order: {
    subject: (data) => `New Order: ${data.orderNumber} - $${data.totalAmount?.toFixed(2) || 'Quote'}`,
    getBody: (data) => `
NEW ORDER RECEIVED

Order Number: ${data.orderNumber}
Date: ${new Date().toLocaleString()}

CUSTOMER INFORMATION
Name: ${data.customerName || 'Not provided'}
Email: ${data.customerEmail || 'Not provided'}
Phone: ${data.customerPhone || 'Not provided'}

ORDER DETAILS
${data.orderDetails || 'See admin dashboard for full details'}

${data.totalAmount ? `Estimated Total: $${data.totalAmount.toFixed(2)}` : ''}

View order in admin dashboard:
${getSiteUrl()}/admin/orders

---
Neighborhood Print Shop - Order Notification
    `.trim()
  },

  order_confirmation: {
    subject: () => 'Order Confirmation - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Thank you for your order with Neighborhood Print Shop!

Order Number: ${data.orderNumber}
${data.totalAmount ? `Total Amount: $${data.totalAmount.toFixed(2)}` : ''}
${data.depositAmount ? `Deposit Paid: $${data.depositAmount.toFixed(2)}` : ''}

You can track your order status at:
${getSiteUrl()}/track-order?order=${data.orderNumber}

What happens next:
1. Our design team will review your artwork
2. We'll send you a digital proof for approval
3. Once approved, production begins (10-14 business days standard)
4. We'll notify you when your order ships

All proceeds support Home Front ministries' Gospel education and training programs.

Thank you for your support!
Neighborhood Print Shop
support@neighborhoodclt.com
    `.trim()
  },

  quote_confirmation: {
    subject: () => 'Quote Request Received - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Thank you for your quote request with Neighborhood Print Shop!

Reference Number: ${data.orderNumber}
${data.totalAmount ? `Estimated Total: $${data.totalAmount.toFixed(2)}` : ''}

You can view your quote details at:
${getSiteUrl()}/track-order?order=${data.orderNumber}

What happens next:
1. Our team will review your artwork and specifications
2. We'll confirm pricing and timeline within 1-2 business days
3. Once you approve and submit payment, production begins
4. Standard production is 10-14 business days

Have questions? Reply to this email or contact us at support@neighborhoodclt.com

All proceeds support Home Front ministries' Gospel education and training programs.

Thank you for considering us!
Neighborhood Print Shop
support@neighborhoodclt.com
    `.trim()
  },
  
  payment_received: {
    subject: () => 'Payment Received - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

We have received your payment for order ${data.orderNumber}.

${data.depositAmount ? `Amount Received: $${data.depositAmount.toFixed(2)}` : ''}
${data.totalAmount && data.depositAmount && data.totalAmount > data.depositAmount 
  ? `Remaining Balance: $${(data.totalAmount - data.depositAmount).toFixed(2)}` : ''}

Your order is now in our production queue.

Track your order: ${getSiteUrl()}/track-order?order=${data.orderNumber}

Thank you for your business!
Neighborhood Print Shop
    `.trim()
  },
  
  proof_ready: {
    subject: () => 'Your Proof is Ready - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Great news! Your digital proof for order ${data.orderNumber} is ready for review.

Please review your proof and approve it so we can begin production:
${data.proofUrl || `${getSiteUrl()}/track-order?order=${data.orderNumber}`}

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
    subject: () => 'Your Order Has Shipped - Neighborhood Print Shop',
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
    subject: () => 'Order Status Update - Neighborhood Print Shop',
    getBody: (data) => `
Dear ${data.customerName || 'Customer'},

Your order ${data.orderNumber} status has been updated.

New Status: ${data.status?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Updated'}

Track your order: ${getSiteUrl()}/track-order?order=${data.orderNumber}

Thank you!
Neighborhood Print Shop
    `.trim()
  },

  abandoned_cart: {
    subject: () => 'You left something behind - Neighborhood Print Shop',
    getBody: (data) => `
Hi ${data.customerName || 'there'},

We noticed you started building a custom order with us but didn't finish. No worries - your progress is saved!

${data.garmentInfo ? `Your selection: ${data.garmentInfo}` : ''}

Ready to complete your order? Just visit us at:
${getSiteUrl()}/wholesale

Need help? Our team is here to assist with:
- Design questions
- Sizing recommendations  
- Rush order options
- Bulk pricing

Simply reply to this email or contact us at support@neighborhoodclt.com

All proceeds support Home Front ministries' Gospel education and training programs.

Best,
Neighborhood Print Shop Team
    `.trim()
  }
};

async function sendEmail(to: string, subject: string, body: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) {
    console.log(`[Email Service] No RESEND_API_KEY - would send email to ${to}:`);
    console.log(`Subject: ${subject}`);
    console.log(`Body preview: ${body.substring(0, 200)}...`);
    return true;
  }

  try {
    const result = await resend.emails.send({
      from: FROM_EMAIL,
      replyTo: ADMIN_EMAIL,
      to: [to],
      subject: subject,
      text: body,
    });
    
    console.log(`[Email Service] Email sent to ${to}: ${result.data?.id || 'success'}`);
    return true;
  } catch (error) {
    console.error(`[Email Service] Failed to send email to ${to}:`, error);
    return false;
  }
}

export async function sendHtmlEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) {
    console.log(`[Email Service] No RESEND_API_KEY - would send HTML email to ${to}:`);
    console.log(`Subject: ${subject}`);
    return true;
  }

  try {
    const result = await resend.emails.send({
      from: FROM_EMAIL,
      replyTo: ADMIN_EMAIL,
      to: [to],
      subject,
      html,
      text: text || subject,
    });
    
    console.log(`[Email Service] HTML email sent to ${to}: ${result.data?.id || 'success'}`);
    return true;
  } catch (error) {
    console.error(`[Email Service] Failed to send HTML email to ${to}:`, error);
    return false;
  }
}

export async function sendOrderEmail(template: EmailTemplate, data: EmailData): Promise<boolean> {
  const templateConfig = emailTemplates[template];
  if (!templateConfig) {
    console.error(`Email template "${template}" not found`);
    return false;
  }

  const subject = templateConfig.subject(data);
  const body = templateConfig.getBody(data);

  return sendEmail(data.to, subject, body);
}

// Admin notification for new orders
export async function sendAdminOrderNotification(
  orderNumber: string,
  customerName: string,
  customerEmail: string,
  customerPhone: string,
  totalAmount: number,
  orderDetails: string
): Promise<boolean> {
  return sendOrderEmail('admin_new_order', {
    to: ADMIN_EMAIL,
    orderNumber,
    customerName,
    customerEmail,
    customerPhone,
    totalAmount,
    orderDetails
  });
}

// Customer notifications
export async function sendOrderConfirmation(email: string, orderNumber: string, customerName?: string, totalAmount?: number, depositAmount?: number) {
  return sendOrderEmail('order_confirmation', { to: email, orderNumber, customerName, totalAmount, depositAmount });
}

export async function sendQuoteConfirmation(email: string, orderNumber: string, customerName?: string, totalAmount?: number) {
  return sendOrderEmail('quote_confirmation', { to: email, orderNumber, customerName, totalAmount });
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

export async function sendAbandonedCartEmail(email: string, customerName: string, garmentInfo?: string) {
  return sendOrderEmail('abandoned_cart', { 
    to: email, 
    orderNumber: 'N/A',
    customerName, 
    garmentInfo 
  });
}

// Custom email from admin compose
export async function sendCustomEmail(to: string, subject: string, body: string) {
  const { Resend } = await import('resend');
  const resend = new Resend(process.env.RESEND_API_KEY);
  
  if (!process.env.RESEND_API_KEY) {
    console.log('[Email] No RESEND_API_KEY, skipping custom email');
    return false;
  }

  try {
    const htmlBody = body
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br>');
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #1a1a1a; margin: 0;">Neighborhood Print Shop</h2>
        </div>
        <div style="background: #f9f9f9; padding: 20px; border-radius: 8px;">
          <p>${htmlBody}</p>
        </div>
        <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
          <p>Neighborhood Print Shop | support@neighborhoodclt.com</p>
        </div>
      </div>
    `;

    const result = await resend.emails.send({
      from: 'Neighborhood Print Shop <onboarding@resend.dev>',
      replyTo: ADMIN_EMAIL,
      to: [to],
      subject,
      html,
      text: body,
    });

    console.log(`[Email] Custom email sent to ${to}: ${subject}`);
    return true;
  } catch (error) {
    console.error('[Email] Failed to send custom email:', error);
    throw error;
  }
}

// Email preview function - returns what would be sent without actually sending
export function getEmailPreview(template: string, data: {
  orderNumber: string;
  customerName?: string;
  status?: string;
  proofUrl?: string;
  trackingNumber?: string;
  depositAmount?: number;
  totalAmount?: number;
  customMessage?: string;
}): { subject: string; body: string } {
  const emailData: EmailData = {
    to: '',
    orderNumber: data.orderNumber,
    customerName: data.customerName,
    status: data.status,
    proofUrl: data.proofUrl,
    trackingNumber: data.trackingNumber,
    depositAmount: data.depositAmount,
    totalAmount: data.totalAmount,
  };
  
  // Handle custom message separately
  if (template === 'custom' && data.customMessage) {
    return {
      subject: 'Message from Neighborhood Print Shop',
      body: data.customMessage,
    };
  }
  
  // Map frontend template names to server template names
  const templateMapping: Record<string, EmailTemplate> = {
    'status_update': 'order_status_update',
    'order_status_update': 'order_status_update',
    'proof_ready': 'proof_ready',
    'payment_received': 'payment_received',
    'shipped': 'order_shipped',
    'order_shipped': 'order_shipped',
  };
  
  const templateKey = templateMapping[template] || (template as EmailTemplate);
  if (emailTemplates[templateKey]) {
    return {
      subject: emailTemplates[templateKey].subject(emailData),
      body: emailTemplates[templateKey].getBody(emailData),
    };
  }
  
  // Fallback
  return {
    subject: 'Order Status Update - Neighborhood Print Shop',
    body: `Dear ${data.customerName || 'Customer'},\n\nYour order ${data.orderNumber} has been updated.\n\nThank you!\nNeighborhood Print Shop`,
  };
}

interface ArtworkFile {
  url: string;
  fileName: string;
  label: string;
  decorationType: string;
  placement: string;
  notes: string;
}

interface StoreRequestData {
  storeName: string;
  storeSlug: string;
  contactEmail: string;
  description: string;
  endDate: string;
  template?: string;
  artworkFiles?: ArtworkFile[];
}

interface StoreData {
  name: string;
  slug: string;
  contactEmail: string;
  description?: string | null;
  endDate?: Date | string | null;
  organizationName?: string | null;
  fundraisingGoal?: string | null;
  amountRaised?: string | null;
}

interface OrderSummaryData {
  totalOrders: number;
  totalRevenue: number;
  items: Array<{ productName: string; quantity: number; revenue: number }>;
}

export async function sendStoreApprovedNotification(store: StoreData): Promise<boolean> {
  const siteUrl = getSiteUrl();
  const storeUrl = `${siteUrl}/store/${store.slug}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #1a1a2e; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">Your Custom Store Has Been Approved!</h1>
      </div>
      <div style="padding: 24px; background: #f9f9f9;">
        <p>Great news! Your custom store <strong>${store.name}</strong> has been reviewed and approved by our team.</p>
        <p>Your store is now live and ready to accept orders. Share the link below with your community:</p>
        <div style="text-align: center; margin: 24px 0;">
          <a href="${storeUrl}" style="background-color: #2563eb; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">View Your Store</a>
        </div>
        <p style="word-break: break-all; color: #666; font-size: 14px;">Direct link: <a href="${storeUrl}">${storeUrl}</a></p>
        ${store.endDate ? `<p style="color: #666;">Store closing date: <strong>${new Date(store.endDate).toLocaleDateString()}</strong></p>` : ''}
        ${store.fundraisingGoal ? `<p style="color: #666;">Fundraising goal: <strong>$${Number(store.fundraisingGoal).toFixed(2)}</strong></p>` : ''}
        <p style="margin-top: 16px;">What happens next:</p>
        <ol style="color: #555;">
          <li>Share your store link with your community</li>
          <li>Customers place orders through your branded store page</li>
          <li>Once the store closes, we fulfill all orders together</li>
          <li>You'll receive a notification when orders are shipped</li>
        </ol>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;">
        <p>Neighborhood Print Shop | support@neighborhoodclt.com</p>
      </div>
    </div>
  `;

  const text = `Your Custom Store Has Been Approved!\n\nGreat news! Your custom store "${store.name}" has been reviewed and approved.\n\nYour store is now live: ${storeUrl}\n\nShare this link with your community to start collecting orders.\n\nNeighborhood Print Shop`;

  return sendHtmlEmail(store.contactEmail, `Your Store "${store.name}" is Live! - Neighborhood Print Shop`, html, text);
}

export async function sendStoreClosedNotification(store: StoreData, orderSummary: OrderSummaryData): Promise<boolean> {
  const siteUrl = getSiteUrl();
  const itemRows = orderSummary.items.map(item =>
    `<tr><td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.productName}</td><td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td><td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">$${item.revenue.toFixed(2)}</td></tr>`
  ).join('');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #1a1a2e; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">Custom Store Closed - Ready for Fulfillment</h1>
      </div>
      <div style="padding: 24px; background: #f9f9f9;">
        <p>The custom store <strong>${store.name}</strong> has closed and is ready for order fulfillment.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Contact</td><td style="padding: 8px; border-bottom: 1px solid #ddd;"><a href="mailto:${store.contactEmail}">${store.contactEmail}</a></td></tr>
          <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Total Orders</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${orderSummary.totalOrders}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Total Revenue</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">$${orderSummary.totalRevenue.toFixed(2)}</td></tr>
          ${store.fundraisingGoal ? `<tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Fundraising Goal</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">$${Number(store.fundraisingGoal).toFixed(2)}</td></tr>` : ''}
        </table>
        ${orderSummary.items.length > 0 ? `
        <h3 style="margin-top: 20px;">Order Breakdown</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: #e5e7eb;">
              <th style="padding: 8px; text-align: left;">Product</th>
              <th style="padding: 8px; text-align: center;">Qty</th>
              <th style="padding: 8px; text-align: right;">Revenue</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>` : ''}
        <p style="margin: 16px 0 0; color: #666; font-size: 14px;">Log in to the <a href="${siteUrl}/admin">admin dashboard</a> to begin fulfillment.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;">
        <p>Neighborhood Print Shop | support@neighborhoodclt.com</p>
      </div>
    </div>
  `;

  const text = `Custom Store Closed - Ready for Fulfillment\n\nStore: ${store.name}\nContact: ${store.contactEmail}\nTotal Orders: ${orderSummary.totalOrders}\nTotal Revenue: $${orderSummary.totalRevenue.toFixed(2)}\n\nLog in to the admin dashboard to begin fulfillment.`;

  return sendHtmlEmail(ADMIN_EMAIL, `Store Closed: ${store.name} - ${orderSummary.totalOrders} Orders Ready`, html, text);
}

export async function sendStoreFulfilledNotification(store: StoreData): Promise<boolean> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #1a1a2e; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">Your Store Orders Have Been Fulfilled!</h1>
      </div>
      <div style="padding: 24px; background: #f9f9f9;">
        <p>Great news! All orders from your custom store <strong>${store.name}</strong> have been fulfilled and are on their way.</p>
        ${store.amountRaised && Number(store.amountRaised) > 0 ? `<p>Total raised: <strong>$${Number(store.amountRaised).toFixed(2)}</strong>${store.fundraisingGoal ? ` of your $${Number(store.fundraisingGoal).toFixed(2)} goal` : ''}</p>` : ''}
        <p>Each customer will receive their items at the shipping address they provided during checkout.</p>
        <p style="margin-top: 16px;">Thank you for choosing Neighborhood Print Shop for your fundraiser! We appreciate your support and hope to work with you again.</p>
        <p>If you have any questions about your orders, please don't hesitate to reach out.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;">
        <p>Neighborhood Print Shop | support@neighborhoodclt.com</p>
      </div>
    </div>
  `;

  const text = `Your Store Orders Have Been Fulfilled!\n\nAll orders from your custom store "${store.name}" have been fulfilled and are on their way.\n\n${store.amountRaised && Number(store.amountRaised) > 0 ? `Total raised: $${Number(store.amountRaised).toFixed(2)}` : ''}\n\nThank you for choosing Neighborhood Print Shop!\nsupport@neighborhoodclt.com`;

  return sendHtmlEmail(store.contactEmail, `Orders Fulfilled - ${store.name} - Neighborhood Print Shop`, html, text);
}

// Quote approval emails
export async function sendQuoteForApproval(
  email: string,
  customerName: string,
  orderNumber: string,
  approvalUrl: string,
  totalAmount: number,
  orderDetails?: string
): Promise<boolean> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #1a1a2e; color: white; padding: 24px; text-align: center;">
        <h1 style="margin: 0 0 4px; font-size: 24px;">Your Quote is Ready</h1>
        <p style="margin: 0; opacity: 0.8; font-size: 14px;">Neighborhood Print Shop</p>
      </div>
      <div style="padding: 32px 24px; background: #fff;">
        <p style="margin: 0 0 20px; font-size: 16px;">Hi ${customerName || 'there'},</p>
        <p style="margin: 0 0 20px;">Your custom apparel quote for order <strong>${orderNumber}</strong> is ready for review.</p>
        <div style="background: #f8f9fa; border-radius: 8px; padding: 20px; margin: 0 0 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-weight: bold; font-size: 18px;">Order Total</span>
            <span style="font-size: 24px; font-weight: bold; color: #1a1a2e;">$${totalAmount.toFixed(2)}</span>
          </div>
          ${orderDetails ? `<p style="margin: 12px 0 0; font-size: 14px; color: #666;">${orderDetails}</p>` : ''}
        </div>
        <p style="margin: 0 0 24px; color: #555;">Please review the full itemized quote and click Approve to confirm your order, or Request Changes if you need anything adjusted.</p>
        <div style="text-align: center; margin: 0 0 16px;">
          <a href="${approvalUrl}" style="display: inline-block; background: #16a34a; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-size: 16px; font-weight: bold;">Review &amp; Approve Quote</a>
        </div>
        <p style="margin: 0; text-align: center; font-size: 13px; color: #999;">This link expires in 90 days.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px; background: #f8f9fa;">
        <p style="margin: 0;">Neighborhood Print Shop | support@neighborhoodclt.com</p>
      </div>
    </div>
  `;
  const text = `Hi ${customerName || 'there'},\n\nYour quote for order ${orderNumber} is ready.\nTotal: $${totalAmount.toFixed(2)}\n\nReview and approve here:\n${approvalUrl}\n\nThis link expires in 90 days.\n\nNeighborhood Print Shop`;
  return sendHtmlEmail(email, `Quote Ready for Approval – Order ${orderNumber}`, html, text);
}

export async function sendAdminQuoteApproved(
  orderNumber: string,
  customerName: string,
  customerEmail: string
): Promise<boolean> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #16a34a; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 22px;">✓ Quote Approved</h1>
      </div>
      <div style="padding: 24px; background: #fff;">
        <p><strong>Order:</strong> ${orderNumber}</p>
        <p><strong>Customer:</strong> ${customerName} &lt;${customerEmail}&gt;</p>
        <p>The customer has approved the quote. The order is now in the <strong>Pending Art/Proof</strong> stage.</p>
        <p>Log in to the admin dashboard to upload the art proof when ready.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;"><p>Neighborhood Print Shop Admin Notification</p></div>
    </div>
  `;
  return sendHtmlEmail(ADMIN_EMAIL, `✓ Quote Approved – Order ${orderNumber}`, html);
}

export async function sendAdminQuoteChangesRequested(
  orderNumber: string,
  customerName: string,
  customerEmail: string,
  notes: string
): Promise<boolean> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #dc2626; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 22px;">Changes Requested on Quote</h1>
      </div>
      <div style="padding: 24px; background: #fff;">
        <p><strong>Order:</strong> ${orderNumber}</p>
        <p><strong>Customer:</strong> ${customerName} &lt;${customerEmail}&gt;</p>
        <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 16px; border-radius: 4px; margin: 16px 0;">
          <p style="margin: 0; font-weight: bold;">Customer notes:</p>
          <p style="margin: 8px 0 0;">${notes}</p>
        </div>
        <p>Log in to the admin dashboard to update the quote.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;"><p>Neighborhood Print Shop Admin Notification</p></div>
    </div>
  `;
  return sendHtmlEmail(ADMIN_EMAIL, `Changes Requested – Order ${orderNumber}`, html);
}

export async function sendAdminProofApproved(
  orderNumber: string,
  customerName: string,
  customerEmail: string
): Promise<boolean> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #16a34a; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 22px;">✓ Proof Approved – Invoice Sent</h1>
      </div>
      <div style="padding: 24px; background: #fff;">
        <p><strong>Order:</strong> ${orderNumber}</p>
        <p><strong>Customer:</strong> ${customerName} &lt;${customerEmail}&gt;</p>
        <p>The customer approved the proof. A Stripe invoice has been automatically sent to the customer.</p>
        <p>Once payment is received the order will automatically advance to <strong>Payment Received</strong>.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;"><p>Neighborhood Print Shop Admin Notification</p></div>
    </div>
  `;
  return sendHtmlEmail(ADMIN_EMAIL, `✓ Proof Approved – Invoice Sent for Order ${orderNumber}`, html);
}

export async function sendAdminProofChangesRequested(
  orderNumber: string,
  customerName: string,
  notes: string
): Promise<boolean> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #dc2626; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 22px;">Proof Changes Requested</h1>
      </div>
      <div style="padding: 24px; background: #fff;">
        <p><strong>Order:</strong> ${orderNumber}</p>
        <p><strong>Customer:</strong> ${customerName}</p>
        <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 16px; border-radius: 4px; margin: 16px 0;">
          <p style="margin: 0; font-weight: bold;">Customer notes:</p>
          <p style="margin: 8px 0 0;">${notes}</p>
        </div>
        <p>Log in to the admin dashboard to revise the proof.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;"><p>Neighborhood Print Shop Admin Notification</p></div>
    </div>
  `;
  return sendHtmlEmail(ADMIN_EMAIL, `Proof Changes Requested – Order ${orderNumber}`, html);
}

export async function sendStoreRequestNotification(data: StoreRequestData) {
  const siteUrl = getSiteUrl();
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #1a1a2e; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">New Custom Store Request</h1>
      </div>
      <div style="padding: 24px; background: #f9f9f9;">
        <p style="margin: 0 0 16px;">A new custom store request has been submitted:</p>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Store Name</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.storeName}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Store URL</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${siteUrl}/store/${data.storeSlug}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Contact Email</td><td style="padding: 8px; border-bottom: 1px solid #ddd;"><a href="mailto:${data.contactEmail}">${data.contactEmail}</a></td></tr>
          <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Closing Date</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.endDate}</td></tr>
          ${data.template ? `<tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Template</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.template.charAt(0).toUpperCase() + data.template.slice(1)}</td></tr>` : ''}
          ${data.description ? `<tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #ddd;">Description</td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.description}</td></tr>` : ''}
        </table>
        ${data.artworkFiles && data.artworkFiles.length > 0 ? `
        <div style="margin-top: 16px;">
          <h3 style="margin: 0 0 8px; font-size: 16px;">Artwork Files (${data.artworkFiles.length})</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr style="background: #eee;">
              <th style="padding: 8px; text-align: left; border-bottom: 1px solid #ddd;">Label</th>
              <th style="padding: 8px; text-align: left; border-bottom: 1px solid #ddd;">Type</th>
              <th style="padding: 8px; text-align: left; border-bottom: 1px solid #ddd;">Placement</th>
              <th style="padding: 8px; text-align: left; border-bottom: 1px solid #ddd;">File</th>
            </tr>
            ${data.artworkFiles.map(f => `
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;">${f.label || 'Untitled'}</td>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;">${f.decorationType || '-'}</td>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;">${f.placement || '-'}</td>
              <td style="padding: 8px; border-bottom: 1px solid #ddd;"><a href="${siteUrl}/api/uploads/${f.url}">${f.fileName || 'View'}</a></td>
            </tr>
            ${f.notes ? `<tr><td colspan="4" style="padding: 4px 8px 8px; color: #666; font-size: 13px; border-bottom: 1px solid #ddd;">Notes: ${f.notes}</td></tr>` : ''}
            `).join('')}
          </table>
        </div>
        ` : ''}
        <p style="margin: 16px 0 0; color: #666; font-size: 14px;">Log in to the admin dashboard to review and configure this store.</p>
      </div>
      <div style="padding: 16px; text-align: center; color: #999; font-size: 12px;">
        <p>Neighborhood Print Shop | support@neighborhoodclt.com</p>
      </div>
    </div>
  `;

  await resend.emails.send({
    from: FROM_EMAIL,
    to: ADMIN_EMAIL,
    subject: `New Custom Store Request: ${data.storeName}`,
    html,
  });
}
