import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";
import { log } from "./logger";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const viteLogger = createLogger();

// Re-export log function from logger for backward compatibility
export { log };

function withLoyaltyHead(html: string, head?: string) {
  return head ? html.replace("</head>", () => head + "</head>") : html;
}

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
    cors: true,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      info: (msg, options) => {
        // Suppress misleading "Frontend is available at" messages from Vite
        // since the frontend is served through Express in middleware mode
        if (msg.includes('localhost:5173') || msg.includes('available at')) return;
        viteLogger.info(msg, options);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  
  // Serve server/public directory in development for CSS files
  app.use(express.static(path.resolve(__dirname, "public"), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.css')) {
        res.setHeader('Content-Type', 'text/css');
      }
    }
  }));
  
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    // Skip API routes - let them be handled by the API router
    if (url.startsWith('/api')) {
      return next();
    }

    try {
      const clientTemplate = path.resolve(
        __dirname,
        "..",
        "client",
        res.locals.formEmbed ? "form-embed.html" : "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(withLoyaltyHead(page, res.locals.loyaltyHead));
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.css')) {
        res.setHeader('Content-Type', 'text/css');
      }
    }
  }));

  const appHtml = fs.readFileSync(path.resolve(distPath, "index.html"), "utf8");

  // fall through to index.html if the file doesn't exist
  app.use("*", (req, res, next) => {
    // Skip API routes - let them be handled by the API router
    if (req.originalUrl.startsWith('/api')) {
      return next();
    }
    if (res.locals.loyaltyHead) {
      return res.type("html").send(withLoyaltyHead(appHtml, res.locals.loyaltyHead));
    }
    res.sendFile(path.resolve(distPath, res.locals.formEmbed ? "form-embed.html" : "index.html"));
  });
}
