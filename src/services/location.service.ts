import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/AppError.js";

const BASE = "https://api.geoapify.com";

export type GeoPoint = { lat: number; lng: number };

export type AddressResult = {
  formatted: string;
  line1?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  lat: number;
  lng: number;
  raw?: unknown;
};

function requireKey() {
  if (!env.geoapify.apiKey) {
    throw new AppError("GEOAPIFY_API_KEY is not configured", 503, "GEOAPIFY_NOT_CONFIGURED");
  }
  return env.geoapify.apiKey;
}

function hasKey() {
  return Boolean(env.geoapify.apiKey);
}

async function geoFetch<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const key = requireKey();
  const url = new URL(`${BASE}${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  url.searchParams.set("apiKey", key);

  const res = await fetch(url.toString());
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    logger.error("Geoapify request failed", { status: res.status, text });
    throw new AppError("Geoapify request failed", 502, "GEOAPIFY_ERROR");
  }
  return (await res.json()) as T;
}

type GeoapifyFeature = {
  properties?: {
    formatted?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    country?: string;
    postcode?: string;
    lat?: number;
    lon?: number;
  };
  geometry?: { coordinates?: [number, number] };
};

function mapFeature(f: GeoapifyFeature): AddressResult {
  const p = f.properties || {};
  const coords = f.geometry?.coordinates;
  const lng = p.lon ?? coords?.[0] ?? 0;
  const lat = p.lat ?? coords?.[1] ?? 0;
  return {
    formatted: p.formatted || [p.address_line1, p.city, p.state].filter(Boolean).join(", "),
    line1: p.address_line1,
    city: p.city,
    state: p.state,
    country: p.country,
    pincode: p.postcode,
    lat,
    lng,
    raw: f,
  };
}

/** Forward geocoding — text address → coordinates */
export async function forwardGeocode(text: string, limit = 5): Promise<AddressResult[]> {
  if (!hasKey() || !text.trim()) return [];
  const data = await geoFetch<{ features?: GeoapifyFeature[] }>("/v1/geocode/search", {
    text,
    limit,
    format: "geojson",
  });
  return (data.features || []).map(mapFeature);
}

/** Reverse geocoding — lat/lng → address */
export async function reverseGeocode(lat: number, lng: number): Promise<AddressResult | null> {
  if (!hasKey()) return null;
  const data = await geoFetch<{ features?: GeoapifyFeature[] }>("/v1/geocode/reverse", {
    lat,
    lon: lng,
    format: "geojson",
  });
  const first = data.features?.[0];
  return first ? mapFeature(first) : null;
}

/** Autocomplete / address suggestions */
export async function suggestAddresses(text: string, limit = 8): Promise<AddressResult[]> {
  if (!hasKey() || !text.trim()) return [];
  const data = await geoFetch<{ results?: Array<Record<string, unknown>> }>("/v1/geocode/autocomplete", {
    text,
    limit,
    format: "json",
  });
  return (data.results || []).map((r) => {
    const lat = Number(r.lat ?? 0);
    const lng = Number(r.lon ?? 0);
    return {
      formatted: String(r.formatted || ""),
      line1: r.address_line1 ? String(r.address_line1) : undefined,
      city: r.city ? String(r.city) : undefined,
      state: r.state ? String(r.state) : undefined,
      country: r.country ? String(r.country) : undefined,
      pincode: r.postcode ? String(r.postcode) : undefined,
      lat,
      lng,
      raw: r,
    };
  });
}

/** Current address lookup from coordinates (alias of reverse) */
export async function currentAddressLookup(lat: number, lng: number) {
  return reverseGeocode(lat, lng);
}

/** Haversine distance in km */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Rough ETA in minutes assuming average speed km/h */
export function estimateEtaMinutes(distanceKmValue: number, avgSpeedKmh = 40): number {
  if (avgSpeedKmh <= 0) return 0;
  return Math.round((distanceKmValue / avgSpeedKmh) * 60);
}

export const LocationService = {
  forwardGeocode,
  reverseGeocode,
  suggestAddresses,
  currentAddressLookup,
  distanceKm,
  estimateEtaMinutes,
};

export default LocationService;
