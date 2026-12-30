/**
 * Strict coordinate validation helpers for real map pins and Firestore writes.
 * Rejects empty strings, NaN, out-of-range coordinates, and the (0, 0) null-island sentinel.
 */
export function parseCoordinatePair(
  latValue: string | number | null | undefined,
  lngValue: string | number | null | undefined,
): { lat: number; lng: number } | null {
  if (latValue === '' || lngValue === '' || latValue === null || lngValue === null) {
    return null;
  }
  if (latValue === undefined || lngValue === undefined) {
    return null;
  }
  const lat = typeof latValue === 'number' ? latValue : Number(String(latValue).trim());
  const lng = typeof lngValue === 'number' ? lngValue : Number(String(lngValue).trim());

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (Math.abs(lat) < 0.000001 && Math.abs(lng) < 0.000001) return null;

  return { lat, lng };
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}
