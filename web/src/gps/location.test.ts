import { expect, it, vi } from "vitest";
import { approximate, valid, watchLocation } from "./location";
import spots from "./spots.json";

it("sends only rounded coordinates", () => {
  const p = { lat: 37.54321, lng: 127.12388, name: "private" };
  expect(approximate(p)).toEqual({ lat: 37.543, lng: 127.124 });
  expect(valid({ lat: -90, lng: 180 })).toBe(true);
  expect(() => approximate({ lat: NaN, lng: 0 })).toThrow();
  expect(valid({ lat: 91, lng: 0 })).toBe(false);
});

it("releases watch zero and ignores callbacks after stopping", () => {
  const clearWatch = vi.fn(), update = vi.fn(), error = vi.fn();
  const watchPosition = vi.fn(() => 0);
  vi.stubGlobal("navigator", { geolocation: { watchPosition, clearWatch } });
  try {
    const stop = watchLocation(update, error);
    const [receive, fail] = vi.mocked(watchPosition as unknown as Geolocation["watchPosition"]).mock.calls[0];
    const fix = { coords: { latitude: 37, longitude: 127 } } as GeolocationPosition;
    receive(fix);
    fail?.({ code: 1 } as GeolocationPositionError);
    stop();
    receive(fix);
    expect(update).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledOnce();
    expect(clearWatch).toHaveBeenCalledWith(0);
  } finally { vi.unstubAllGlobals(); }
});

it("ships distinct Korean venues with source links", () => {
  expect(new Set(spots.map(s => s.name)).size).toBe(spots.length);
  expect(spots.every(s => valid(s) && s.source.startsWith("https://"))).toBe(true);
});
