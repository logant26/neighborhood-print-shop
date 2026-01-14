declare global {
  interface Window {
    fbq: (...args: unknown[]) => void;
  }
}

const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID || '';

export function initPixel() {
  if (!PIXEL_ID || typeof window === 'undefined' || !window.fbq) return;
  
  window.fbq('init', PIXEL_ID);
  window.fbq('track', 'PageView');
}

export function trackPageView() {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'PageView');
}

export function trackAddToCart(params: {
  content_name: string;
  content_ids?: string[];
  content_type?: string;
  value?: number;
  currency?: string;
}) {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'AddToCart', {
    content_name: params.content_name,
    content_ids: params.content_ids,
    content_type: params.content_type || 'product',
    value: params.value,
    currency: params.currency || 'USD',
  });
}

export function trackInitiateCheckout(params: {
  content_ids?: string[];
  value?: number;
  currency?: string;
  num_items?: number;
}) {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'InitiateCheckout', {
    content_ids: params.content_ids,
    value: params.value,
    currency: params.currency || 'USD',
    num_items: params.num_items,
  });
}

export function trackPurchase(params: {
  content_ids?: string[];
  content_type?: string;
  value: number;
  currency?: string;
  num_items?: number;
}) {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'Purchase', {
    content_ids: params.content_ids,
    content_type: params.content_type || 'product',
    value: params.value,
    currency: params.currency || 'USD',
    num_items: params.num_items,
  });
}

export function trackLead(params?: {
  content_name?: string;
  value?: number;
  currency?: string;
}) {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'Lead', {
    content_name: params?.content_name || 'Quote Request',
    value: params?.value,
    currency: params?.currency || 'USD',
  });
}

export function trackContact() {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'Contact');
}

export function trackViewContent(params: {
  content_name: string;
  content_ids?: string[];
  content_type?: string;
  value?: number;
  currency?: string;
}) {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'ViewContent', {
    content_name: params.content_name,
    content_ids: params.content_ids,
    content_type: params.content_type || 'product',
    value: params.value,
    currency: params.currency || 'USD',
  });
}
