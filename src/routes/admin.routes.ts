import { Router } from "express";
import * as ctrl from "../controllers/admin.controller.js";
import { authenticate } from "../middlewares/authenticate.middleware.js";
import { authorize, authorizeAny } from "../middlewares/authorize.middleware.js";
import { hasPermission, isSuperAdmin, isOrganizationAdmin } from "../middlewares/rbacGuards.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  orgCreateSchema,
  branchCreateSchema,
  userCreateSchema,
  inviteSchema,
  roleCreateSchema,
  profileUpdateSchema,
} from "../validators/auth.validator.js";

export const organizationRoutes = Router();
organizationRoutes.use(authenticate);
organizationRoutes.get("/", authorizeAny("Organization.View", "System.Manage"), asyncHandler(ctrl.listOrgs));
organizationRoutes.post("/", isSuperAdmin, validate(orgCreateSchema), asyncHandler(ctrl.createOrg));
organizationRoutes.get("/:id", authorize("Organization.View"), asyncHandler(ctrl.getOrg));
organizationRoutes.patch("/:id", hasPermission("Organization.Update"), asyncHandler(ctrl.updateOrg));
organizationRoutes.post("/:id/logo", hasPermission("Organization.Update"), upload("file"), asyncHandler(ctrl.uploadOrgLogo));

export const branchRoutes = Router();
branchRoutes.use(authenticate);
branchRoutes.get("/", hasPermission("Branch.View"), asyncHandler(ctrl.listBranches));
branchRoutes.post("/", hasPermission("Branch.Create"), validate(branchCreateSchema), asyncHandler(ctrl.createBranch));
branchRoutes.get("/:id", hasPermission("Branch.View"), asyncHandler(ctrl.getBranch));
branchRoutes.patch("/:id", hasPermission("Branch.Update"), asyncHandler(ctrl.updateBranch));
branchRoutes.delete("/:id", hasPermission("Branch.Delete"), asyncHandler(ctrl.deleteBranch));

export const userRoutes = Router();
userRoutes.use(authenticate);
userRoutes.get("/", hasPermission("User.View"), asyncHandler(ctrl.listUsers));
userRoutes.post("/", hasPermission("User.Create"), validate(userCreateSchema), asyncHandler(ctrl.createUser));
userRoutes.post("/invite", hasPermission("User.Invite"), validate(inviteSchema), asyncHandler(ctrl.inviteUser));
userRoutes.get("/:id", hasPermission("User.View"), asyncHandler(ctrl.getUser));
userRoutes.patch("/:id", hasPermission("User.Update"), asyncHandler(ctrl.updateUser));
userRoutes.post("/:id/deactivate", hasPermission("User.Deactivate"), asyncHandler(ctrl.deactivateUser));
userRoutes.post("/:id/roles", hasPermission("Role.Assign"), asyncHandler(ctrl.assignRoles));
userRoutes.get("/:id/activity", hasPermission("User.View"), asyncHandler(ctrl.activityTimeline));

export const roleRoutes = Router();
roleRoutes.use(authenticate);
roleRoutes.get("/", hasPermission("Role.View"), asyncHandler(ctrl.listRoles));
roleRoutes.post("/", hasPermission("Role.Create"), validate(roleCreateSchema), asyncHandler(ctrl.createRole));
roleRoutes.patch("/:id", hasPermission("Role.Update"), asyncHandler(ctrl.updateRole));

export const permissionRoutes = Router();
permissionRoutes.use(authenticate);
permissionRoutes.get("/", hasPermission("Permission.View"), asyncHandler(ctrl.listPermissions));

export const profileRoutes = Router();
profileRoutes.use(authenticate);
profileRoutes.get("/", asyncHandler(ctrl.getProfile));
profileRoutes.patch("/", validate(profileUpdateSchema), asyncHandler(ctrl.updateProfile));
profileRoutes.post("/avatar", upload("file"), asyncHandler(ctrl.uploadAvatar));
profileRoutes.get("/activity", asyncHandler(ctrl.activityTimeline));

void isOrganizationAdmin;
