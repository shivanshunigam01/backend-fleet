import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import hpp from "hpp";
import path from "path";

import { env } from "./config/env.js";
import { corsOptions } from "./config/cors.js";
import { helmetOptions } from "./config/helmet.js";
import { cookieConfig } from "./config/authTokens.js";
import { morganStream } from "./config/logger.js";

import {
  requestIdMiddleware,
  requestLogger,
  rateLimiter,
  notFound,
  errorHandler,
} from "./middlewares/index.js";
import { mongoSanitize } from "./middlewares/mongoSanitize.middleware.js";

import apiRoutes from "./routes/index.js";

/**
 * Build Express application (foundation only — no ERP modules mounted yet).
 */
export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  // Security & platform middleware
  app.use(helmet(helmetOptions));
  app.use(cors(corsOptions));
  app.use(compression());
  app.use(rateLimiter);
  app.use(requestIdMiddleware);
  app.use(requestLogger);
  app.use(
    morgan(env.isProd ? "combined" : "dev", {
      stream: morganStream,
    }),
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser(cookieConfig.secret));
  app.use(mongoSanitize);
  app.use(hpp());

  // Static temp uploads (Cloudinary is preferred for production media)
  app.use("/uploads", express.static(path.resolve("uploads")));

  // API
  app.use("/api/v1", apiRoutes);

  // Load-balancer friendly alias
  app.get("/health", (req, res, next) => {
    void import("./controllers/health.controller.js")
      .then((m) => m.getHealth(req, res))
      .catch(next);
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
