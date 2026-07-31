import type { Request } from "express";
import mongoose from "mongoose";
import { Warehouse } from "../models/warehouse.model.js";
import { Vendor } from "../models/vendor.model.js";
import { InventoryItem } from "../models/inventoryItem.model.js";
import { StockMovement } from "../models/stockMovement.model.js";
import { PurchaseOrder } from "../models/purchaseOrder.model.js";
import { NotFoundError, ConflictError, ValidationAppError } from "../utils/AppError.js";
import { writeAudit } from "./audit.service.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";
import { sendEmail } from "../helpers/email.helper.js";
import * as whatsapp from "../whatsapp/aisensy.service.js";
import { env } from "../config/env.js";

type Actor = { id?: string; requestId?: string; ip?: string };

async function maybeLowStockAlert(item: {
  _id: { toString(): string };
  partNumber: string;
  name: string;
  quantityOnHand: number;
  minStock: number;
  lowStockAlertedAt?: Date | null;
}) {
  if (item.minStock <= 0 || item.quantityOnHand > item.minStock) return;
  const recently =
    item.lowStockAlertedAt && Date.now() - new Date(item.lowStockAlertedAt).getTime() < 24 * 3600 * 1000;
  if (recently) return;
  const subject = `Low stock — ${item.partNumber}`;
  const html = `<p>Part <strong>${item.partNumber}</strong> (${item.name}) is at ${item.quantityOnHand} (min ${item.minStock}).</p>`;
  if (env.adminEmail) {
    try {
      await sendEmail({ to: env.adminEmail, subject, html });
    } catch {
      /* ignore */
    }
  }
  await whatsapp.sendReminder("", subject);
  await InventoryItem.findByIdAndUpdate(item._id, { $set: { lowStockAlertedAt: new Date() } });
}

// ——— Warehouses ———
export async function listWarehouses(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [{ name: q }, { code: q }];
  }
  const [items, total] = await Promise.all([
    Warehouse.find(filter).populate("branchId", "name code").sort(sort).skip(skip).limit(limit),
    Warehouse.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createWarehouse(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  try {
    const wh = await Warehouse.create({ ...data, organizationId });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "inventory",
      entityType: "warehouse",
      entityId: wh._id.toString(),
      action: "create",
      after: wh.toObject(),
    });
    return wh;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Warehouse code exists");
    throw err;
  }
}

// ——— Vendors ———
export async function listVendors(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [{ name: q }, { code: q }, { gstNumber: q }];
  }
  const [items, total] = await Promise.all([
    Vendor.find(filter).sort(sort).skip(skip).limit(limit),
    Vendor.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createVendor(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  const vendor = await Vendor.create({ ...data, organizationId });
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "inventory",
    entityType: "vendor",
    entityId: vendor._id.toString(),
    action: "create",
    after: vendor.toObject(),
  });
  return vendor;
}

export async function updateVendor(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const vendor = await Vendor.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: data },
    { new: true },
  );
  if (!vendor) throw new NotFoundError("Vendor not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "inventory",
    entityType: "vendor",
    entityId: id,
    action: "update",
  });
  return vendor;
}

// ——— Items ———
export async function listItems(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.lowStock === "1") {
    filter.$expr = { $lte: ["$quantityOnHand", "$minStock"] };
  }
  if (req.query.q) {
    const q = new RegExp(String(req.query.q), "i");
    filter.$or = [{ partNumber: q }, { oemNumber: q }, { name: q }, { brand: q }, { barcode: q }];
  }
  const [items, total] = await Promise.all([
    InventoryItem.find(filter)
      .populate("warehouseId", "name code")
      .populate("vendorId", "name")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    InventoryItem.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createItem(organizationId: string, data: Record<string, unknown>, actor: Actor) {
  try {
    const item = await InventoryItem.create({ ...data, organizationId });
    await writeAudit({
      organizationId,
      actorId: actor.id,
      module: "inventory",
      entityType: "inventory_item",
      entityId: item._id.toString(),
      action: "create",
      after: item.toObject(),
    });
    return item;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Part number already exists");
    throw err;
  }
}

export async function updateItem(
  id: string,
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const item = await InventoryItem.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: data },
    { new: true },
  );
  if (!item) throw new NotFoundError("Inventory item not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "inventory",
    entityType: "inventory_item",
    entityId: id,
    action: "update",
  });
  return item;
}

export async function moveStock(
  organizationId: string,
  payload: {
    itemId: string;
    type: "receive" | "issue" | "transfer" | "adjustment" | "consumption" | "return" | "grn";
    quantity: number;
    warehouseId?: string;
    fromWarehouseId?: string;
    toWarehouseId?: string;
    vehicleId?: string;
    jobCardId?: string;
    referenceType?: string;
    referenceId?: string;
    notes?: string;
    unitCost?: number;
  },
  actor: Actor,
) {
  const qty = Number(payload.quantity);
  if (!qty || qty === 0) throw new ValidationAppError("Quantity required");

  const item = await InventoryItem.findOne({ _id: payload.itemId, organizationId, deletedAt: null });
  if (!item) throw new NotFoundError("Inventory item not found");

  let delta = 0;
  if (["receive", "grn", "return"].includes(payload.type)) delta = Math.abs(qty);
  else if (["issue", "consumption"].includes(payload.type)) delta = -Math.abs(qty);
  else if (payload.type === "adjustment") delta = qty;
  else if (payload.type === "transfer") delta = -Math.abs(qty);

  if (item.quantityOnHand + delta < 0) {
    throw new ValidationAppError("Insufficient stock", {
      onHand: item.quantityOnHand,
      requested: Math.abs(qty),
    });
  }

  item.quantityOnHand += delta;
  await item.save();
  await maybeLowStockAlert(item);

  const movement = await StockMovement.create({
    organizationId,
    itemId: item._id,
    warehouseId: payload.warehouseId || item.warehouseId,
    type: payload.type,
    quantity: Math.abs(qty) * (delta < 0 && payload.type !== "adjustment" ? -1 : delta < 0 ? -1 : 1),
    balanceAfter: item.quantityOnHand,
    referenceType: payload.referenceType,
    referenceId: payload.referenceId,
    vehicleId: payload.vehicleId,
    jobCardId: payload.jobCardId,
    fromWarehouseId: payload.fromWarehouseId,
    toWarehouseId: payload.toWarehouseId,
    notes: payload.notes,
    unitCost: payload.unitCost ?? item.cost,
    createdBy: actor.id,
  });

  // Transfer: credit destination as receive (same org item — simplify as note)
  if (payload.type === "transfer" && payload.toWarehouseId) {
    await StockMovement.create({
      organizationId,
      itemId: item._id,
      warehouseId: payload.toWarehouseId,
      type: "receive",
      quantity: Math.abs(qty),
      balanceAfter: item.quantityOnHand,
      notes: `Transfer receive from ${payload.fromWarehouseId || "source"}`,
      createdBy: actor.id,
    });
  }

  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "inventory",
    entityType: "stock_movement",
    entityId: movement._id.toString(),
    action: payload.type,
    after: movement.toObject(),
  });

  return { item, movement };
}

/** Workshop / trip consumption helper */
export async function consumeParts(
  organizationId: string,
  lines: { itemId: string; quantity: number }[],
  meta: { vehicleId?: string; jobCardId?: string; notes?: string },
  actor: Actor,
) {
  const results = [];
  for (const line of lines) {
    results.push(
      await moveStock(
        organizationId,
        {
          itemId: line.itemId,
          type: "consumption",
          quantity: line.quantity,
          vehicleId: meta.vehicleId,
          jobCardId: meta.jobCardId,
          notes: meta.notes || "Workshop consumption",
          referenceType: "job_card",
          referenceId: meta.jobCardId,
        },
        actor,
      ),
    );
  }
  return results;
}

export async function listMovements(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId };
  if (req.query.itemId) filter.itemId = req.query.itemId;
  if (req.query.type) filter.type = req.query.type;
  const [items, total] = await Promise.all([
    StockMovement.find(filter)
      .populate("itemId", "partNumber name")
      .populate("warehouseId", "name code")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    StockMovement.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

// ——— Purchase orders ———
async function nextPoNumber(organizationId: string) {
  const count = await PurchaseOrder.countDocuments({ organizationId });
  return `PO-${new Date().getFullYear()}-${String(count + 1).padStart(5, "0")}`;
}

export async function listPurchaseOrders(req: Request, organizationId: string) {
  const { page, limit, skip, sort } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) filter.poNumber = new RegExp(String(req.query.q), "i");
  const [items, total] = await Promise.all([
    PurchaseOrder.find(filter)
      .populate("vendorId", "name code")
      .populate("warehouseId", "name code")
      .sort(sort)
      .skip(skip)
      .limit(limit),
    PurchaseOrder.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function createPurchaseOrder(
  organizationId: string,
  data: Record<string, unknown>,
  actor: Actor,
) {
  const lines = (data.lines as Array<Record<string, unknown>>) || [];
  const computed = lines.map((l) => {
    const quantity = Number(l.quantity || 0);
    const unitCost = Number(l.unitCost || 0);
    return { ...l, quantity, unitCost, amount: quantity * unitCost };
  });
  const subtotal = computed.reduce((s, l) => s + Number(l.amount || 0), 0);
  const taxAmount = Number(data.taxAmount || subtotal * 0.18);
  const po = await PurchaseOrder.create({
    organizationId,
    vendorId: data.vendorId,
    warehouseId: data.warehouseId,
    branchId: data.branchId,
    notes: data.notes,
    poNumber: (data.poNumber as string) || (await nextPoNumber(organizationId)),
    lines: computed,
    subtotal,
    taxAmount,
    total: subtotal + taxAmount,
    status: (data.status as string) || "draft",
  } as never);
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "inventory",
    entityType: "purchase_order",
    entityId: String((po as { _id: unknown })._id),
    action: "create",
    after: (po as { toObject: () => unknown }).toObject(),
  });
  return po;
}

export async function approvePurchaseOrder(id: string, organizationId: string, actor: Actor) {
  const po = await PurchaseOrder.findOneAndUpdate(
    { _id: id, organizationId, deletedAt: null },
    { $set: { status: "approved", approvedBy: actor.id, approvedAt: new Date() } },
    { new: true },
  );
  if (!po) throw new NotFoundError("Purchase order not found");
  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "inventory",
    entityType: "purchase_order",
    entityId: id,
    action: "approve",
  });
  return po;
}

export async function receiveGrn(
  id: string,
  organizationId: string,
  receipts: { lineId: string; quantity: number; itemId?: string }[],
  actor: Actor,
) {
  const po = await PurchaseOrder.findOne({ _id: id, organizationId, deletedAt: null });
  if (!po) throw new NotFoundError("Purchase order not found");
  if (!["approved", "partially_received"].includes(po.status)) {
    throw new ValidationAppError("PO must be approved before GRN");
  }

  for (const r of receipts) {
    const line = po.lines.id(r.lineId as never);
    if (!line) continue;
    const qty = Number(r.quantity);
    line.receivedQty = Number(line.receivedQty || 0) + qty;
    const itemId = String(r.itemId || line.itemId || "");
    if (itemId) {
      await moveStock(
        organizationId,
        {
          itemId,
          type: "grn",
          quantity: qty,
          warehouseId: po.warehouseId?.toString(),
          referenceType: "purchase_order",
          referenceId: id,
          unitCost: line.unitCost,
          notes: `GRN for ${po.poNumber}`,
        },
        actor,
      );
    }
  }

  const allReceived = po.lines.every((l) => Number(l.receivedQty || 0) >= Number(l.quantity || 0));
  const anyReceived = po.lines.some((l) => Number(l.receivedQty || 0) > 0);
  po.status = allReceived ? "received" : anyReceived ? "partially_received" : po.status;
  await po.save();

  await writeAudit({
    organizationId,
    actorId: actor.id,
    module: "inventory",
    entityType: "grn",
    entityId: id,
    action: "receive",
    after: { receipts },
  });
  return po;
}

export async function inventoryDashboard(organizationId: string) {
  const orgOid = new mongoose.Types.ObjectId(organizationId);
  const [items, lowStock, valuation, openPos] = await Promise.all([
    InventoryItem.countDocuments({ organizationId, deletedAt: null }),
    InventoryItem.countDocuments({
      organizationId,
      deletedAt: null,
      $expr: { $lte: ["$quantityOnHand", "$minStock"] },
    }),
    InventoryItem.aggregate([
      { $match: { organizationId: orgOid, deletedAt: null } },
      {
        $group: {
          _id: null,
          value: { $sum: { $multiply: ["$quantityOnHand", "$cost"] } },
          qty: { $sum: "$quantityOnHand" },
        },
      },
    ]),
    PurchaseOrder.countDocuments({
      organizationId,
      deletedAt: null,
      status: { $in: ["draft", "pending_approval", "approved", "partially_received"] },
    }),
  ]);
  return {
    items,
    lowStock,
    stockValue: valuation[0]?.value || 0,
    totalQty: valuation[0]?.qty || 0,
    openPurchaseOrders: openPos,
  };
}
