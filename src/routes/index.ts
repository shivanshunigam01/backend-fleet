import { Router } from "express";
import healthRoutes from "./health.routes.js";
import authRoutes from "./auth.routes.js";
import {
  organizationRoutes,
  branchRoutes,
  userRoutes,
  roleRoutes,
  permissionRoutes,
  profileRoutes,
} from "./admin.routes.js";
import {
  vehicleRoutes,
  driverRoutes,
  tripRoutes,
  dispatchRoutes,
  gpsRoutes,
  locationRoutes,
  dashboardRoutes,
} from "./fleet.routes.js";
import { fuelRoutes, tyreRoutes, inventoryRoutes } from "./ops.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/organizations", organizationRoutes);
router.use("/branches", branchRoutes);
router.use("/users", userRoutes);
router.use("/roles", roleRoutes);
router.use("/permissions", permissionRoutes);
router.use("/profile", profileRoutes);

router.use("/vehicles", vehicleRoutes);
router.use("/drivers", driverRoutes);
router.use("/trips", tripRoutes);
router.use("/dispatch", dispatchRoutes);
router.use("/gps", gpsRoutes);
router.use("/locations", locationRoutes);
router.use("/dashboard", dashboardRoutes);

router.use("/fuel", fuelRoutes);
router.use("/tyres", tyreRoutes);
router.use("/inventory", inventoryRoutes);

export default router;
