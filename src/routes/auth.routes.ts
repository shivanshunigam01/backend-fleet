import { Router } from "express";
import Joi from "joi";
import * as ctrl from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.middleware.js";
import { authenticate, optionalAuthenticate } from "../middlewares/authenticate.middleware.js";
import { authRateLimiter } from "../middlewares/rateLimiter.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  loginSchema,
  refreshSchema,
  forgotSchema,
  resetSchema,
  changePasswordSchema,
  otpSendSchema,
  otpVerifySchema,
  acceptInviteSchema,
} from "../validators/auth.validator.js";
import * as userService from "../services/user.service.js";
import { sendSuccess } from "../utils/response.js";

const verifyEmailBodySchema = Joi.object({
  token: Joi.string().required(),
});

const router = Router();

router.post("/login", authRateLimiter, validate(loginSchema), asyncHandler(ctrl.login));
router.post("/refresh", authRateLimiter, validate(refreshSchema), asyncHandler(ctrl.refresh));
router.post("/logout", optionalAuthenticate, asyncHandler(ctrl.logout));
router.get("/me", authenticate, asyncHandler(ctrl.me));

router.post("/forgot-password", authRateLimiter, validate(forgotSchema), asyncHandler(ctrl.forgotPassword));
router.post("/reset-password", authRateLimiter, validate(resetSchema), asyncHandler(ctrl.resetPassword));
router.post("/change-password", authenticate, validate(changePasswordSchema), asyncHandler(ctrl.changePassword));

router.post("/verify-email/send", authenticate, asyncHandler(ctrl.sendVerification));
router.post("/verify-email", validate(verifyEmailBodySchema), asyncHandler(ctrl.verifyEmail));
router.get("/verify-email/:token", asyncHandler(ctrl.verifyEmail));

router.post("/otp/send", authRateLimiter, validate(otpSendSchema), asyncHandler(ctrl.sendOtp));
router.post("/otp/verify", authRateLimiter, validate(otpVerifySchema), asyncHandler(ctrl.verifyOtp));

router.get("/sessions", authenticate, asyncHandler(ctrl.listSessions));
router.delete("/sessions/:id", authenticate, asyncHandler(ctrl.revokeSession));
router.delete("/sessions", authenticate, asyncHandler(ctrl.revokeAllSessions));

router.post(
  "/accept-invite",
  authRateLimiter,
  validate(acceptInviteSchema),
  asyncHandler(async (req, res) => {
    return sendSuccess(res, await userService.acceptInvite(req.body.token, req.body.password));
  }),
);

export default router;
