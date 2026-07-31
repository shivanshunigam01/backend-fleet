/**
 * Validators folder — Joi / express-validator schemas per module.
 * Example placeholder kept for structure.
 */
import Joi from "joi";

export const idParamSchema = Joi.object({
  id: Joi.string().hex().length(24).required(),
});
