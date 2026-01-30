import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';

// SanMar session cache
let sanmarSessionCookies: string | null = null;
let sanmarSessionExpiry: number = 0;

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

// Login to SanMar and get session cookies
async function getSanMarSession(): Promise<string | null> {
  const username = process.env.SANMAR_USERNAME;
  const password = process.env.SANMAR_PASSWORD;
  
  if (!username || !password) {
    console.log('[SanMar] No credentials configured');
    return null;
  }
  
  // Check if we have a valid cached session
  if (sanmarSessionCookies && Date.now() < sanmarSessionExpiry) {
    console.log('[SanMar] Using cached session');
    return sanmarSessionCookies;
  }
  
  console.log('[SanMar] Logging in with user:', username);
  
  try {
    // First, get the login page to get any required tokens/cookies
    const loginPageResponse = await fetch('https://www.sanmar.com/login', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    
    // Get initial cookies
    const initialCookies = loginPageResponse.headers.getSetCookie?.() || [];
    let cookieString = initialCookies.map(c => c.split(';')[0]).join('; ');
    console.log('[SanMar] Initial cookies received:', initialCookies.length);
    
    // Parse the login page to find form action and any hidden fields
    const loginHtml = await loginPageResponse.text();
    const $login = cheerio.load(loginHtml);
    
    // Find the login form and its action
    const formAction = $login('form').attr('action') || '/j_spring_security_check';
    console.log('[SanMar] Form action:', formAction);
    
    // Find CSRF token or other hidden fields
    let csrfToken = '';
    $login('input[type="hidden"]').each((_, el) => {
      const name = $login(el).attr('name') || '';
      const value = $login(el).attr('value') || '';
      if (name.includes('csrf') || name.includes('_csrf') || name === 'CSRFToken') {
        csrfToken = value;
        console.log('[SanMar] Found CSRF token field:', name);
      }
    });
    
    // Build the login URL
    const loginUrl = formAction.startsWith('http') 
      ? formAction 
      : `https://www.sanmar.com${formAction.startsWith('/') ? '' : '/'}${formAction}`;
    
    console.log('[SanMar] Posting login to:', loginUrl);
    
    // Try both common username field names
    const formData = new URLSearchParams();
    formData.append('j_username', username);
    formData.append('username', username);
    formData.append('j_password', password);
    formData.append('password', password);
    if (csrfToken) {
      formData.append('_csrf', csrfToken);
      formData.append('CSRFToken', csrfToken);
    }
    formData.append('_spring_security_remember_me', 'true');
    formData.append('remember-me', 'on');
    
    // Perform login
    const loginResponse = await fetch(loginUrl, {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookieString,
        'Origin': 'https://www.sanmar.com',
        'Referer': 'https://www.sanmar.com/login',
      },
      body: formData.toString(),
      redirect: 'manual', // Don't follow redirects automatically
    });
    
    console.log('[SanMar] Login response status:', loginResponse.status);
    
    // Collect all cookies from the response
    const authCookies = loginResponse.headers.getSetCookie?.() || [];
    console.log('[SanMar] Auth cookies received:', authCookies.length);
    
    const allCookies = [...initialCookies, ...authCookies];
    const sessionCookies = allCookies.map(c => c.split(';')[0]).join('; ');
    
    // Check if login was successful by looking at redirect location
    const location = loginResponse.headers.get('location');
    console.log('[SanMar] Redirect location:', location);
    
    if (loginResponse.status === 302 || loginResponse.status === 301) {
      if (location && !location.includes('error') && !location.includes('login')) {
        console.log('[SanMar] Login successful! Redirecting to:', location);
        sanmarSessionCookies = sessionCookies;
        sanmarSessionExpiry = Date.now() + 30 * 60 * 1000; // 30 minutes
        return sessionCookies;
      } else if (location?.includes('error') || location?.includes('login')) {
        console.log('[SanMar] Login failed - bad credentials or login page redirect');
        return null;
      }
    }
    
    // If we get a 200, try following the response
    if (loginResponse.status === 200) {
      const responseText = await loginResponse.text();
      if (responseText.includes('Log Out') || responseText.includes('logout') || 
          responseText.includes('My Account') || responseText.includes('Welcome')) {
        console.log('[SanMar] Login successful (200 response with logged-in content)');
        sanmarSessionCookies = sessionCookies;
        sanmarSessionExpiry = Date.now() + 30 * 60 * 1000;
        return sessionCookies;
      }
    }
    
    // Try the session anyway - sometimes login works differently
    if (authCookies.length > 0) {
      sanmarSessionCookies = sessionCookies;
      sanmarSessionExpiry = Date.now() + 30 * 60 * 1000;
      console.log('[SanMar] Session captured with', authCookies.length, 'new cookies');
      return sessionCookies;
    }
    
    console.log('[SanMar] Login may have failed - no auth cookies received');
    return null;
    
  } catch (error) {
    console.error('[SanMar] Login error:', error);
    return null;
  }
}

// Fetch a SanMar URL with authentication
async function fetchSanMarWithAuth(url: string): Promise<{ html: string; success: boolean }> {
  // Skip authentication for now - SanMar product pages are public
  // The issue was the auth process itself, not access
  console.log('[SanMar] Fetching URL without auth (public page):', url);
  
  const headers: Record<string, string> = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
  };
  
  const response = await fetch(url, { headers });
  const html = await response.text();
  
  console.log('[SanMar] Response length:', html.length, 'bytes');
  
  // Check if we're on a login page vs product page
  const $ = cheerio.load(html);
  
  // Look for product-specific content
  const hasProductTitle = $('h3').length > 0;
  const hasColorSwatches = $('a[href*="/p/"]').filter((_, el) => $(el).attr('href')?.includes('_') ?? false).length;
  const h1Text = $('h1').first().text().trim().toLowerCase();
  
  console.log('[SanMar] Page analysis - h1:', h1Text, '| hasProductTitle:', hasProductTitle, '| colorLinks:', hasColorSwatches);
  
  // It's a successful product page if we have product content
  const isProductPage = hasProductTitle || hasColorSwatches > 5;
  
  return { html, success: isProductPage };
}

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
    
    const hostname = new URL(url).hostname.toLowerCase();
    let html: string;
    let authSuccess = false;
    let cleanedUrl = url;
    
    // For SanMar, clean the URL to get the base product page
    // Remove /checkInventory and similar suffixes that require login
    if (hostname.includes('sanmar.com')) {
      cleanedUrl = url
        .replace(/\/checkInventory.*$/i, '')
        .replace(/\/specSheet.*$/i, '')
        .replace(/\/productImages.*$/i, '');
      
      // Extract style number and check if URL has a color suffix
      // URLs like /p/7462_Apricot should first fetch /p/7462 to get all colors
      const styleMatch = cleanedUrl.match(/\/p\/([A-Za-z0-9]+)(_[A-Za-z]+)?/i);
      const styleNumber = styleMatch?.[1] || '';
      const hasColorSuffix = !!styleMatch?.[2];
      
      console.log('[SanMar] Cleaned URL:', cleanedUrl, '| Style:', styleNumber, '| Has color:', hasColorSuffix);
      
      // If URL has a specific color, first try to fetch the base product page to get all colors
      let baseProductHtml: string | null = null;
      if (hasColorSuffix && styleNumber) {
        const baseUrl = cleanedUrl.replace(/\/p\/[A-Za-z0-9]+_[A-Za-z]+/i, `/p/${styleNumber}`);
        console.log('[SanMar] Fetching base product URL for all colors:', baseUrl);
        try {
          const baseResult = await fetchSanMarWithAuth(baseUrl);
          if (baseResult.success) {
            baseProductHtml = baseResult.html;
            console.log('[SanMar] Base product page fetched successfully');
          }
        } catch (e) {
          console.log('[SanMar] Failed to fetch base product page, continuing with color-specific URL');
        }
      }
      
      const result = await fetchSanMarWithAuth(cleanedUrl);
      html = result.html;
      authSuccess = result.success;
      
      // If we got the base product page, merge the colors from it
      if (baseProductHtml) {
        // Pass base HTML to parser for color extraction
        (global as any).__sanmarBaseHtml = baseProductHtml;
      }
      
      console.log('[SanMar] Auth fetch result:', authSuccess ? 'authenticated' : 'not authenticated');
    } else {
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
      html = await response.text();
    }

    const $ = cheerio.load(html);

    if (hostname.includes('sanmar.com')) {
      return parseSanMarProduct($, cleanedUrl, authSuccess);
    } else if (hostname.includes('ascolour.com')) {
      return parseASColourProduct($, cleanedUrl);
    } else if (hostname.includes('alphabroder.com')) {
      return parseAlphaBroderProduct($, cleanedUrl);
    } else if (hostname.includes('ssactivewear.com')) {
      // Use S&S API directly for best color images
      return parseSSActivewearProduct(url);
    } else {
      return parseGenericProduct($, cleanedUrl);
    }
  } catch (error: any) {
    console.error('URL import error:', error);
    return { success: false, error: error.message || 'Failed to import product' };
  }
}

// S&S Activewear: Use API directly to get product data with color images
async function parseSSActivewearProduct(url: string): Promise<ExtractedProduct> {
  try {
    // Extract style number from URL
    // URL formats: /products/5000, /product/5000, /p/5000, /items/5000, or just /5000
    const styleMatch = url.match(/\/(?:products?|p|items?)?\/(\d+)/i) || url.match(/(\d{3,})(?:\?|$|\/)/);
    const styleNumber = styleMatch?.[1];
    
    if (!styleNumber) {
      console.log('[S&S] Could not extract style number from URL:', url);
      return { success: false, error: 'Could not extract style number from S&S Activewear URL' };
    }
    
    console.log('[S&S] Extracted style number:', styleNumber);
    
    // Look up the style ID in our database by style number
    const { storage } = await import('./storage');
    const dbProduct = await storage.getSupplierProductByStyleNumber(styleNumber);
    
    let styleId: string | null = dbProduct?.supplierStyleId || null;
    
    // If not found in database, search S&S API for the style
    if (!styleId) {
      console.log('[S&S] Style not in database, searching S&S API...');
      const accountNumber = process.env.SS_ACTIVEWEAR_ACCOUNT_NUMBER;
      const apiKey = process.env.SS_ACTIVEWEAR_API_KEY;
      
      if (!accountNumber || !apiKey) {
        return { success: false, error: 'S&S Activewear API credentials not configured' };
      }
      
      const auth = Buffer.from(`${accountNumber}:${apiKey}`).toString('base64');
      
      // Search for the style by style number
      const searchResponse = await fetch(`https://api.ssactivewear.com/v2/styles/?styleNumber=${styleNumber}`, {
        headers: {
          'Authorization': `Basic ${auth}`,
          'Accept': 'application/json',
        },
      });
      
      if (searchResponse.ok) {
        const searchData = await searchResponse.json();
        if (Array.isArray(searchData) && searchData.length > 0) {
          styleId = String(searchData[0].styleID);
          console.log('[S&S] Found style ID from search:', styleId);
        }
      }
    }
    
    if (!styleId) {
      console.log('[S&S] Could not find style ID for:', styleNumber);
      return { success: false, error: `Could not find S&S product with style number: ${styleNumber}` };
    }
    
    // Now fetch all products for this style to get colors with images
    const accountNumber = process.env.SS_ACTIVEWEAR_ACCOUNT_NUMBER;
    const apiKey = process.env.SS_ACTIVEWEAR_API_KEY;
    const auth = Buffer.from(`${accountNumber}:${apiKey}`).toString('base64');
    const SS_IMAGE_BASE_URL = "https://cdnm.ssactivewear.com";
    
    const response = await fetch(`https://api.ssactivewear.com/v2/products/?styleID=${styleId}`, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
      },
    });
    
    if (!response.ok) {
      return { success: false, error: `S&S API error: ${response.status}` };
    }
    
    const products = await response.json();
    console.log(`[S&S] API returned ${Array.isArray(products) ? products.length : 0} products for styleID ${styleId}`);
    
    if (!Array.isArray(products) || products.length === 0) {
      return { success: false, error: 'No products found for this style' };
    }
    
    // Get unique colors with their images
    const colorMap = new Map<string, ExtractedColor>();
    const sizes = new Set<string>();
    let brandName = '';
    let styleName = '';
    let description = '';
    let basePrice = '';
    let imageUrl = '';
    let minPrice = Infinity;
    
    for (const product of products) {
      // Get product info from first product
      if (!brandName) {
        brandName = product.brandName || '';
        styleName = product.styleName || '';
        description = product.title || `${brandName} ${styleName} - Premium quality apparel available in multiple colors and sizes.`;
      }
      
      // Track minimum price
      const price = product.customerPrice || product.salePrice || product.piecePrice || 0;
      if (price > 0 && price < minPrice) {
        minPrice = price;
        basePrice = price.toFixed(2);
      }
      
      // Add size
      if (product.sizeName) {
        sizes.add(product.sizeName);
      }
      
      // Add color with its front image (only if we haven't seen this color)
      if (product.colorName && !colorMap.has(product.colorName)) {
        // S&S API returns full URLs - only add base URL if it's a relative path
        let frontImage = '';
        if (product.colorFrontImage) {
          if (product.colorFrontImage.startsWith('http')) {
            frontImage = product.colorFrontImage;
          } else {
            frontImage = `${SS_IMAGE_BASE_URL}${product.colorFrontImage}`;
          }
        }
        
        // Use the first product's image as the main product image
        if (!imageUrl && frontImage) {
          imageUrl = frontImage;
        }
        
        colorMap.set(product.colorName, {
          name: product.colorName,
          hexCode: product.color1 || product.colorHex || undefined,
          imageUrl: frontImage || undefined,
          swatchUrl: frontImage || undefined,
        });
      }
    }
    
    const colors = Array.from(colorMap.values());
    console.log(`[S&S] Extracted ${colors.length} colors with images`);
    
    return {
      success: true,
      data: {
        brandName,
        styleName,
        styleNumber: styleNumber,
        description,
        basePrice,
        imageUrl,
        thumbnailUrl: imageUrl,
        colors,
        sizes: Array.from(sizes),
        sourceUrl: url,
        sourceSite: 'S&S Activewear',
      },
    };
  } catch (error: any) {
    console.error('[S&S] Import error:', error);
    return { success: false, error: error.message || 'Failed to import from S&S Activewear' };
  }
}

function parseSanMarProduct($: cheerio.CheerioAPI, url: string, isAuthenticated: boolean = false): ExtractedProduct {
  try {
    // Extract style number from URL (e.g., /p/7462_Gold/ -> 7462)
    const urlStyleMatch = url.match(/\/p\/([A-Za-z0-9]+)/i);
    let styleNumber = urlStyleMatch?.[1] || '';
    styleNumber = styleNumber.replace(/_.*$/, '');
    
    // Check if this is actually a login page (not just a page with header login form)
    // Only consider it a login wall if the MAIN content is a login form, not header nav
    const h1Text = $('h1').first().text().trim().toLowerCase();
    const hasProductContent = $('h3, .product-name, [itemprop="name"], .pdp-product-name').length > 0;
    const hasColorOptions = $('a[href*="/p/' + styleNumber + '_"]').length > 0;
    
    const isActualLoginPage = (h1Text === 'log in' || h1Text === 'login' || h1Text === 'sign in') 
      && !hasProductContent && !hasColorOptions;
    
    if (isActualLoginPage) {
      console.log('[SanMar] Detected login page, no product content found');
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
    
    console.log('[SanMar] Product content detected, parsing page...');
    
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

    // styleNumber already extracted above
    console.log('[SanMar] Parsing product, styleNumber:', styleNumber);

    // For SanMar, the product title is in the <title> tag as "Product Name | Product | SanMar"
    // Extract the first part of the title which contains the actual product name
    let styleName = '';
    
    // Best source: Extract from title tag (most reliable for SanMar)
    const pageTitle = $('title').text().trim();
    if (pageTitle) {
      const titleParts = pageTitle.split('|');
      if (titleParts.length > 0) {
        styleName = titleParts[0].trim();
        console.log('[SanMar] Found styleName from title tag:', styleName);
      }
    }
    
    // Fallback to og:title
    if (!styleName) {
      const ogTitle = $('meta[property="og:title"]').attr('content');
      if (ogTitle) {
        styleName = ogTitle.split('|')[0]?.trim() || '';
        console.log('[SanMar] Found styleName from og:title:', styleName);
      }
    }
    
    // Fallback to HTML selectors
    if (!styleName) {
      const nameSelectors = [
        'h3',
        'h1.product-name',
        '.pdp-product-name',
        '[itemprop="name"]',
      ];
      for (const selector of nameSelectors) {
        const text = $(selector).first().text().trim();
        const lowerText = text.toLowerCase();
        if (text && text.length > 2 && text.length < 200 && 
            !lowerText.includes('log in') && !lowerText.includes('login') && !lowerText.includes('sign in')) {
          styleName = text;
          console.log('[SanMar] Found styleName from', selector, ':', styleName);
          break;
        }
      }
    }

    // Use JSON-LD data if available
    if (jsonLdData) {
      if (!styleName && jsonLdData.name) styleName = jsonLdData.name;
      if (!styleNumber && jsonLdData.sku) styleNumber = jsonLdData.sku;
      console.log('[SanMar] JSON-LD data found:', jsonLdData.name || 'no name');
    }
    
    // Extract from SanMar's digitalData object: digitalData["productData"] = {...}
    let sanmarProductData: any = null;
    const digitalDataMatch = $.html().match(/digitalData\["productData"\]\s*=\s*(\{[^}]+\})/);
    if (digitalDataMatch) {
      try {
        sanmarProductData = JSON.parse(digitalDataMatch[1]);
        console.log('[SanMar] Found digitalData:', sanmarProductData);
        
        // Use product name from digitalData if not already found
        if (!styleName && sanmarProductData.productName) {
          styleName = sanmarProductData.productName.replace(/[®™]/g, '').trim();
        }
      } catch (e) {
        console.log('[SanMar] Failed to parse digitalData');
      }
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
    
    // Fallback to digitalData, meta or JSON-LD
    if (!brandName) {
      brandName = sanmarProductData?.productBrand
        || $('meta[property="og:brand"]').attr('content') 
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
    
    let description = $('div.product-description, .pdp-description, [data-testid="description"], [itemprop="description"], .description').first().text().trim()
      || $('meta[name="description"]').attr('content') 
      || jsonLdData?.description
      || '';
    
    // Create a basic description from brand and product name if none found
    if (!description && brandName && styleName) {
      description = `${brandName} ${styleName} - Premium quality apparel available in multiple colors and sizes.`;
    }
    
    const priceText = $('.product-price, .pdp-price, [data-testid="price"], [itemprop="price"], .price').first().text().trim();
    let basePrice = extractPrice(priceText);
    if (!basePrice && jsonLdData?.offers?.price) {
      basePrice = String(jsonLdData.offers.price);
    }
    
    let imageUrl = '';
    
    // For SanMar, extract images from their CDN (cdnp.sanmar.com)
    // Look for high-resolution images (1200W or 624W) that contain the style number
    const rawHtml = $.html();
    
    // Find high-res product images from CDN
    const cdnImagePattern = /cdnp\.sanmar\.com[^"'\s]+(?:1200W|624W)[^"'\s]+\.(jpg|png|webp)/gi;
    const cdnMatches = rawHtml.match(cdnImagePattern);
    if (cdnMatches && cdnMatches.length > 0) {
      // Filter to only images that match the style number if we have one
      let filteredMatches: string[] = [...cdnMatches];
      if (styleNumber) {
        const styleMatches = cdnMatches.filter(img => img.toUpperCase().includes(styleNumber.toUpperCase()));
        if (styleMatches.length > 0) {
          filteredMatches = styleMatches;
          console.log('[SanMar] Filtered CDN images to style number:', styleNumber);
        }
      }
      
      // Prefer ModelFront images, then FlatFront, then any front
      const modelFrontImage = filteredMatches.find(img => img.toLowerCase().includes('modelfront'));
      const flatFrontImage = filteredMatches.find(img => img.toLowerCase().includes('flatfront'));
      const anyFrontImage = filteredMatches.find(img => img.toLowerCase().includes('front'));
      
      imageUrl = 'https://' + (modelFrontImage || flatFrontImage || anyFrontImage || filteredMatches[0]);
      console.log('[SanMar] Found CDN image:', imageUrl);
    }
    
    // Fallback to og:image
    if (!imageUrl) {
      let ogImage = $('meta[property="og:image"]').attr('content') || '';
      // Fix malformed SanMar og:image URLs (they sometimes have double slashes)
      if (ogImage) {
        // Remove domain prefix if it has the double-slash issue: "https://www.sanmar.com:443//cdnp.sanmar.com/..."
        const cdnMatch = ogImage.match(/cdnp\.sanmar\.com.+$/);
        if (cdnMatch) {
          ogImage = 'https://' + cdnMatch[0];
        }
        imageUrl = ogImage;
        console.log('[SanMar] Found og:image:', imageUrl);
      }
    }
    
    // Fallback to standard selectors
    if (!imageUrl) {
      imageUrl = $('img.product-image, .pdp-main-image img, [data-testid="main-image"], .product-gallery img, [itemprop="image"]').first().attr('src')
        || jsonLdData?.image
        || '';
    }
    
    // Last resort: find any image with the style number
    if (!imageUrl && styleNumber) {
      $('img').each((_: number, el: Element) => {
        const src = $(el).attr('src') || '';
        if (src.includes(styleNumber)) {
          imageUrl = src;
          return false;
        }
      });
    }
    
    const colors: ExtractedColor[] = [];
    
    // First, try to extract colors from embedded JavaScript/JSON data
    // SanMar often embeds product variant data in script tags
    $('script').each((_: number, el: Element) => {
      const scriptContent = $(el).html() || '';
      
      // Look for colorOptions or similar data structures
      const colorArrayMatches = scriptContent.match(/colorOptions?\s*[=:]\s*(\[[^\]]+\])/gi);
      if (colorArrayMatches) {
        for (const match of colorArrayMatches) {
          try {
            const jsonPart = match.replace(/colorOptions?\s*[=:]\s*/, '');
            const colorData = JSON.parse(jsonPart);
            if (Array.isArray(colorData)) {
              colorData.forEach((c: any) => {
                const name = c.name || c.colorName || c.label || c.value;
                if (name && !colors.find(x => x.name === name)) {
                  colors.push({ 
                    name, 
                    hexCode: c.hex || c.hexCode || c.color,
                    imageUrl: c.imageUrl || c.image,
                    swatchUrl: c.swatchUrl || c.swatch 
                  });
                }
              });
            }
          } catch {}
        }
      }
      
      // Look for product variants object
      if (scriptContent.includes('variants') || scriptContent.includes('colors') || scriptContent.includes('options')) {
        // Extract JSON object containing color/variant data
        const jsonMatch = scriptContent.match(/\{[^{}]*"colors?"[^{}]*:[^{}]*\[[^\]]+\][^{}]*\}/gi);
        if (jsonMatch) {
          for (const match of jsonMatch) {
            try {
              const data = JSON.parse(match);
              const colorList = data.colors || data.color || data.colorOptions || [];
              if (Array.isArray(colorList)) {
                colorList.forEach((c: any) => {
                  const name = typeof c === 'string' ? c : (c.name || c.colorName || c.label);
                  if (name && !colors.find(x => x.name === name)) {
                    colors.push({ name });
                  }
                });
              }
            } catch {}
          }
        }
        
        // Look for window.__INITIAL_STATE__ or similar hydration data
        const stateMatch = scriptContent.match(/window\.__\w+__\s*=\s*(\{[\s\S]*?\});?\s*(?:window\.|<\/script|$)/);
        if (stateMatch) {
          try {
            const stateData = JSON.parse(stateMatch[1]);
            // Deep search for colors array
            const findColors = (obj: any): void => {
              if (!obj || typeof obj !== 'object') return;
              if (Array.isArray(obj.colors) || Array.isArray(obj.colorOptions) || Array.isArray(obj.availableColors)) {
                const arr = obj.colors || obj.colorOptions || obj.availableColors;
                arr.forEach((c: any) => {
                  const name = typeof c === 'string' ? c : (c.name || c.colorName || c.label || c.value);
                  if (name && !colors.find(x => x.name === name)) {
                    colors.push({ 
                      name,
                      hexCode: c.hex || c.hexCode,
                      swatchUrl: c.swatch || c.swatchUrl || c.image
                    });
                  }
                });
              }
              Object.values(obj).forEach(v => findColors(v));
            };
            findColors(stateData);
          } catch {}
        }
      }
    });
    
    // Then try HTML selectors for color swatches
    $('.color-swatch, .pdp-color-swatch, [data-testid="color-swatch"], .swatch, [data-color], .color-option, .colorOption, a[data-color-name], button[data-color-name], .product-colors li, .color-selector button, .color-picker button').each((_: number, el: Element) => {
      const name = $(el).attr('title') || $(el).attr('data-color-name') || $(el).attr('data-color') || $(el).attr('aria-label') || $(el).text().trim();
      const hexCode = $(el).css('background-color') || $(el).attr('data-hex');
      const swatchUrl = $(el).find('img').attr('src') || $(el).attr('data-swatch-url');
      if (name && name.length < 50 && name.length > 1 && !colors.find(x => x.name === name)) {
        colors.push({ name, hexCode, swatchUrl });
      }
    });
    
    // Try to extract colors from SanMar color variant links
    // Links look like: <a href="/p/7462_Apricot">Apricot</a>
    const colorSelector = 'a[href*="/p/' + styleNumber + '_"]';
    const colorLinksCount = $(colorSelector).length;
    console.log('[SanMar] Color selector:', colorSelector, '| Found links:', colorLinksCount);
    
    // Helper function to extract colors from a cheerio instance
    const extractColorsFromPage = ($page: cheerio.CheerioAPI) => {
      const pageColors: ExtractedColor[] = [];
      
      $page(colorSelector).each((_: number, el) => {
        const href = $page(el).attr('href') || '';
        // Get color name from link text first (more accurate)
        let colorName = $page(el).text().trim();
        
        // Fallback to extracting from URL
        if (!colorName || colorName.length > 50) {
          const colorMatch = href.match(/\/p\/[A-Za-z0-9]+_([A-Za-z]+)/i);
          if (colorMatch?.[1]) {
            colorName = colorMatch[1].replace(/([A-Z])/g, ' $1').trim(); // CamelCase to spaces
          }
        }
        
        // Get swatch image URL
        const swatchUrl = $page(el).find('img').attr('src') || '';
        
        if (colorName && colorName.length > 0 && colorName.length < 50 && !pageColors.find(x => x.name.toLowerCase() === colorName.toLowerCase())) {
          pageColors.push({ name: colorName, swatchUrl: swatchUrl || undefined });
        }
      });
      
      // Also try generic color links
      if (pageColors.length === 0) {
        $page('a[href*="_"]').each((_: number, el) => {
          const href = $page(el).attr('href') || '';
          const colorMatch = href.match(/\/p\/[A-Za-z0-9]+_([A-Za-z]+)/i);
          if (colorMatch?.[1]) {
            const colorName = colorMatch[1].replace(/([A-Z])/g, ' $1').trim();
            if (!pageColors.find(x => x.name.toLowerCase() === colorName.toLowerCase())) {
              pageColors.push({ name: colorName });
            }
          }
        });
      }
      
      return pageColors;
    };
    
    // First, try to extract colors from base product page if available (has ALL colors)
    const baseHtml = (global as any).__sanmarBaseHtml;
    if (baseHtml) {
      console.log('[SanMar] Extracting colors from base product page');
      const $base = cheerio.load(baseHtml);
      const baseColors = extractColorsFromPage($base);
      console.log('[SanMar] Found', baseColors.length, 'colors from base page');
      baseColors.forEach(c => {
        if (!colors.find(x => x.name.toLowerCase() === c.name.toLowerCase())) {
          colors.push(c);
        }
      });
      // Clear the global
      delete (global as any).__sanmarBaseHtml;
    }
    
    // Also extract from current page (in case base page failed or has different colors)
    const currentPageColors = extractColorsFromPage($);
    currentPageColors.forEach(c => {
      if (!colors.find(x => x.name.toLowerCase() === c.name.toLowerCase())) {
        colors.push(c);
      }
    });
    
    console.log('[SanMar] Found', colors.length, 'colors from links');

    // If no colors found from links, extract all color codes from the raw HTML
    // SanMar pages contain references like "7462_Apricot", "7462_Black", etc. in JavaScript/image URLs
    if (colors.length <= 1 && styleNumber) {
      const rawHtml = $.html();
      const colorCodePattern = new RegExp(`${styleNumber}_([A-Za-z]+)`, 'g');
      const foundColors = new Set<string>();
      let match;
      while ((match = colorCodePattern.exec(rawHtml)) !== null) {
        const colorCode = match[1];
        // Skip image size suffixes like "1200W", "128W", etc.
        if (colorCode && !colorCode.match(/^\d+W?$/) && colorCode.length > 1 && colorCode.length < 30) {
          foundColors.add(colorCode);
        }
      }
      
      console.log('[SanMar] Found', foundColors.size, 'colors from raw HTML patterns');
      
      foundColors.forEach(colorCode => {
        // Convert CamelCase to readable name: "BlustFrost" -> "Blust Frost"
        const colorName = colorCode.replace(/([a-z])([A-Z])/g, '$1 $2');
        if (!colors.find(x => x.name.toLowerCase() === colorName.toLowerCase())) {
          colors.push({ name: colorName });
        }
      });
    }
    
    console.log('[SanMar] Total colors found:', colors.length);

    // Extract color from URL if no colors found (e.g., /7462_Gold/)
    if (colors.length === 0) {
      const colorMatch = url.match(/\/[A-Za-z0-9]+_([A-Za-z]+)/i);
      if (colorMatch?.[1]) {
        const colorName = colorMatch[1].replace(/([A-Z])/g, ' $1').trim();
        colors.push({ name: colorName });
      }
    }
    
    const sizes: string[] = [];
    
    // First try to extract sizeLabel from embedded JSON (e.g., "Adult Sizes: XS-4XL")
    const sizeLabelMatch = rawHtml.match(/"sizeLabel"\s*:\s*"([^"]+)"/i);
    if (sizeLabelMatch) {
      const sizeLabel = sizeLabelMatch[1];
      console.log('[SanMar] Found sizeLabel:', sizeLabel);
      
      // Parse size range like "XS-4XL" or "S-3XL"
      const rangeMatch = sizeLabel.match(/([0-9]*X*[SML])-([0-9]*X*[SML])/i);
      if (rangeMatch) {
        const sizeOrder = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL'];
        const startSize = rangeMatch[1].toUpperCase();
        const endSize = rangeMatch[2].toUpperCase();
        const startIndex = sizeOrder.indexOf(startSize);
        const endIndex = sizeOrder.indexOf(endSize);
        
        if (startIndex !== -1 && endIndex !== -1 && startIndex <= endIndex) {
          for (let i = startIndex; i <= endIndex; i++) {
            sizes.push(sizeOrder[i]);
          }
          console.log('[SanMar] Parsed size range:', sizes);
        }
      }
    }
    
    // Try to extract from embedded JavaScript/JSON if no sizes yet
    if (sizes.length === 0) {
      $('script').each((_: number, el: Element) => {
        const scriptContent = $(el).html() || '';
        const sizeArrayMatches = scriptContent.match(/sizeOptions?\s*[=:]\s*(\[[^\]]+\])/gi);
        if (sizeArrayMatches) {
          for (const match of sizeArrayMatches) {
            try {
              const jsonPart = match.replace(/sizeOptions?\s*[=:]\s*/, '');
              const sizeData = JSON.parse(jsonPart);
              if (Array.isArray(sizeData)) {
                sizeData.forEach((s: any) => {
                  const size = typeof s === 'string' ? s : (s.name || s.sizeName || s.label || s.value);
                  if (size && size.length < 20 && !sizes.includes(size)) {
                    sizes.push(size);
                  }
                });
              }
            } catch {}
          }
        }
      });
    }
    
    // Then try HTML selectors
    if (sizes.length === 0) {
      $('.size-option, .pdp-size-option, [data-testid="size-option"], [data-size], select[name*="size"] option, .size-selector button, button[data-size], a[data-size]').each((_: number, el: Element) => {
        const size = $(el).attr('data-size') || $(el).attr('value') || $(el).text().trim();
        if (size && size.length < 20 && !sizes.includes(size) && !size.includes('Select') && size.length > 0) {
          sizes.push(size);
        }
      });
    }
    
    // For SanMar apparel, use standard sizes if none extracted
    // Most apparel comes in XS-4XL standard sizes
    if (sizes.length === 0) {
      const standardSizes = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];
      console.log('[SanMar] No sizes found, using standard apparel sizes');
      sizes.push(...standardSizes);
    }
    
    console.log('[SanMar] Final sizes:', sizes);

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
