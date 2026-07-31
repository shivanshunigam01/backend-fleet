import Joi from "joi";

export const fuelStationSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().allow("", null),
  contactName: Joi.string().allow("", null),
  phone: Joi.string().allow("", null),
  email: Joi.string().email().allow("", null),
  gstNumber: Joi.string().allow("", null),
  preferred: Joi.boolean(),
  address: Joi.object().unknown(true),
  lat: Joi.number(),
  lng: Joi.number(),
  status: Joi.string().valid("active", "inactive"),
}).unknown(true);

export const fuelCardSchema = Joi.object({
  cardNumber: Joi.string().required(),
  provider: Joi.string().allow("", null),
  vehicleId: Joi.string().hex().length(24).allow(null),
  driverId: Joi.string().hex().length(24).allow(null),
  branchId: Joi.string().hex().length(24).allow(null),
  balance: Joi.number(),
  monthlyLimit: Joi.number(),
  expiryDate: Joi.date().iso().allow(null),
  status: Joi.string().valid("active", "blocked", "expired", "inactive"),
}).unknown(true);

export const fuelEntrySchema = Joi.object({
  vehicleId: Joi.string().hex().length(24).required(),
  driverId: Joi.string().hex().length(24).allow(null),
  tripId: Joi.string().hex().length(24).allow(null),
  branchId: Joi.string().hex().length(24).allow(null),
  fuelStationId: Joi.string().hex().length(24).allow(null),
  fuelCardId: Joi.string().hex().length(24).allow(null),
  litres: Joi.number().positive().required(),
  rate: Joi.number().min(0).required(),
  amount: Joi.number().min(0),
  previousOdometerKm: Joi.number().min(0),
  currentOdometerKm: Joi.number().min(0).required(),
  lat: Joi.number(),
  lng: Joi.number(),
  address: Joi.string().allow("", null),
  invoiceUrl: Joi.string().allow("", null),
  filledAt: Joi.date().iso().allow(null),
}).unknown(true);

export const tyreCreateSchema = Joi.object({
  tyreNumber: Joi.string().required(),
  brand: Joi.string().allow("", null),
  size: Joi.string().allow("", null),
  pattern: Joi.string().allow("", null),
  purchaseDate: Joi.date().iso().allow(null),
  cost: Joi.number().min(0),
  currentVehicleId: Joi.string().hex().length(24).allow(null),
  currentPosition: Joi.string(),
  branchId: Joi.string().hex().length(24).allow(null),
  kmRun: Joi.number().min(0),
  retreadCount: Joi.number().min(0),
  expectedLifeKm: Joi.number().min(0),
  status: Joi.string().valid("in_stock", "fitted", "retreading", "repair", "scrapped"),
}).unknown(true);

export const tyreEventSchema = Joi.object({
  type: Joi.string()
    .valid("mount", "rotation", "replacement", "retread", "repair", "scrap", "inspect")
    .required(),
  fromPosition: Joi.string().allow("", null),
  toPosition: Joi.string().allow("", null),
  vehicleId: Joi.string().hex().length(24).allow(null),
  odometerKm: Joi.number().min(0),
  cost: Joi.number().min(0),
  notes: Joi.string().allow("", null),
}).unknown(true);

export const warehouseSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().required(),
  branchId: Joi.string().hex().length(24).allow(null),
  address: Joi.object().unknown(true),
  status: Joi.string().valid("active", "inactive"),
}).unknown(true);

export const vendorSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().allow("", null),
  contactName: Joi.string().allow("", null),
  phone: Joi.string().allow("", null),
  email: Joi.string().email().allow("", null),
  gstNumber: Joi.string().allow("", null),
  panNumber: Joi.string().allow("", null),
  categories: Joi.array().items(Joi.string()),
  address: Joi.object().unknown(true),
  paymentTerms: Joi.string().allow("", null),
  status: Joi.string().valid("active", "inactive"),
}).unknown(true);

export const inventoryItemSchema = Joi.object({
  partNumber: Joi.string().required(),
  oemNumber: Joi.string().allow("", null),
  name: Joi.string().required(),
  category: Joi.string().allow("", null),
  brand: Joi.string().allow("", null),
  warehouseId: Joi.string().hex().length(24).allow(null),
  bin: Joi.string().allow("", null),
  rack: Joi.string().allow("", null),
  barcode: Joi.string().allow("", null),
  cost: Joi.number().min(0),
  sellingPrice: Joi.number().min(0),
  gstPercent: Joi.number().min(0),
  quantityOnHand: Joi.number().min(0),
  minStock: Joi.number().min(0),
  maxStock: Joi.number().min(0),
  unit: Joi.string().allow("", null),
  vendorId: Joi.string().hex().length(24).allow(null),
}).unknown(true);

export const stockMoveSchema = Joi.object({
  itemId: Joi.string().hex().length(24).required(),
  type: Joi.string()
    .valid("receive", "issue", "transfer", "adjustment", "consumption", "return", "grn")
    .required(),
  quantity: Joi.number().required(),
  warehouseId: Joi.string().hex().length(24).allow(null),
  fromWarehouseId: Joi.string().hex().length(24).allow(null),
  toWarehouseId: Joi.string().hex().length(24).allow(null),
  vehicleId: Joi.string().hex().length(24).allow(null),
  jobCardId: Joi.string().hex().length(24).allow(null),
  notes: Joi.string().allow("", null),
  unitCost: Joi.number().min(0),
}).unknown(true);

export const consumePartsSchema = Joi.object({
  lines: Joi.array()
    .items(
      Joi.object({
        itemId: Joi.string().hex().length(24).required(),
        quantity: Joi.number().positive().required(),
      }),
    )
    .min(1)
    .required(),
  vehicleId: Joi.string().hex().length(24).allow(null),
  jobCardId: Joi.string().hex().length(24).allow(null),
  notes: Joi.string().allow("", null),
});

export const purchaseOrderSchema = Joi.object({
  vendorId: Joi.string().hex().length(24).required(),
  warehouseId: Joi.string().hex().length(24).allow(null),
  branchId: Joi.string().hex().length(24).allow(null),
  lines: Joi.array()
    .items(
      Joi.object({
        itemId: Joi.string().hex().length(24).allow(null),
        partNumber: Joi.string().allow("", null),
        description: Joi.string().allow("", null),
        quantity: Joi.number().positive().required(),
        unitCost: Joi.number().min(0).required(),
      }),
    )
    .min(1)
    .required(),
  taxAmount: Joi.number().min(0),
  notes: Joi.string().allow("", null),
  status: Joi.string(),
}).unknown(true);

export const grnSchema = Joi.object({
  receipts: Joi.array()
    .items(
      Joi.object({
        lineId: Joi.string().required(),
        quantity: Joi.number().positive().required(),
        itemId: Joi.string().hex().length(24).allow(null),
      }),
    )
    .min(1)
    .required(),
});
