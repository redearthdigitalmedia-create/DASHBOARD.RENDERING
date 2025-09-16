import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// Production-only versioning redirect for HTML to bypass stubborn caches
const buildVersion = process.env.REPLIT_COMMIT_SHA || process.env.GIT_COMMIT || String(Math.floor(Date.now()/1000));

if (process.env.NODE_ENV === 'production' || app.get('env') === 'production') {
  app.use((req, res, next) => {
    // For HTML requests without version parameter, redirect to versioned URL
    if (req.method === 'GET' && 
        req.headers.accept?.includes('text/html') && 
        !req.query.v && 
        !req.path.startsWith('/api')) {
      const url = new URL(req.originalUrl, `http://${req.headers.host}`);
      url.searchParams.set('v', buildVersion);
      const versionedUrl = url.pathname + url.search;
      return res.redirect(302, versionedUrl);
    }
    
    // Set no-cache headers for HTML responses
    if (req.method === 'GET' && req.headers.accept?.includes('text/html')) {
      res.set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        'Surrogate-Control': 'no-store'
      });
    }
    next();
  });
}

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, async () => {
    log(`serving on port ${port}`);
    
    // Initialize daily export scheduler
    try {
      const { initializeDailyExport } = await import('./scheduler');
      initializeDailyExport();
      log('Daily export scheduler initialized successfully');
    } catch (error) {
      log('Daily export scheduler failed to initialize:', String(error));
    }
  });
})();
