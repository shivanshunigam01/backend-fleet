import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import * as healthController from "../controllers/health.controller.js";

const router = Router();

router.get("/", asyncHandler(healthController.getHealth));

export default router;
