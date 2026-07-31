import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import path from "path";
import { env } from "./env.js";

const logsDir = path.resolve("logs");

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const consoleFormat = printf(({ level, message, timestamp: ts, ...meta }) => {
  const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
  return `${ts} [${level}] ${message}${extra}`;
});

const fileRotate = (filename: string, level?: string) =>
  new DailyRotateFile({
    dirname: logsDir,
    filename: `${filename}-%DATE%.log`,
    datePattern: "YYYY-MM-DD",
    maxFiles: "14d",
    zippedArchive: true,
    level,
  });

const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

/**
 * Winston logger — error / combined / development streams.
 * Morgan HTTP logs are piped via `morganStream`.
 */
export const logger = winston.createLogger({
  levels,
  level: env.logLevel === "info" ? "http" : env.logLevel,
  defaultMeta: { service: env.appName },
  format: combine(timestamp(), errors({ stack: true }), json()),
  transports: [
    new winston.transports.File({
      filename: path.join(logsDir, "error.log"),
      level: "error",
    }),
    new winston.transports.File({
      filename: path.join(logsDir, "combined.log"),
    }),
    fileRotate("app"),
    fileRotate("error", "error"),
  ],
});

if (env.isDev) {
  logger.add(
    new winston.transports.File({
      filename: path.join(logsDir, "development.log"),
      level: "debug",
    }),
  );
  logger.add(
    new winston.transports.Console({
      format: combine(colorize({ level: true }), timestamp({ format: "HH:mm:ss" }), consoleFormat),
    }),
  );
} else {
  logger.add(
    new winston.transports.Console({
      format: combine(timestamp(), json()),
    }),
  );
}

/** Stream adapter so Morgan writes into Winston */
export const morganStream = {
  write: (message: string) => {
    logger.log("http", message.trim());
  },
};
