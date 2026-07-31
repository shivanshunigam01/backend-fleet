import type { Request, Response, NextFunction } from "express";
import type { ObjectSchema } from "joi";
import { validationResult } from "express-validator";
import { ValidationAppError } from "../utils/AppError.js";

type Target = "body" | "query" | "params";

/** Joi-based request validation middleware */
export function validate(schema: ObjectSchema, target: Target = "body") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req[target], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      next(
        new ValidationAppError(
          "Validation failed",
          error.details.map((d) => ({ field: d.path.join("."), message: d.message })),
        ),
      );
      return;
    }
    (req as unknown as Record<string, unknown>)[target] = value;
    next();
  };
}

/** Express-Validator result checker (use after validator chains) */
export function validateExpress(req: Request, _res: Response, next: NextFunction): void {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    next(
      new ValidationAppError(
        "Validation failed",
        result.array().map((e) => ({
          field: "path" in e ? e.path : "field",
          message: e.msg,
        })),
      ),
    );
    return;
  }
  next();
}
