"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { setOptions, importLibrary } from "@googlemaps/js-api-loader";
import { MarkerClusterer, SuperClusterAlgorithm } from "@googlemaps/markerclusterer";
import { valid, watchLocation, type Point } from "@/src/gps/location";
import { connect, type Config } from "@/src/gps/presence";
import type fallback from "@/src/gps/spots.json";

type Data = { browserKey?: string; mapId: string; spots: typeof fallback; live: boolean; config: Config | null };

const seongsuStation = { lat: 37.54444, lng: 127.05611 };

function fitTo(view: google.maps.Map, points: Point[]) {
  if (!points.length) return;
  const bounds = new google.maps.LatLngBounds();
  points.forEach(p => bounds.extend(p));
  if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
    view.setCenter(points[0]);
    view.setZoom(15);
  } else view.fitBounds(bounds, 36);
}

function pin(text: string, className: string) {
  const node = document.createElement("div");
  node.className = className;
  node.textContent = text;
  return node;
}

export default function TreeMap({ embedded = false }: { embedded?: boolean }) {
  const mount = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const session = useRef<ReturnType<typeof connect> | null>(null);
  const [data, setData] = useState<Data>();
  const [network, setNetwork] = useState("지도 연결 중");
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState("");
  const [me, setMe] = useState<Point | null>(null);
  const [others, setOthers] = useState<Point[]>([]);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(embedded ? 14 : 6);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState("");
  const privatePin = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const accuracyRing = useRef<google.maps.Circle | null>(null);

  const [mapError, setMapError] = useState("");

  const interacted = useRef(false);
  function markInteraction() { interacted.current = true; }

  // A one-time fix stays on this map. Only the separate sharing control publishes.
  const locate = useCallback((initial = false) => {
    const view = map.current;
    if (!view) return;
    if (!navigator.geolocation) {
      setNotice("위치 서비스를 지원하는 브라우저에서 HTTPS로 접속해 주세요.");
      return;
    }
    setLocating(true);
    setNotice("");
    if (privatePin.current) privatePin.current.map = null;
    accuracyRing.current?.setMap(null);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (view !== map.current) return;
      setLocating(false);
      const point = { lat: coords.latitude, lng: coords.longitude };
      if (!valid(point) || !Number.isFinite(coords.accuracy)) {
        setNotice("위치 정보가 정확하지 않아요. 다시 시도해 주세요.");
        return;
      }
      const ring = new google.maps.Circle({
        map: view, center: point, radius: coords.accuracy, clickable: false,
        strokeColor: "#1767ed", strokeOpacity: 0.35, strokeWeight: 1,
        fillColor: "#1767ed", fillOpacity: 0.1,
      });
      accuracyRing.current = ring;
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map: view, position: point, title: "조회한 내 위치", zIndex: 20000,
      });
      marker.append(pin("", "my-fix"));
      privatePin.current = marker;
      function focus() {
        const bounds = ring.getBounds();
        if (bounds && coords.accuracy > 300) view?.fitBounds(bounds, 44);
        else view?.moveCamera({ center: point, zoom: 17 });
      }
      marker.addListener("click", focus);
      if (!initial) focus();
      else if (!interacted.current) {
        const zoom = coords.accuracy > 1500 ? 12 : coords.accuracy > 400 ? 13 : 15;
        view.moveCamera({ center: point, zoom });
      }
      setNotice("내 위치 · 정확도 약 " + Math.ceil(coords.accuracy) + "m");
    }, e => {
      if (view !== map.current) return;
      setLocating(false);
      const fallback = initial ? !interacted.current : e.code === 1;
      if (fallback) view.moveCamera({ center: seongsuStation, zoom: 14 });
      setNotice((fallback ? "성수역 주변을 표시하고 있어요. " : "") + (e.code === 1 ? "기기의 위치 서비스를 켜고 브라우저 사이트 설정에서 위치를 허용해 주세요."
        : e.code === 3 ? "위치 확인 시간이 초과됐어요. 다시 시도해 주세요."
        : "위치를 찾지 못했어요. 기기의 위치 서비스와 네트워크를 확인해 주세요."));
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: initial ? 30000 : 0 });
  }, []);

  useEffect(() => {
    let disposed = false;
    let failed = false;
    let clusters: MarkerClusterer | undefined;
    let popup: google.maps.InfoWindow | undefined;
    let zoomListener: google.maps.MapsEventListener | undefined;
    const inExchange = embedded && window.parent !== window;
    function mapUnavailable(message: string) {
      if (disposed || failed) return;
      failed = true;
      setMapError(message);
      if (inExchange) window.parent.postMessage({ type: "santa:map-unavailable" }, window.location.origin);
    }
    function openTree({ name, lat, lng }: Data["spots"][number]) {
      if (!inExchange) {
        window.location.href = "/#spot/" + encodeURIComponent(name);
        return;
      }
      window.parent.postMessage({ type: "santa:open-tree", spot: { name, lat, lng } }, window.location.origin);
    }
    const auth = window as Window & { gm_authFailure?: () => void };
    auth.gm_authFailure = () => mapUnavailable("Google 지도 인증 실패 · 허용 도메인과 API 설정을 확인해 주세요.");
    async function load() {
      const res = await fetch("/api/live-map");
      if (!res.ok) throw new Error("지도 정보를 불러오지 못했어요.");
      const result: Data = await res.json();
      if (disposed) return;
      if (!result.browserKey) {
        mapUnavailable("Google 지도 키가 설정되지 않았어요.");
        return;
      }
      setOptions({ key: result.browserKey, v: "weekly", language: "ko", region: "KR" });
      const [{ Map: GoogleMap, InfoWindow }, { AdvancedMarkerElement }] = await Promise.all([
        importLibrary("maps"), importLibrary("marker"),
      ]);
      if (disposed || failed || !mount.current) return;
      const view = new GoogleMap(mount.current, {
        mapId: result.mapId,
        center: embedded ? seongsuStation : { lat: 36, lng: 127.7 },
        zoom: embedded ? 14 : 6,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
        gestureHandling: "greedy", zoomControl: false, cameraControl: false,
        minZoom: 1, maxZoom: 21,
      });
      map.current = view;
      zoomListener = view.addListener("zoom_changed", () => setZoom(view.getZoom() ?? 6));
      if (embedded) locate(true);
      else fitTo(view, result.spots);
      popup = new InfoWindow({ maxWidth: 260 });
      const venues = new Map<string, Data["spots"]>();
      for (const spot of result.spots) {
        const key = spot.lat + "," + spot.lng;
        const group = venues.get(key) ?? [];
        group.push(spot);
        venues.set(key, group);
      }
      const sizes = new WeakMap<object, number>();
      const markers = [...venues.values()].map(group => {
        const marker = new AdvancedMarkerElement({
          position: group[0], title: group.map(s => s.name).join(", "),
          anchorLeft: "-50%", anchorTop: "-50%",
        });
        // Exact coordinates are always represented by an unnumbered tree.
        // If multiple venues share coordinates, clicking opens the venue choices.
        marker.append(pin("", "map-tree-marker"));
        sizes.set(marker, group.length);
        marker.addListener("click", () => {
          if (group.length === 1) return openTree(group[0]);
          const list = document.createElement("div");
          for (const spot of group) {
            const link = document.createElement("a");
            link.href = spot.source;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            {
              const row = document.createElement("div");
              row.className = "venue-choice";
              const button = document.createElement("button");
              button.type = "button";
              button.textContent = spot.name;
              button.setAttribute("aria-label", spot.name + " 선물 보기");
              button.onclick = () => openTree(spot);
              link.textContent = "출처 ↗";
              link.setAttribute("aria-label", spot.name + " 출처 새 창에서 열기");
              row.append(button, link);
              list.append(row);
            }
          }
          popup?.setContent(list);
          popup?.open({ map: view, anchor: marker });
        });
        return marker;
      });
      clusters = new MarkerClusterer({ map: view, markers,
        algorithm: new SuperClusterAlgorithm({ radius: 150, maxZoom: 18 }),
        renderer: {
        render({ markers: members, position }) {
          const count = members.reduce((sum, marker) => sum + (sizes.get(marker) ?? 1), 0);
          const cluster = new AdvancedMarkerElement({
            position, title: `주변 트리 ${count}곳 확대`,
            anchorLeft: "-50%", anchorTop: "-50%",
          });
          cluster.append(pin(String(count), "map-tree-marker map-tree-cluster"));
          return cluster;
        },
      } });
      setData(result);
      setReady(true);
      session.current = connect(result.config, setOthers, setNetwork);
    }
    void load().catch(() => {
      mapUnavailable("지도를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.");
    });
    return () => {
      disposed = true;
      delete auth.gm_authFailure;
      popup?.close();
      zoomListener?.remove();
      clusters?.setMap(null);
      if (privatePin.current) privatePin.current.map = null;
      accuracyRing.current?.setMap(null);
      session.current?.close();
      map.current = null;
    };
  }, [locate, embedded]);

  useEffect(() => {
    if (!sharing) return;
    let first = true;
    function stop() { setSharing(false); }
    function hide() { if (document.hidden) stop(); }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    const clear = watchLocation(point => {
      setMe(point);
      session.current?.publish(point);
      if (first && map.current) fitTo(map.current, [point]);
      first = false;
    }, message => { setError(message); stop(); });
    return () => {
      clear();
      setMe(null);
      session.current?.publish(null);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, [sharing]);

  const people = me ? [me, ...others] : others;
  useEffect(() => {
    if (!ready || !map.current) return;
    const groups = new Map<string, { point: Point; count: number }>();
    for (const point of me ? [me, ...others] : others) {
      const key = point.lat + "," + point.lng;
      const group = groups.get(key);
      if (group) group.count++;
      else groups.set(key, { point, count: 1 });
    }
    const markers = [...groups.values()].map(({ point, count }) => {
      const title = (point === me ? "나" : "산타") + (count > 1 ? " 외 " + (count-1) + "명" : "");
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map: map.current, position: point, title, zIndex: 10000,
      });
      marker.append(pin(count > 1 ? String(count) : point === me ? "나" : "🎅",
        point === me ? "person self" : "person"));
      return marker;
    });
    return () => { markers.forEach(marker => { marker.map = null; }); };
  }, [me, others, ready]);

  function fit(points: Point[]) {
    if (map.current) fitTo(map.current, points);
  }
  function zoomBy(delta: number) {
    const view = map.current;
    if (!view) return;
    const current = view.getZoom() ?? zoom;
    view.setZoom(Math.max(1, Math.min(21, current + delta)));
  }

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 7500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return <main className={embedded ? "compact" : ""}>
    {mapError && <div className="failure" role="alert">{mapError}</div>}
    {!embedded && <header><a href="/#map">‹ 선물 지도</a><h1>전국 트리 지도</h1><b>산타크로스</b></header>}
    <div className="map-wrap">
      <section aria-label="전국 명소와 위치 공유 참여자" ref={mount}
        onPointerDownCapture={markInteraction} onWheelCapture={markInteraction}
        onKeyDownCapture={markInteraction}/>
      <div className="map-controls">
        <div className="map-zoom-group">
          <button type="button" aria-label="지도 확대" title="지도 확대" disabled={!ready || zoom>=21} onClick={() => zoomBy(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 12h12M12 6v12"/></svg>
          </button>
          <button type="button" aria-label="지도 축소" title="지도 축소" disabled={!ready || zoom<=1} onClick={() => zoomBy(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6.5 12h11"/></svg>
          </button>
        </div>
        <button className="locate" type="button" title="내 위치 보기" aria-label="내 위치 보기"
          aria-busy={locating} disabled={!ready || locating} onClick={() => locate()}>
          <svg viewBox="0 0 24 24" aria-hidden="true" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>
            <path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>
          </svg>
        </button>
      </div>
      {(locating || notice) && <div className="fix-status" role="status">{locating ? "내 위치 확인 중…" : notice}</div>}
    </div>
    {!embedded && <footer>
      <div className="counts">
        <button disabled={!data?.spots.length} onClick={() => fit(data?.spots ?? [])}>🎄 명소 {data?.spots.length ?? 0}곳</button>
        <button disabled={!people.length} onClick={() => fit(people)}>🎅 공유 중 {people.length}명</button>
      </div>
      <small role="status">{error || network} · {data?.live ? "DB 및 기본 명소" : "기본 명소"} · 행사장 주변 기준</small>
      <p>공유하면 누구나 이 지도에서 내 대략적인 위치(약 100m 단위)를 볼 수 있어요. 화면을 떠나면 공유가 끝나요.</p>
      <button className="share" disabled={!ready} onClick={() => {setError(""); setSharing(!sharing);}}>
        {sharing ? (me ? "위치 공유 종료" : "위치 확인 중 · 취소") : "내 위치 공개에 동의하고 공유하기"}
      </button>
    </footer>}
  </main>;
}
