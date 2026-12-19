import fallback from "@/src/gps/spots.json";
import regional from "@/src/gps/regional.json";
import { z } from "zod";
import { connection } from "next/server";

const schema = z.array(z.object({
  name: z.string().min(1).max(80),
  address: z.string().nullish(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  source: z.url({ protocol: /^https$/ }),
}));

export async function GET() {
  await connection();
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const config = url?.startsWith("https://") && key?.startsWith("sb_publishable_")
    ? { url: new URL(url).origin, key } : null;
  let spots = fallback;
  let live = false;
  if (url && key) {
    try {
      const endpoint = new URL("/rest/v1/tree_spots?select=name,address,lat,lng,source&lat=not.is.null&lng=not.is.null&order=name", url);
      const res = await fetch(endpoint, { headers: { apikey: key }, redirect: "error",
        cache: "no-store", signal: AbortSignal.timeout(4500) });
      if (res.ok) {
        spots = schema.parse(await res.json());
        live = true;
      }
    } catch { /* Show the bundled venues with a visible fallback label. */ }
  }
  const names = new Set(spots.map(spot => spot.name));
  const combined = [...spots, ...regional.filter(spot => !names.has(spot.name))];
  const browserKey = process.env.GOOGLE_MAPS_BROWSER_KEY;
  const mapId = process.env.GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";
  // Venues only change by migration. Let the CDN answer and refresh in the background; never cache the fallback.
  const cache = live ? "public, max-age=0, s-maxage=60, stale-while-revalidate=3600" : "no-store";
  return Response.json({ spots: combined, live, config, browserKey, mapId }, { headers: { "Cache-Control": cache } });
}
