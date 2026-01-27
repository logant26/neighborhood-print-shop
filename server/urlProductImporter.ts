import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';

interface ExtractedColor {
  name: string;
  hexCode?: string;
  imageUrl?: string;
  swatchUrl?: string;
}

interface ExtractedProduct {
  success: boolean;
  error?: string;
  data?: {
    brandName: string;
    styleName: string;
    styleNumber: string;
    description: string;
    basePrice: string;
    imageUrl: string;
    thumbnailUrl: string;
    colors: ExtractedColor[];
    sizes: string[];
    sourceUrl: string;
    sourceSite: string;
  };
}

// Allowlist of supported supplier domains for SSRF protection
const ALLOWED_DOMAINS = [
  'sanmar.com',
  'www.sanmar.com',
  'ascolour.com',
  'www.ascolour.com',
  'us.ascolour.com',
  'alphabroder.com',
  'www.alphabroder.com',
  'ssactivewear.com',
  'www.ssactivewear.com',
  'sanmarcanada.com',
  'www.sanmarcanada.com',
  'gildanbrands.com',
  'www.gildanbrands.com',
];

function isAllowedUrl(url: string): { valid: boolean; error?: string } {
  try {
    const parsedUrl = new URL(url);
    
    // Only allow http/https protocols
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return { valid: false, error: 'Only HTTP and HTTPS URLs are allowed' };
    }
    
    // Check if domain is in allowlist
    const hostname = parsedUrl.hostname.toLowerCase();
    const isAllowed = ALLOWED_DOMAINS.some(domain => 
      hostname === domain || hostname.endsWith('.' + domain)
    );
    
    if (!isAllowed) {
      return { 
        valid: false, 
        error: `Domain not supported. Allowed suppliers: SanMar, AS Colour, AlphaBroder, S&S Activewear` 
      };
    }
    
    return { valid: true };
  } catch (e) {
    return { valid: false, error: 'Invalid URL format' };
  }
}

export async function importProductFromUrl(url: string): Promise<ExtractedProduct> {
  try {
    // Validate URL against allowlist
    const urlCheck = isAllowedUrl(url);
    if (!urlCheck.valid) {
      return { success: false, error: urlCheck.error };
    }
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
    });

    if (!response.ok) {
      return { success: false, error: `Failed to fetch URL: ${response.status} ${response.statusText}` };
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    const hostname = new URL(url).hostname.toLowerCase();

    if (hostname.includes('sanmar.com')) {
      return parseSanMarProduct($, url);
    } else if (hostname.includes('ascolour.com')) {
      return parseASColourProduct($, url);
    } else if (hostname.includes('alphabroder.com')) {
      return parseAlphaBroderProduct($, url);
    } else {
      return parseGenericProduct($, url);
    }
  } catch (error: any) {
    console.error('URL import error:', error);
    return { success: false, error: error.message || 'Failed to import product' };
  }
}

function parseSanMarProduct($: cheerio.CheerioAPI, url: string): ExtractedProduct {
  try {
    // Check if we hit a login wall
    const pageText = $('body').text().toLowerCase();
    const hasLoginForm = $('form[action*="login"], input[type="password"], .login-form').length > 0;
    const h1Text = $('h1').first().text().trim().toLowerCase();
    
    if (hasLoginForm || h1Text === 'log in' || h1Text === 'login' || h1Text === 'sign in' || 
        pageText.includes('please log in') || pageText.includes('sign in to view')) {
      // SanMar requires login - extract what we can from URL and return with flag
      const urlMatch = url.match(/\/p\/([A-Za-z0-9]+)/i);
      let styleNumber = urlMatch?.[1] || '';
      styleNumber = styleNumber.replace(/_.*$/, '');
      
      // Extract color from URL
      const colorMatch = url.match(/\/p\/[A-Za-z0-9]+_([A-Za-z]+)/i);
      const colorFromUrl = colorMatch?.[1] || '';
      
      return {
        success: true,
        data: {
          brandName: '',
          styleName: '',
          styleNumber,
          description: 'SanMar requires login to view product details. Please enter the product name and brand manually.',
          basePrice: '',
          imageUrl: '',
          thumbnailUrl: '',
          colors: colorFromUrl ? [{ name: colorFromUrl }] : [],
          sizes: [],
          sourceUrl: url,
          sourceSite: 'SanMar',
          requiresManualEntry: true,
        } as any,
      };
    }
    
    // Try to get JSON-LD structured data first
    let jsonLdData: any = null;
    $('script[type="application/ld+json"]').each((_: number, el: Element) => {
      try {
        const data = JSON.parse($(el).html() || '');
        if (data['@type'] === 'Product' || (Array.isArray(data) && data.find((d: any) => d['@type'] === 'Product'))) {
          jsonLdData = Array.isArray(data) ? data.find((d: any) => d['@type'] === 'Product') : data;
        }
      } catch {}
    });

    // Extract style number from URL (e.g., /p/7462_Gold/ -> 7462)
    const urlMatch = url.match(/\/p\/([A-Za-z0-9]+)/i);
    let styleNumber = urlMatch?.[1] || '';
    // Remove color suffix if present (e.g., 7462_Gold -> 7462)
    styleNumber = styleNumber.replace(/_.*$/, '');

    // Try multiple selectors for product name
    let styleName = '';
    const nameSelectors = [
      'h1.product-name',
      '.pdp-product-name',
      'h1[data-testid="product-name"]',
      '.product-title h1',
      '.pdp-header h1',
      'h1.title',
      '[itemprop="name"]',
      'h1',
    ];
    for (const selector of nameSelectors) {
      const text = $(selector).first().text().trim();
      if (text && text.length > 2 && text.length < 200) {
        styleName = text;
        break;
      }
    }
    
    // Fallback to meta tags
    if (!styleName) {
      styleName = $('meta[property="og:title"]').attr('content')?.split('|')[0]?.trim() 
        || $('meta[name="title"]').attr('content')?.split('|')[0]?.trim()
        || $('title').text().split('|')[0]?.trim()
        || '';
    }

    // Use JSON-LD data if available
    if (jsonLdData) {
      if (!styleName && jsonLdData.name) styleName = jsonLdData.name;
      if (!styleNumber && jsonLdData.sku) styleNumber = jsonLdData.sku;
    }

    // Try multiple selectors for brand name
    let brandName = '';
    const brandSelectors = [
      'span.brand-name',
      '.pdp-brand-name',
      '[data-testid="brand-name"]',
      '.product-brand',
      '[itemprop="brand"]',
      '.brand',
    ];
    for (const selector of brandSelectors) {
      const text = $(selector).first().text().trim();
      if (text && text.length > 1 && text.length < 100) {
        brandName = text;
        break;
      }
    }
    
    // Fallback to meta or JSON-LD
    if (!brandName) {
      brandName = $('meta[property="og:brand"]').attr('content') 
        || jsonLdData?.brand?.name 
        || jsonLdData?.brand
        || '';
    }
    
    // If still no brand, try to extract from title (often "Product Name | Brand | SanMar")
    if (!brandName && styleName) {
      const titleParts = ($('title').text() || $('meta[property="og:title"]').attr('content') || '').split('|');
      if (titleParts.length >= 2) {
        const possibleBrand = titleParts[1]?.trim();
        if (possibleBrand && !possibleBrand.toLowerCase().includes('sanmar')) {
          brandName = possibleBrand;
        }
      }
    }

    // Default brand to SanMar if not found (SanMar is the supplier)
    if (!brandName) {
      brandName = 'SanMar';
    }
    
    const description = $('div.product-description, .pdp-description, [data-testid="description"], [itemprop="description"], .description').first().text().trim()
      || $('meta[name="description"]').attr('content') 
      || jsonLdData?.description
      || '';
    
    const priceText = $('.product-price, .pdp-price, [data-testid="price"], [itemprop="price"], .price').first().text().trim();
    let basePrice = extractPrice(priceText);
    if (!basePrice && jsonLdData?.offers?.price) {
      basePrice = String(jsonLdData.offers.price);
    }
    
    let imageUrl = $('img.product-image, .pdp-main-image img, [data-testid="main-image"], .product-gallery img, [itemprop="image"]').first().attr('src')
      || $('meta[property="og:image"]').attr('content') 
      || jsonLdData?.image
      || '';
    
    // Try to find larger images
    if (!imageUrl) {
      $('img').each((_: number, el: Element) => {
        const src = $(el).attr('src') || '';
        if (src.includes('product') || src.includes('style') || src.includes(styleNumber)) {
          imageUrl = src;
          return false;
        }
      });
    }
    
    const colors: ExtractedColor[] = [];
    $('.color-swatch, .pdp-color-swatch, [data-testid="color-swatch"], .swatch, [data-color]').each((_: number, el: Element) => {
      const name = $(el).attr('title') || $(el).attr('data-color-name') || $(el).attr('data-color') || $(el).text().trim();
      const hexCode = $(el).css('background-color') || $(el).attr('data-hex');
      const swatchUrl = $(el).find('img').attr('src') || $(el).attr('data-swatch-url');
      if (name && name.length < 50) {
        colors.push({ name, hexCode, swatchUrl });
      }
    });

    // Extract color from URL if no colors found (e.g., /7462_Gold/)
    if (colors.length === 0) {
      const colorMatch = url.match(/\/[A-Za-z0-9]+_([A-Za-z]+)/i);
      if (colorMatch?.[1]) {
        colors.push({ name: colorMatch[1] });
      }
    }
    
    const sizes: string[] = [];
    $('.size-option, .pdp-size-option, [data-testid="size-option"], [data-size], select[name*="size"] option').each((_: number, el: Element) => {
      const size = $(el).attr('data-size') || $(el).attr('value') || $(el).text().trim();
      if (size && size.length < 20 && !sizes.includes(size) && !size.includes('Select')) {
        sizes.push(size);
      }
    });

    // If we still don't have a style name, use the style number as a fallback
    if (!styleName && styleNumber) {
      styleName = `Style ${styleNumber}`;
    }

    if (!styleName && !styleNumber) {
      return parseGenericProduct($, url);
    }

    return {
      success: true,
      data: {
        brandName,
        styleName,
        styleNumber,
        description,
        basePrice,
        imageUrl: normalizeImageUrl(imageUrl, url),
        thumbnailUrl: normalizeImageUrl(imageUrl, url),
        colors,
        sizes,
        sourceUrl: url,
        sourceSite: 'SanMar',
      },
    };
  } catch (error) {
    return parseGenericProduct($, url);
  }
}

function parseASColourProduct($: cheerio.CheerioAPI, url: string): ExtractedProduct {
  try {
    const brandName = 'AS Colour';
    
    const styleName = $('h1.product-title, .product-name, h1[itemprop="name"]').first().text().trim()
      || $('meta[property="og:title"]').attr('content')?.split('|')[0]?.trim() || '';
    
    const styleNumber = $('.product-code, .sku, [itemprop="sku"]').first().text().trim()
      || url.match(/(\d{4})/)?.[1] || '';
    
    const description = $('.product-description, [itemprop="description"]').first().text().trim()
      || $('meta[name="description"]').attr('content') || '';
    
    const priceText = $('.product-price, [itemprop="price"], .price').first().text().trim();
    const basePrice = extractPrice(priceText);
    
    const imageUrl = $('.product-image img, [itemprop="image"]').first().attr('src')
      || $('meta[property="og:image"]').attr('content') || '';
    
    const colors: ExtractedColor[] = [];
    $('.color-swatch, .swatch-option, [data-option-type="color"]').each((_: number, el: Element) => {
      const name = $(el).attr('title') || $(el).attr('data-value') || $(el).text().trim();
      const hexCode = $(el).css('background-color') || $(el).attr('data-hex');
      const swatchUrl = $(el).find('img').attr('src');
      if (name) {
        colors.push({ name, hexCode, swatchUrl });
      }
    });
    
    const sizes: string[] = [];
    $('.size-swatch, .size-option, [data-option-type="size"]').each((_: number, el: Element) => {
      const size = $(el).attr('data-value') || $(el).text().trim();
      if (size && !sizes.includes(size)) {
        sizes.push(size);
      }
    });

    if (!styleName) {
      return parseGenericProduct($, url);
    }

    return {
      success: true,
      data: {
        brandName,
        styleName,
        styleNumber,
        description,
        basePrice,
        imageUrl: normalizeImageUrl(imageUrl, url),
        thumbnailUrl: normalizeImageUrl(imageUrl, url),
        colors,
        sizes,
        sourceUrl: url,
        sourceSite: 'AS Colour',
      },
    };
  } catch (error) {
    return parseGenericProduct($, url);
  }
}

function parseAlphaBroderProduct($: cheerio.CheerioAPI, url: string): ExtractedProduct {
  try {
    const brandName = $('.brand-name, .product-brand').first().text().trim()
      || $('meta[property="og:brand"]').attr('content') || '';
    
    const styleName = $('h1.product-title, h1.product-name').first().text().trim()
      || $('meta[property="og:title"]').attr('content')?.split('|')[0]?.trim() || '';
    
    const styleNumber = $('.style-number, .product-sku').first().text().trim()
      .replace(/Style\s*#?:?\s*/i, '') || '';
    
    const description = $('.product-description').first().text().trim()
      || $('meta[name="description"]').attr('content') || '';
    
    const priceText = $('.product-price, .price').first().text().trim();
    const basePrice = extractPrice(priceText);
    
    const imageUrl = $('.product-image img').first().attr('src')
      || $('meta[property="og:image"]').attr('content') || '';
    
    const colors: ExtractedColor[] = [];
    $('.color-swatch, .swatch').each((_: number, el: Element) => {
      const name = $(el).attr('title') || $(el).attr('data-color') || $(el).text().trim();
      const hexCode = $(el).css('background-color');
      const swatchUrl = $(el).find('img').attr('src');
      if (name) {
        colors.push({ name, hexCode, swatchUrl });
      }
    });
    
    const sizes: string[] = [];
    $('.size-option, .size-swatch').each((_: number, el: Element) => {
      const size = $(el).text().trim();
      if (size && !sizes.includes(size)) {
        sizes.push(size);
      }
    });

    if (!styleName) {
      return parseGenericProduct($, url);
    }

    return {
      success: true,
      data: {
        brandName,
        styleName,
        styleNumber,
        description,
        basePrice,
        imageUrl: normalizeImageUrl(imageUrl, url),
        thumbnailUrl: normalizeImageUrl(imageUrl, url),
        colors,
        sizes,
        sourceUrl: url,
        sourceSite: 'AlphaBroder',
      },
    };
  } catch (error) {
    return parseGenericProduct($, url);
  }
}

function parseGenericProduct($: cheerio.CheerioAPI, url: string): ExtractedProduct {
  const hostname = new URL(url).hostname.replace('www.', '');
  
  const brandName = $('meta[property="og:site_name"]').attr('content')
    || $('meta[property="og:brand"]').attr('content')
    || hostname.split('.')[0].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
    || '';
  
  const styleName = $('h1').first().text().trim()
    || $('meta[property="og:title"]').attr('content')?.split('|')[0]?.trim()
    || $('title').text().split('|')[0]?.trim()
    || '';
  
  const styleNumber = $('[itemprop="sku"], .sku, .product-sku, .style-number').first().text().trim()
    .replace(/SKU:?\s*/i, '')
    .replace(/Style\s*#?:?\s*/i, '')
    || '';
  
  const description = $('meta[name="description"]').attr('content')
    || $('[itemprop="description"]').first().text().trim()
    || $('p.product-description, .description p').first().text().trim()
    || '';
  
  const priceText = $('[itemprop="price"], .price, .product-price').first().text().trim()
    || $('meta[property="product:price:amount"]').attr('content')
    || '';
  const basePrice = extractPrice(priceText);
  
  const imageUrl = $('meta[property="og:image"]').attr('content')
    || $('[itemprop="image"]').first().attr('src')
    || $('img.product-image, .product-image img, .gallery img').first().attr('src')
    || '';
  
  const colors: ExtractedColor[] = [];
  $('[data-option-type="color"], .color-swatch, .swatch-option').each((_: number, el: Element) => {
    const name = $(el).attr('title') || $(el).attr('data-value') || $(el).text().trim();
    if (name && name.length < 50) {
      colors.push({ name });
    }
  });
  
  const sizes: string[] = [];
  $('[data-option-type="size"], .size-option, select[name*="size"] option').each((_: number, el: Element) => {
    const size = $(el).attr('data-value') || $(el).attr('value') || $(el).text().trim();
    if (size && size.length < 20 && !sizes.includes(size) && size !== 'Choose an Option') {
      sizes.push(size);
    }
  });
  
  if (!sizes.length) {
    const defaultSizes = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];
    const pageText = $('body').text();
    defaultSizes.forEach(size => {
      if (pageText.includes(` ${size} `) || pageText.includes(`/${size}/`)) {
        sizes.push(size);
      }
    });
  }

  if (!styleName) {
    return { success: false, error: 'Could not extract product information from this page. Please try a different URL or add the product manually.' };
  }

  return {
    success: true,
    data: {
      brandName,
      styleName,
      styleNumber,
      description,
      basePrice,
      imageUrl: normalizeImageUrl(imageUrl, url),
      thumbnailUrl: normalizeImageUrl(imageUrl, url),
      colors,
      sizes,
      sourceUrl: url,
      sourceSite: hostname,
    },
  };
}

function extractPrice(priceText: string): string {
  if (!priceText) return '';
  const match = priceText.match(/\$?([\d,]+\.?\d*)/);
  if (match) {
    return match[1].replace(',', '');
  }
  return '';
}

function normalizeImageUrl(imageUrl: string, baseUrl: string): string {
  if (!imageUrl) return '';
  if (imageUrl.startsWith('//')) {
    return 'https:' + imageUrl;
  }
  if (imageUrl.startsWith('/')) {
    const base = new URL(baseUrl);
    return `${base.protocol}//${base.host}${imageUrl}`;
  }
  return imageUrl;
}
