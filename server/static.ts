import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { injectMetaTags } from "./seo";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  const noCacheFiles = ['.html', 'sw.js', 'manifest.json', 'favicon.png'];
  app.use(express.static(distPath, {
    setHeaders: (res, filePath) => {
      if (noCacheFiles.some(f => filePath.endsWith(f))) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (filePath.includes('/assets/') || filePath.includes('/products/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (filePath.match(/\.(png|jpg|jpeg|gif|webp|svg|avif|ico)$/i)) {
        res.setHeader('Cache-Control', 'public, max-age=2592000');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    }
  }));

  const indexPath = path.resolve(distPath, "index.html");
  let cachedHtml = "";
  try {
    cachedHtml = fs.readFileSync(indexPath, "utf-8");
  } catch {}

  app.use("*", (req, res) => {
    const urlPath = req.originalUrl.split("?")[0];

    if (urlPath.startsWith('/assets/')) {
      return res.status(404).end();
    }

    res.setHeader('Cache-Control', 'no-cache');
    if (cachedHtml) {
      const html = injectMetaTags(cachedHtml, urlPath);
      res.status(200).set({ "Content-Type": "text/html" }).end(html);
    } else {
      res.sendFile(indexPath);
    }
  });
}
