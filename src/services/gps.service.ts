import type { Request } from "express";
import { Vehicle } from "../models/vehicle.model.js";
import { Trip } from "../models/trip.model.js";
import { LocationHistory } from "../models/locationHistory.model.js";
import { Geofence } from "../models/geofence.model.js";
import { NotFoundError } from "../utils/AppError.js";
import { parsePagination, buildPaginationMeta } from "../helpers/pagination.helper.js";
import {
  distanceKm,
  estimateEtaMinutes,
  reverseGeocode,
  forwardGeocode,
  suggestAddresses,
  currentAddressLookup,
} from "./location.service.js";
import * as vehicleService from "./vehicle.service.js";

type Actor = { id?: string; requestId?: string; ip?: string };

export async function getLiveLocations(organizationId: string) {
  const vehicles = await Vehicle.find({
    organizationId,
    deletedAt: null,
    currentLocation: { $exists: true },
  })
    .select("registrationNumber status currentLocation assignedDriverId gpsDeviceId vehicleType")
    .populate("assignedDriverId", "name mobile");
  return vehicles.map((v) => ({
    vehicleId: v._id,
    registrationNumber: v.registrationNumber,
    status: v.status,
    gpsDeviceId: v.gpsDeviceId,
    vehicleType: v.vehicleType,
    driver: v.assignedDriverId,
    location: v.currentLocation,
  }));
}

export async function ingestPing(
  organizationId: string,
  payload: {
    vehicleId: string;
    lat: number;
    lng: number;
    speed?: number;
    heading?: number;
    tripId?: string;
  },
  actor: Actor,
) {
  const vehicle = await vehicleService.updateLocation(
    payload.vehicleId,
    organizationId,
    payload,
    actor,
  );
  if (payload.tripId) {
    await LocationHistory.create({
      organizationId,
      entityType: "trip",
      entityId: payload.tripId,
      tripId: payload.tripId,
      lat: payload.lat,
      lng: payload.lng,
      speed: payload.speed,
      heading: payload.heading,
      recordedAt: new Date(),
    });
  }
  return vehicle;
}

export async function tripRoute(tripId: string, organizationId: string) {
  const trip = await Trip.findOne({ _id: tripId, organizationId, deletedAt: null });
  if (!trip) throw new NotFoundError("Trip not found");
  const orFilters: Record<string, unknown>[] = [{ tripId }];
  if (trip.vehicleId) {
    orFilters.push({
      entityType: "vehicle",
      entityId: trip.vehicleId,
      recordedAt: { $gte: trip.startedAt || trip.createdAt },
    });
  }
  const history = await LocationHistory.find({
    organizationId,
    $or: orFilters,
  } as never)
    .sort({ recordedAt: 1 })
    .limit(2000);

  let travelled = 0;
  for (let i = 1; i < history.length; i++) {
    travelled += distanceKm(
      { lat: history[i - 1].lat, lng: history[i - 1].lng },
      { lat: history[i].lat, lng: history[i].lng },
    );
  }

  const last = history[history.length - 1];
  let etaMinutes: number | null = null;
  if (last && trip.drop?.lat && trip.drop?.lng) {
    const remaining = distanceKm(
      { lat: last.lat, lng: last.lng },
      { lat: trip.drop.lat, lng: trip.drop.lng },
    );
    etaMinutes = estimateEtaMinutes(remaining, last.speed && last.speed > 5 ? last.speed : 40);
  }

  const geojson = {
    type: "FeatureCollection" as const,
    features: [
      ...(trip.pickup?.lat
        ? [
            {
              type: "Feature" as const,
              properties: { kind: "pickup", label: trip.pickup.label || "Pickup" },
              geometry: { type: "Point" as const, coordinates: [trip.pickup.lng, trip.pickup.lat] },
            },
          ]
        : []),
      ...(trip.drop?.lat
        ? [
            {
              type: "Feature" as const,
              properties: { kind: "drop", label: trip.drop.label || "Drop" },
              geometry: { type: "Point" as const, coordinates: [trip.drop.lng, trip.drop.lat] },
            },
          ]
        : []),
      {
        type: "Feature" as const,
        properties: { kind: "route" },
        geometry: {
          type: "LineString" as const,
          coordinates: history.map((h) => [h.lng, h.lat]),
        },
      },
    ],
  };

  return {
    trip,
    points: history,
    distanceTravelledKm: Number(travelled.toFixed(2)),
    etaMinutes,
    speed: last?.speed ?? null,
    idleTimePlaceholder: null,
    routeReplayPlaceholder: true,
    geojson,
  };
}

export async function listHistory(req: Request, organizationId: string) {
  const { page, limit, skip } = parsePagination(req);
  const filter: Record<string, unknown> = { organizationId };
  if (req.query.entityType) filter.entityType = req.query.entityType;
  if (req.query.entityId) filter.entityId = req.query.entityId;
  if (req.query.tripId) filter.tripId = req.query.tripId;
  const [items, total] = await Promise.all([
    LocationHistory.find(filter).sort({ recordedAt: -1 }).skip(skip).limit(limit),
    LocationHistory.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function listGeofences(organizationId: string) {
  return Geofence.find({ organizationId, deletedAt: null, active: true });
}

export async function createGeofence(
  organizationId: string,
  data: Record<string, unknown>,
) {
  return Geofence.create({ ...data, organizationId });
}

export const geocode = {
  forward: forwardGeocode,
  reverse: reverseGeocode,
  suggest: suggestAddresses,
  current: currentAddressLookup,
};
