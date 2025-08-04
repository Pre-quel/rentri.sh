import express, { type Request, Response, NextFunction } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import slowDown from "express-slow-down";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { storage } from "./storage";
import { blockScrapers, antiScrapingHeaders } from "./middleware/anti-scraping";

const app = express();

// Trust proxy for rate limiting (required for Replit)
app.set('trust proxy', 1);

// Security headers - different config for development vs production
const isDevelopment = process.env.NODE_ENV === 'development';

app.use(helmet({
  contentSecurityPolicy: isDevelopment ? false : {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"], // Allow inline scripts in production with nonce
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"], // Allow WebSocket for Vite HMR
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'self'", "https:"], // Allow iframes from HTTPS sources only
      frameAncestors: ["'none'"], // Prevent embedding in frames
    },
  },
  crossOriginEmbedderPolicy: false, // Allow embedding external content
  referrerPolicy: { policy: "no-referrer" }
}));

// Rate limiting - more lenient in development
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDevelopment ? 1000 : 100, // More lenient in development
  message: { message: "Too many requests, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
  skip: isDevelopment ? (req) => req.path.startsWith('/__vite') : undefined, // Skip Vite HMR in dev
});

const createLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: isDevelopment ? 100 : 10, // More lenient in development
  message: { message: "Too many pastes created, please wait before creating more." },
  skip: (req) => {
    if (isDevelopment && req.path.startsWith('/__vite')) return true;
    return req.method !== 'POST' || !req.path.includes('/api/pastes');
  },
});

const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: isDevelopment ? 500 : 50, // More lenient in development
  delayMs: () => 500,
  validate: { delayMs: false }, // Disable warning message
  skip: isDevelopment ? (req) => req.path.startsWith('/__vite') : undefined,
});

app.use(limiter);
app.use(createLimiter);
app.use(speedLimiter);

// Anti-scraping middleware
app.use(antiScrapingHeaders);
app.use(blockScrapers);

// Anti-crawler measures - use the static robots.txt file
app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.sendFile('robots.txt', { root: 'public' });
});

app.use(express.json({ limit: '10mb' })); // Limit payload size
app.use(express.urlencoded({ extended: false, limit: '10mb' }));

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

  // Use PORT environment variable in production, default to 5000 for development
  // In production deployments, the PORT variable is provided by the platform
  const port = process.env.PORT || 5000;
  server.listen({
    port: Number(port),
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });

  // Setup cleanup service for expired pastes
  const cleanupInterval = setInterval(async () => {
    try {
      const deletedCount = await storage.cleanupExpiredPastes();
      if (deletedCount > 0) {
        log(`Cleaned up ${deletedCount} expired pastes`);
      }
    } catch (error) {
      log(`Error during cleanup: ${error}`);
    }
  }, 60 * 60 * 1000); // Run every hour

  // Cleanup on shutdown
  process.on('SIGTERM', () => {
    clearInterval(cleanupInterval);
  });
})();
