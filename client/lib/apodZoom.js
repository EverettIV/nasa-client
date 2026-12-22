export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 0.5;

export function clampZoom(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return ZOOM_MIN;
  const rounded = Math.round(amount * 100) / 100;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, rounded));
}

export function stepZoom(current, direction) {
  const delta = direction < 0 ? -ZOOM_STEP : ZOOM_STEP;
  return clampZoom(Number(current) + delta);
}

export function pinchZoom(startZoom, startDistance, nextDistance) {
  if (!Number.isFinite(startDistance) || startDistance <= 0) return clampZoom(startZoom);
  if (!Number.isFinite(nextDistance) || nextDistance <= 0) return clampZoom(startZoom);
  return clampZoom(startZoom * (nextDistance / startDistance));
}

export function pointerDistance(a, b) {
  if (!a || !b) return 0;
  const dx = Number(a.x) - Number(b.x);
  const dy = Number(a.y) - Number(b.y);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  return Math.hypot(dx, dy);
}
