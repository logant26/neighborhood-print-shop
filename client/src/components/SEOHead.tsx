import { useEffect } from "react";

interface SEOHeadProps {
  title?: string;
  description?: string;
  type?: "website" | "article";
  image?: string;
  url?: string;
  article?: {
    publishedTime?: string;
    author?: string;
    tags?: string[];
  };
}

export default function SEOHead({
  title = "Neighborhood Print Shop - Custom Apparel Printing",
  description = "Quality custom t-shirts, hoodies, and apparel with screen printing and DTF. Serving local businesses, teams, and organizations. All proceeds support Gospel education and training.",
  type = "website",
  image,
  url,
  article,
}: SEOHeadProps) {
  const siteName = "Neighborhood Print Shop";
  const fullTitle = title.includes(siteName) ? title : `${title} | ${siteName}`;

  useEffect(() => {
    document.title = fullTitle;

    const updateMeta = (name: string, content: string, isProperty = false) => {
      const attr = isProperty ? "property" : "name";
      let element = document.querySelector(`meta[${attr}="${name}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attr, name);
        document.head.appendChild(element);
      }
      element.setAttribute("content", content);
    };

    updateMeta("description", description);

    updateMeta("og:title", fullTitle, true);
    updateMeta("og:description", description, true);
    updateMeta("og:type", type, true);
    updateMeta("og:site_name", siteName, true);
    
    if (url) {
      updateMeta("og:url", url, true);
    }
    
    if (image) {
      updateMeta("og:image", image, true);
    }

    updateMeta("twitter:card", "summary_large_image");
    updateMeta("twitter:title", fullTitle);
    updateMeta("twitter:description", description);
    
    if (image) {
      updateMeta("twitter:image", image);
    }

    if (article) {
      if (article.publishedTime) {
        updateMeta("article:published_time", article.publishedTime, true);
      }
      if (article.author) {
        updateMeta("article:author", article.author, true);
      }
    }

    const existingSchema = document.querySelector('script[type="application/ld+json"][data-seo-head]');
    if (existingSchema) {
      existingSchema.remove();
    }

    const schemaScript = document.createElement("script");
    schemaScript.type = "application/ld+json";
    schemaScript.setAttribute("data-seo-head", "true");

    const baseSchema = {
      "@context": "https://schema.org",
      "@type": type === "article" ? "Article" : "LocalBusiness",
    };

    if (type === "article" && article) {
      Object.assign(baseSchema, {
        headline: title,
        description: description,
        author: {
          "@type": "Organization",
          name: article.author || siteName,
        },
        publisher: {
          "@type": "Organization",
          name: siteName,
        },
        datePublished: article.publishedTime,
        keywords: article.tags?.join(", "),
      });
    } else {
      Object.assign(baseSchema, {
        "@type": "LocalBusiness",
        name: siteName,
        description: "Custom apparel printing including screen printing, DTF, and embroidery. Serving businesses, teams, and organizations in Charlotte, NC.",
        url: "https://neighborhoodclt.com",
        telephone: "(704) 286-6505",
        email: "support@neighborhoodclt.com",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Charlotte",
          addressRegion: "NC",
          addressCountry: "US",
        },
        priceRange: "$$",
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Custom Apparel Services",
          itemListElement: [
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Screen Printing",
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "DTF Printing",
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Embroidery",
              },
            },
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: "Custom T-Shirts",
              },
            },
          ],
        },
      });
    }

    schemaScript.textContent = JSON.stringify(baseSchema);
    document.head.appendChild(schemaScript);

    return () => {
      const schema = document.querySelector('script[type="application/ld+json"][data-seo-head]');
      if (schema) {
        schema.remove();
      }
    };
  }, [fullTitle, description, type, image, url, article]);

  return null;
}
