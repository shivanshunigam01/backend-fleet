import type { ObjectSchema } from "joi";
import { ValidationAppError } from "../utils/AppError.js";

/** Validate a payload against a Joi schema and return the sanitized value */
export function validateSchema<T>(schema: ObjectSchema, payload: unknown): T {
  const { error, value } = schema.validate(payload, {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  if (error) {
    throw new ValidationAppError(
      "Validation failed",
      error.details.map((d) => ({ field: d.path.join("."), message: d.message })),
    );
  }
  return value as T;
}
