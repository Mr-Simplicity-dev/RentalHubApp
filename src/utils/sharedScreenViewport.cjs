const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const fitSharedScreen = (viewport, source) => {
  const width = Math.max(0, viewport?.width || 0);
  const height = Math.max(0, viewport?.height || 0);
  if (!source?.width || !source?.height) return { width, height };
  const ratio = Math.min(width / source.width, height / source.height);
  return { width: source.width * ratio, height: source.height * ratio };
};
const boundSharedScreen = (view, fitted, viewport) => {
  const zoom = clamp(Number.isFinite(view.zoom) ? view.zoom : 1, MIN_ZOOM, MAX_ZOOM);
  const maxX = Math.max(0, (fitted.width * zoom - viewport.width) / 2);
  const maxY = Math.max(0, (fitted.height * zoom - viewport.height) / 2);
  return { zoom, x: clamp(view.x || 0, -maxX, maxX), y: clamp(view.y || 0, -maxY, maxY) };
};
const touchGeometry = (touches = []) => {
  const points = Array.from(touches).slice(0, 2);
  if (!points.length) return null;
  const [a, b] = points;
  const x = a.locationX, y = a.locationY;
  if (!b) return { x, y, distance: 0, count: 1 };
  return { x: (x + b.locationX) / 2, y: (y + b.locationY) / 2,
    distance: Math.hypot(b.locationX - x, b.locationY - y), count: 2 };
};
const updateSharedScreenGesture = (start, current, fitted, viewport) => {
  const base = start.view;
  if (!current || start.touch.count !== current.count) return base;
  const ratio = current.count === 2 && start.touch.distance > 0 ? current.distance / start.touch.distance : 1;
  const zoom = clamp(base.zoom * ratio, MIN_ZOOM, MAX_ZOOM);
  const scale = zoom / base.zoom;
  const cx = viewport.width / 2, cy = viewport.height / 2;
  return boundSharedScreen({
    zoom,
    x: current.x - cx - (start.touch.x - cx - base.x) * scale,
    y: current.y - cy - (start.touch.y - cy - base.y) * scale,
  }, fitted, viewport);
};
module.exports = { fitSharedScreen, boundSharedScreen, touchGeometry, updateSharedScreenGesture, MIN_ZOOM, MAX_ZOOM };
