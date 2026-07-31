import dotenv from "dotenv";
import Joi from "joi";

dotenv.config();

/**
 * Central environment validation — fail fast on boot if required vars are missing.
 */
const schema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "production", "test").default("development"),
  PORT: Joi.number().default(4000),
  APP_NAME: Joi.string().default("zentro-fleet-api"),
  APP_VERSION: Joi.string().default("1.0.0"),
  FRONTEND_URL: Joi.string().uri().required(),
  API_URL: Joi.string().uri().required(),

  MONGO_URI: Joi.string().required(),
  REDIS_URL: Joi.string().allow("").optional(),

  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().default("15m"),
  REFRESH_SECRET: Joi.string().min(16).required(),
  REFRESH_EXPIRES_IN: Joi.string().default("7d"),

  COOKIE_SECRET: Joi.string().min(8).required(),
  COOKIE_SECURE: Joi.boolean().truthy("true").falsy("false").default(false),
  COOKIE_SAME_SITE: Joi.string().valid("lax", "strict", "none").default("lax"),

  SMTP_HOST: Joi.string().allow("").optional(),
  SMTP_PORT: Joi.number().default(587),
  SMTP_USER: Joi.string().allow("").optional(),
  SMTP_PASSWORD: Joi.string().allow("").optional(),
  SMTP_FROM: Joi.string().allow("").optional(),
  ADMIN_EMAIL: Joi.string().allow("").optional(),

  CLOUDINARY_CLOUD_NAME: Joi.string().allow("").optional(),
  CLOUDINARY_API_KEY: Joi.string().allow("").optional(),
  CLOUDINARY_API_SECRET: Joi.string().allow("").optional(),
  CLOUDINARY_UPLOAD_FOLDER: Joi.string().default("zentroverse"),

  AISENSY_API_KEY: Joi.string().allow("").optional(),
  AISENSY_CAMPAIGN_NAME: Joi.string().allow("").optional(),
  AISENSY_BASE_URL: Joi.string().allow("").optional(),

  GEOAPIFY_API_KEY: Joi.string().allow("").optional(),

  RATE_LIMIT_WINDOW_MS: Joi.number().default(900_000),
  RATE_LIMIT_MAX: Joi.number().default(500),
  BCRYPT_ROUNDS: Joi.number().default(12),
  UPLOAD_MAX_MB: Joi.number().default(10),
  LOG_LEVEL: Joi.string().default("info"),

  SOCKET_CORS_ORIGIN: Joi.string().default("http://localhost:5173"),
}).unknown(true);

const { error, value } = schema.validate(process.env, { abortEarly: false });

if (error) {
  console.error("❌ Invalid environment configuration:\n", error.message);
  process.exit(1);
}

export const env = {
  nodeEnv: value.NODE_ENV as string,
  port: value.PORT as number,
  appName: value.APP_NAME as string,
  appVersion: value.APP_VERSION as string,
  frontendUrl: value.FRONTEND_URL as string,
  apiUrl: value.API_URL as string,
  isProd: value.NODE_ENV === "production",
  isDev: value.NODE_ENV === "development",

  mongoUri: value.MONGO_URI as string,
  redisUrl: (value.REDIS_URL as string) || "",

  jwt: {
    secret: value.JWT_SECRET as string,
    expiresIn: value.JWT_EXPIRES_IN as string,
  },
  refresh: {
    secret: value.REFRESH_SECRET as string,
    expiresIn: value.REFRESH_EXPIRES_IN as string,
  },

  cookie: {
    secret: value.COOKIE_SECRET as string,
    secure: value.COOKIE_SECURE as boolean,
    sameSite: value.COOKIE_SAME_SITE as "lax" | "strict" | "none",
  },

  smtp: {
    host: value.SMTP_HOST as string,
    port: value.SMTP_PORT as number,
    user: value.SMTP_USER as string,
    password: value.SMTP_PASSWORD as string,
    from: value.SMTP_FROM as string,
  },
  adminEmail: value.ADMIN_EMAIL as string,

  cloudinary: {
    cloudName: value.CLOUDINARY_CLOUD_NAME as string,
    apiKey: value.CLOUDINARY_API_KEY as string,
    apiSecret: value.CLOUDINARY_API_SECRET as string,
    folder: value.CLOUDINARY_UPLOAD_FOLDER as string,
  },

  aisensy: {
    apiKey: value.AISENSY_API_KEY as string,
    campaignName: value.AISENSY_CAMPAIGN_NAME as string,
    baseUrl: value.AISENSY_BASE_URL as string,
  },

  geoapify: {
    apiKey: (value.GEOAPIFY_API_KEY as string) || "",
  },

  rateLimit: {
    windowMs: value.RATE_LIMIT_WINDOW_MS as number,
    max: value.RATE_LIMIT_MAX as number,
  },

  bcryptRounds: value.BCRYPT_ROUNDS as number,
  uploadMaxMb: value.UPLOAD_MAX_MB as number,
  logLevel: value.LOG_LEVEL as string,
  socketCorsOrigin: value.SOCKET_CORS_ORIGIN as string,
} as const;

export default env;
