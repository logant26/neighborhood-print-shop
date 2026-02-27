import type { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";

interface PageMeta {
  title: string;
  description: string;
  image?: string;
}

const defaultMeta: PageMeta = {
  title: "Neighborhood Print Shop - Custom Screen Printing & Embroidery",
  description: "Premium custom apparel with screen printing, DTF, and embroidery in Charlotte, NC. Wholesale orders, retail shop, and fundraising stores. All proceeds support Home Front Ministries.",
};

const routeMeta: Record<string, PageMeta> = {
  "/": {
    title: "Neighborhood Print Shop - Custom Screen Printing & Embroidery in Charlotte, NC",
    description: "Premium custom apparel with screen printing, DTF, and embroidery. Wholesale bulk orders, retail shop, and custom fundraising stores. All proceeds support Home Front Ministries' Gospel education programs.",
  },
  "/shop": {
    title: "Shop Custom Apparel | Neighborhood Print Shop",
    description: "Browse and purchase pre-designed custom apparel including t-shirts, hoodies, and more. Quality screen printed and embroidered products ready to order.",
  },
  "/wholesale": {
    title: "Wholesale Custom Apparel Orders | Neighborhood Print Shop",
    description: "Order custom printed apparel in bulk. Screen printing, DTF, and embroidery for businesses, teams, events, and organizations. Get a free quote today.",
  },
  "/custom-stores": {
    title: "Custom Fundraising Stores | Neighborhood Print Shop",
    description: "Create your own online store for fundraising, team spirit wear, or organization merchandise. We handle printing, fulfillment, and shipping.",
  },
  "/services/screen-printing": {
    title: "Screen Printing Services | Neighborhood Print Shop",
    description: "Professional screen printing for custom t-shirts, hoodies, and apparel. Vibrant, durable prints perfect for bulk orders of 25+ pieces. Starting at $8/piece.",
  },
  "/services/embroidery": {
    title: "Custom Embroidery Services | Neighborhood Print Shop",
    description: "Premium embroidery for corporate polos, staff uniforms, hats, and jackets. Professional stitched logos and designs that outlast the garment.",
  },
  "/services/design": {
    title: "Design Services | Neighborhood Print Shop",
    description: "Professional graphic design for custom apparel. Logo creation, artwork vectorization, and print-ready file preparation. Unlimited revisions included.",
  },
  "/services/rush": {
    title: "Rush Order Services | Neighborhood Print Shop",
    description: "Need custom apparel fast? Rush production available for screen printing (5-7 days) and DTF (3-5 days). Priority scheduling with same quality standards.",
  },
  "/about": {
    title: "About Us | Neighborhood Print Shop",
    description: "Learn about Neighborhood Print Shop - custom apparel printing that supports Home Front Ministries' Gospel education and training programs in Charlotte, NC.",
  },
  "/contact": {
    title: "Contact Us | Neighborhood Print Shop",
    description: "Get in touch with Neighborhood Print Shop. Call (704) 286-6505, email support@neighborhoodclt.com, or fill out our contact form for a free quote.",
  },
  "/mission": {
    title: "Our Mission | Neighborhood Print Shop",
    description: "Every order supports Home Front Ministries' Gospel education and training programs. Learn how your custom apparel purchase makes a difference in our community.",
  },
  "/blog": {
    title: "Blog - Custom Apparel Tips & News | Neighborhood Print Shop",
    description: "Tips, guides, and news about custom apparel printing, screen printing, embroidery, and DTF. Stay informed with Neighborhood Print Shop.",
  },
  "/faq": {
    title: "Frequently Asked Questions | Neighborhood Print Shop",
    description: "Common questions about custom apparel orders, pricing, turnaround times, artwork requirements, and more. Find answers to your printing questions.",
  },
  "/shipping": {
    title: "Shipping Information | Neighborhood Print Shop",
    description: "Shipping policies and delivery information for custom apparel orders. Free local pickup in Charlotte, NC. Standard and expedited shipping available.",
  },
  "/returns": {
    title: "Returns & Exchanges | Neighborhood Print Shop",
    description: "Our returns and exchange policy for custom apparel orders. Quality guarantee on all screen printing, DTF, and embroidery work.",
  },
  "/size-guide": {
    title: "Size Guide | Neighborhood Print Shop",
    description: "Find your perfect fit with our sizing charts for t-shirts, hoodies, polos, and more. Measurements for all major apparel brands we carry.",
  },
  "/privacy": {
    title: "Privacy Policy | Neighborhood Print Shop",
    description: "How Neighborhood Print Shop collects, uses, and protects your personal information when you use our custom apparel services.",
  },
  "/terms": {
    title: "Terms of Service | Neighborhood Print Shop",
    description: "Terms and conditions for ordering custom apparel from Neighborhood Print Shop. Production policies, payment terms, and more.",
  },
  "/track-order": {
    title: "Track Your Order | Neighborhood Print Shop",
    description: "Check the status of your custom apparel order. Enter your order number to see production progress, estimated delivery, and tracking information.",
  },
  "/auth": {
    title: "Sign In | Neighborhood Print Shop",
    description: "Sign in to your Neighborhood Print Shop account to track orders, view order history, and manage your custom apparel projects.",
  },
  "/dashboard": {
    title: "My Account | Neighborhood Print Shop",
    description: "View your order history, track current orders, and manage your Neighborhood Print Shop account.",
  },
  "/shop/success": {
    title: "Order Confirmed | Neighborhood Print Shop",
    description: "Thank you for your purchase from Neighborhood Print Shop! Your order has been confirmed.",
  },
};

function getMetaForPath(urlPath: string): PageMeta {
  if (routeMeta[urlPath]) {
    return routeMeta[urlPath];
  }

  if (urlPath.startsWith("/services/")) {
    return routeMeta[urlPath] || routeMeta["/services/screen-printing"] || defaultMeta;
  }

  if (urlPath.startsWith("/blog/")) {
    return {
      title: "Blog | Neighborhood Print Shop",
      description: "Read our latest article on custom apparel printing, screen printing tips, and more.",
    };
  }

  if (urlPath.startsWith("/order-confirmation/")) {
    return {
      title: "Order Confirmation | Neighborhood Print Shop",
      description: "Thank you for your order! View your order details and confirmation.",
    };
  }

  if (urlPath.startsWith("/proof/")) {
    return {
      title: "Proof Approval | Neighborhood Print Shop",
      description: "Review and approve your custom apparel proof before production begins.",
    };
  }

  return defaultMeta;
}

export function injectMetaTags(html: string, urlPath: string): string {
  const meta = getMetaForPath(urlPath);

  html = html.replace(
    /<title>[^<]*<\/title>/,
    `<title>${meta.title}</title>`
  );

  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${meta.description}" />`
  );

  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${meta.title}" />`
  );

  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${meta.description}" />`
  );

  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${meta.title}" />`
  );

  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${meta.description}" />`
  );

  return html;
}

export function seoMiddleware(req: Request, res: Response, next: NextFunction) {
  const url = req.originalUrl.split("?")[0];

  if (
    url.startsWith("/api/") ||
    url.startsWith("/vite-hmr") ||
    url.includes(".") ||
    url.startsWith("/assets/") ||
    url.startsWith("/admin")
  ) {
    return next();
  }

  const meta = getMetaForPath(url);
  res.locals.seoMeta = meta;
  next();
}
