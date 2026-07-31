import Joi from "joi";

export const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  remember: Joi.boolean().optional(),
  deviceId: Joi.string().allow("").optional(),
  deviceName: Joi.string().allow("").optional(),
});

export const refreshSchema = Joi.object({
  refreshToken: Joi.string().optional(),
});

export const forgotSchema = Joi.object({ email: Joi.string().email().required() });

export const resetSchema = Joi.object({
  token: Joi.string().required(),
  password: Joi.string().min(6).required(),
});

export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(6).required(),
});

export const otpSendSchema = Joi.object({
  email: Joi.string().email().optional(),
  phone: Joi.string().optional(),
  purpose: Joi.string().valid("login", "verify_email", "reset_password", "transaction").required(),
}).or("email", "phone");

export const otpVerifySchema = Joi.object({
  email: Joi.string().email().optional(),
  phone: Joi.string().optional(),
  purpose: Joi.string().required(),
  code: Joi.string().length(6).required(),
}).or("email", "phone");

export const orgCreateSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().required(),
  legalName: Joi.string().allow(""),
  email: Joi.string().email().allow(""),
  phone: Joi.string().allow(""),
  gstNumber: Joi.string().allow(""),
  panNumber: Joi.string().allow(""),
  timezone: Joi.string().allow(""),
  currency: Joi.string().allow(""),
  financialYearStart: Joi.string().allow(""),
  address: Joi.object().unknown(true),
  businessSettings: Joi.object().unknown(true),
});

export const branchCreateSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().required(),
  type: Joi.string().optional(),
  managerId: Joi.string().hex().length(24).allow(null, ""),
  email: Joi.string().email().allow(""),
  phone: Joi.string().allow(""),
  address: Joi.object().unknown(true),
  geo: Joi.object({
    type: Joi.string().valid("Point"),
    coordinates: Joi.array().items(Joi.number()).length(2),
  }).optional(),
  status: Joi.string().valid("active", "inactive"),
});

export const userCreateSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  name: Joi.string().required(),
  phone: Joi.string().allow(""),
  department: Joi.string().allow(""),
  designation: Joi.string().allow(""),
  roleIds: Joi.array().items(Joi.string().hex().length(24)),
  branchIds: Joi.array().items(Joi.string().hex().length(24)),
  extraPermissions: Joi.array().items(Joi.string()),
  status: Joi.string().valid("active", "invited", "suspended", "inactive"),
});

export const inviteSchema = Joi.object({
  email: Joi.string().email().required(),
  name: Joi.string().required(),
  roleIds: Joi.array().items(Joi.string().hex().length(24)),
  branchIds: Joi.array().items(Joi.string().hex().length(24)),
  department: Joi.string().allow(""),
});

export const roleCreateSchema = Joi.object({
  name: Joi.string().required(),
  slug: Joi.string().required(),
  description: Joi.string().allow(""),
  permissions: Joi.array().items(Joi.string()).min(1).required(),
});

export const acceptInviteSchema = Joi.object({
  token: Joi.string().required(),
  password: Joi.string().min(6).required(),
});

export const profileUpdateSchema = Joi.object({
  name: Joi.string().min(2),
  phone: Joi.string().allow(""),
  department: Joi.string().allow(""),
  designation: Joi.string().allow(""),
  avatarUrl: Joi.string().uri().allow(""),
  notificationPreferences: Joi.object({
    email: Joi.boolean(),
    whatsapp: Joi.boolean(),
    inApp: Joi.boolean(),
  }),
}).min(1);
