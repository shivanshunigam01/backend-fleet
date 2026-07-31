import { Router } from "express";
import * as ctrl from "../controllers/ops.controller.js";
import { authenticate } from "../middlewares/authenticate.middleware.js";
import { hasPermission } from "../middlewares/rbacGuards.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  fuelStationSchema,
  fuelCardSchema,
  fuelEntrySchema,
  tyreCreateSchema,
  tyreEventSchema,
  warehouseSchema,
  vendorSchema,
  inventoryItemSchema,
  stockMoveSchema,
  consumePartsSchema,
  purchaseOrderSchema,
  grnSchema,
} from "../validators/ops.validator.js";

export const fuelRoutes = Router();
fuelRoutes.use(authenticate);
fuelRoutes.get("/dashboard", hasPermission("Fuel.View"), asyncHandler(ctrl.fuelDashboard));
fuelRoutes.get("/analytics", hasPermission("Fuel.View"), asyncHandler(ctrl.fuelAnalytics));
fuelRoutes.get("/stations", hasPermission("Fuel.View"), asyncHandler(ctrl.listFuelStations));
fuelRoutes.post(
  "/stations",
  hasPermission("Fuel.Create"),
  validate(fuelStationSchema),
  asyncHandler(ctrl.createFuelStation),
);
fuelRoutes.patch("/stations/:id", hasPermission("Fuel.Update"), asyncHandler(ctrl.updateFuelStation));
fuelRoutes.get("/cards", hasPermission("Fuel.View"), asyncHandler(ctrl.listFuelCards));
fuelRoutes.post("/cards", hasPermission("Fuel.Create"), validate(fuelCardSchema), asyncHandler(ctrl.createFuelCard));
fuelRoutes.patch("/cards/:id", hasPermission("Fuel.Update"), asyncHandler(ctrl.updateFuelCard));
fuelRoutes.get("/entries", hasPermission("Fuel.View"), asyncHandler(ctrl.listFuelEntries));
fuelRoutes.post(
  "/entries",
  hasPermission("Fuel.Create"),
  upload("file"),
  (req, _res, next) => {
    // multipart fields arrive as strings — coerce numeric fields before Joi
    const b = req.body as Record<string, unknown>;
    for (const k of ["litres", "rate", "amount", "previousOdometerKm", "currentOdometerKm", "lat", "lng"]) {
      if (b[k] !== undefined && b[k] !== "") b[k] = Number(b[k]);
    }
    next();
  },
  validate(fuelEntrySchema),
  asyncHandler(ctrl.createFuelEntry),
);

export const tyreRoutes = Router();
tyreRoutes.use(authenticate);
tyreRoutes.get("/dashboard", hasPermission("Tyre.View"), asyncHandler(ctrl.tyreDashboard));
tyreRoutes.get("/", hasPermission("Tyre.View"), asyncHandler(ctrl.listTyres));
tyreRoutes.post("/", hasPermission("Tyre.Manage"), validate(tyreCreateSchema), asyncHandler(ctrl.createTyre));
tyreRoutes.get("/:id", hasPermission("Tyre.View"), asyncHandler(ctrl.getTyre));
tyreRoutes.patch("/:id", hasPermission("Tyre.Manage"), asyncHandler(ctrl.updateTyre));
tyreRoutes.post(
  "/:id/events",
  hasPermission("Tyre.Manage"),
  validate(tyreEventSchema),
  asyncHandler(ctrl.tyreEvent),
);

export const inventoryRoutes = Router();
inventoryRoutes.use(authenticate);
inventoryRoutes.get("/dashboard", hasPermission("Inventory.View"), asyncHandler(ctrl.inventoryDashboard));
inventoryRoutes.get("/warehouses", hasPermission("Inventory.View"), asyncHandler(ctrl.listWarehouses));
inventoryRoutes.post(
  "/warehouses",
  hasPermission("Inventory.Manage"),
  validate(warehouseSchema),
  asyncHandler(ctrl.createWarehouse),
);
inventoryRoutes.get("/vendors", hasPermission("Inventory.View"), asyncHandler(ctrl.listVendors));
inventoryRoutes.post(
  "/vendors",
  hasPermission("Inventory.Manage"),
  validate(vendorSchema),
  asyncHandler(ctrl.createVendor),
);
inventoryRoutes.patch("/vendors/:id", hasPermission("Inventory.Manage"), asyncHandler(ctrl.updateVendor));
inventoryRoutes.get("/items", hasPermission("Inventory.View"), asyncHandler(ctrl.listInventoryItems));
inventoryRoutes.post(
  "/items",
  hasPermission("Inventory.Manage"),
  validate(inventoryItemSchema),
  asyncHandler(ctrl.createInventoryItem),
);
inventoryRoutes.patch("/items/:id", hasPermission("Inventory.Manage"), asyncHandler(ctrl.updateInventoryItem));
inventoryRoutes.post(
  "/items/:id/images",
  hasPermission("Inventory.Manage"),
  upload("file"),
  asyncHandler(ctrl.uploadInventoryImage),
);
inventoryRoutes.post(
  "/movements",
  hasPermission("Inventory.Manage"),
  validate(stockMoveSchema),
  asyncHandler(ctrl.stockMove),
);
inventoryRoutes.get("/movements", hasPermission("Inventory.View"), asyncHandler(ctrl.listStockMovements));
inventoryRoutes.post(
  "/consume",
  hasPermission("Inventory.Manage"),
  validate(consumePartsSchema),
  asyncHandler(ctrl.consumeParts),
);
inventoryRoutes.get("/purchase-orders", hasPermission("Inventory.View"), asyncHandler(ctrl.listPurchaseOrders));
inventoryRoutes.post(
  "/purchase-orders",
  hasPermission("Inventory.Manage"),
  validate(purchaseOrderSchema),
  asyncHandler(ctrl.createPurchaseOrder),
);
inventoryRoutes.post(
  "/purchase-orders/:id/approve",
  hasPermission("Inventory.Manage"),
  asyncHandler(ctrl.approvePurchaseOrder),
);
inventoryRoutes.post(
  "/purchase-orders/:id/grn",
  hasPermission("Inventory.Manage"),
  validate(grnSchema),
  asyncHandler(ctrl.receiveGrn),
);
