export type Point = { lat: number; lng: number };
export function valid(p: Point) {
  return Number.isFinite(p?.lat) && Math.abs(p.lat) <= 90 &&
    Number.isFinite(p.lng) && Math.abs(p.lng) <= 180;
}

// Only publish grid coordinates. Never include profile or device identifiers.
export function approximate(p: Point) {
  if (!valid(p)) throw new RangeError("Invalid coordinates");
  return { lat: Math.round(p.lat * 1000) / 1000, lng: Math.round(p.lng * 1000) / 1000 };
}

export function watchLocation(update: (point: Point) => void, error: (message: string) => void) {
  const geo = navigator.geolocation;
  if (!geo) {
    error("HTTPS와 위치 서비스를 확인해 주세요.");
    return () => {};
  }
  let active = true;
  const id = geo.watchPosition(({ coords }) => {
    if (!active) return;
    const point = { lat: coords.latitude, lng: coords.longitude };
    if (valid(point)) update(approximate(point));
  }, e => {
    if (active) error(e.code === 1 ? "위치 권한을 허용해 주세요." : "현재 위치를 확인하지 못했어요.");
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
  return () => { active = false; geo.clearWatch(id); };
}
