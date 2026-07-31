import type { Request, Response } from "express";
import * as fuelService from "../services/fuel.service.js";
import * as tyreService from "../services/tyre.service.js";
import * as inventoryService from "../services/inventory.service.js";
import { sendSuccess, sendCreated, sendPaginated } from "../utils/response.js";
import { uploadToCloudinary } from "../helpers/cloudinary.helper.js";
import { NotFoundError } from "../utils/AppError.js";

const id = (req: Request) => String(req.params.id);
const org = (req: Request) => req.auth?.companyId!;
const actor = (req: Request) => ({
  id: req.auth?.userId,
  requestId: req.requestId,
  ip: req.ip,
});

// Fuel
export async function fuelDashboard(req: Request, res: Response) {
  return sendSuccess(res, await fuelService.fuelDashboard(org(req)));
}
export async function fuelAnalytics(req: Request, res: Response) {
  const groupBy = (req.query.groupBy as "vehicle" | "driver" | "branch") || "vehicle";
  return sendSuccess(res, await fuelService.fuelAnalytics(org(req), groupBy));
}
export async function listFuelStations(req: Request, res: Response) {
  const { items, meta } = await fuelService.listStations(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function createFuelStation(req: Request, res: Response) {
  return sendCreated(res, await fuelService.createStation(org(req), req.body, actor(req)));
}
export async function updateFuelStation(req: Request, res: Response) {
  return sendSuccess(res, await fuelService.updateStation(id(req), org(req), req.body, actor(req)));
}
export async function listFuelCards(req: Request, res: Response) {
  const { items, meta } = await fuelService.listCards(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function createFuelCard(req: Request, res: Response) {
  return sendCreated(res, await fuelService.createCard(org(req), req.body, actor(req)));
}
export async function updateFuelCard(req: Request, res: Response) {
  return sendSuccess(res, await fuelService.updateCard(id(req), org(req), req.body, actor(req)));
}
export async function listFuelEntries(req: Request, res: Response) {
  const { items, meta } = await fuelService.listEntries(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function createFuelEntry(req: Request, res: Response) {
  const body = { ...req.body };
  if (req.file) {
    const uploaded = await uploadToCloudinary(req.file.path, {
      folder: `${org(req)}/fuel`,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
    body.invoiceUrl = uploaded.url;
    body.invoicePublicId = uploaded.publicId;
  }
  return sendCreated(res, await fuelService.createEntry(org(req), body, actor(req)), "Fuel entry created");
}

// Tyres
export async function tyreDashboard(req: Request, res: Response) {
  return sendSuccess(res, await tyreService.tyreDashboard(org(req)));
}
export async function listTyres(req: Request, res: Response) {
  const { items, meta } = await tyreService.listTyres(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function getTyre(req: Request, res: Response) {
  return sendSuccess(res, await tyreService.getTyre(id(req), org(req)));
}
export async function createTyre(req: Request, res: Response) {
  return sendCreated(res, await tyreService.createTyre(org(req), req.body, actor(req)));
}
export async function updateTyre(req: Request, res: Response) {
  return sendSuccess(res, await tyreService.updateTyre(id(req), org(req), req.body, actor(req)));
}
export async function tyreEvent(req: Request, res: Response) {
  return sendSuccess(res, await tyreService.recordEvent(id(req), org(req), req.body, actor(req)));
}

// Inventory
export async function inventoryDashboard(req: Request, res: Response) {
  return sendSuccess(res, await inventoryService.inventoryDashboard(org(req)));
}
export async function listWarehouses(req: Request, res: Response) {
  const { items, meta } = await inventoryService.listWarehouses(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function createWarehouse(req: Request, res: Response) {
  return sendCreated(res, await inventoryService.createWarehouse(org(req), req.body, actor(req)));
}
export async function listVendors(req: Request, res: Response) {
  const { items, meta } = await inventoryService.listVendors(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function createVendor(req: Request, res: Response) {
  return sendCreated(res, await inventoryService.createVendor(org(req), req.body, actor(req)));
}
export async function updateVendor(req: Request, res: Response) {
  return sendSuccess(res, await inventoryService.updateVendor(id(req), org(req), req.body, actor(req)));
}
export async function listInventoryItems(req: Request, res: Response) {
  const { items, meta } = await inventoryService.listItems(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function createInventoryItem(req: Request, res: Response) {
  return sendCreated(res, await inventoryService.createItem(org(req), req.body, actor(req)));
}
export async function updateInventoryItem(req: Request, res: Response) {
  return sendSuccess(res, await inventoryService.updateItem(id(req), org(req), req.body, actor(req)));
}
export async function stockMove(req: Request, res: Response) {
  return sendCreated(res, await inventoryService.moveStock(org(req), req.body, actor(req)));
}
export async function consumeParts(req: Request, res: Response) {
  return sendCreated(
    res,
    await inventoryService.consumeParts(org(req), req.body.lines, req.body, actor(req)),
    "Parts consumed",
  );
}
export async function listStockMovements(req: Request, res: Response) {
  const { items, meta } = await inventoryService.listMovements(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function listPurchaseOrders(req: Request, res: Response) {
  const { items, meta } = await inventoryService.listPurchaseOrders(req, org(req));
  return sendPaginated(res, items, meta);
}
export async function createPurchaseOrder(req: Request, res: Response) {
  return sendCreated(res, await inventoryService.createPurchaseOrder(org(req), req.body, actor(req)));
}
export async function approvePurchaseOrder(req: Request, res: Response) {
  return sendSuccess(res, await inventoryService.approvePurchaseOrder(id(req), org(req), actor(req)));
}
export async function receiveGrn(req: Request, res: Response) {
  return sendSuccess(
    res,
    await inventoryService.receiveGrn(id(req), org(req), req.body.receipts, actor(req)),
    "GRN recorded",
  );
}

export async function uploadInventoryImage(req: Request, res: Response) {
  if (!req.file) throw new NotFoundError("No file uploaded");
  const uploaded = await uploadToCloudinary(req.file.path, {
    folder: `${org(req)}/inventory/${id(req)}`,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  });
  const { InventoryItem } = await import("../models/inventoryItem.model.js");
  const updated = await InventoryItem.findOneAndUpdate(
    { _id: id(req), organizationId: org(req), deletedAt: null },
    { $push: { images: { url: uploaded.url, publicId: uploaded.publicId } } },
    { new: true },
  );
  if (!updated) throw new NotFoundError("Inventory item not found");
  return sendSuccess(res, updated, "Image uploaded");
}
