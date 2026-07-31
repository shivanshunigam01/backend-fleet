/** Date / fiscal helpers */
export function startOfDay(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function isExpired(date?: Date | null): boolean {
  if (!date) return false;
  return new Date(date).getTime() < Date.now();
}

export function toIso(date?: Date | null): string | null {
  return date ? new Date(date).toISOString() : null;
}
