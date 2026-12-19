"use client";
// 트리 명소를 핀으로 보여 주는 지도. Leaflet과 OpenStreetMap 타일을 써서 API 키가 필요 없다.
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapTree = { id: string; name: string; lat: number; lng: number };

const pin = (selected: boolean) =>
  L.divIcon({
    className: "",
    html: `<div class="tree-pin${selected ? " tree-pin-on" : ""}">🎄</div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 40],
  });

export function TreeMap({ trees, selectedId, onSelect, height = 260 }: {
  trees: readonly MapTree[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  height?: number;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const select = useRef(onSelect);
  const latest = useRef(trees);
  useEffect(() => {
    select.current = onSelect;
    latest.current = trees;
  });
  // 부모가 렌더할 때마다 새 배열을 넘겨도 지도를 다시 만들지 않도록 트리 구성으로 비교한다
  const treeKey = trees.map((t) => t.id).join(",");

  useEffect(() => {
    if (!mount.current) return;
    const interactive = Boolean(select.current);
    const map = L.map(mount.current, { zoomControl: false, dragging: interactive, scrollWheelZoom: false, doubleClickZoom: interactive, touchZoom: interactive });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const trees = latest.current;
    const created = markers.current;
    for (const tree of trees) {
      const marker = L.marker([tree.lat, tree.lng], { icon: pin(false), title: tree.name, keyboard: interactive }).addTo(map);
      marker.on("click", () => select.current?.(tree.id));
      created.set(tree.id, marker);
    }
    if (trees.length === 1) map.setView([trees[0].lat, trees[0].lng], 16);
    else map.fitBounds(L.latLngBounds(trees.map((t) => [t.lat, t.lng] as [number, number])), { padding: [36, 36] });
    return () => {
      created.clear();
      map.remove();
    };
  }, [treeKey]);

  useEffect(() => {
    markers.current.forEach((marker, id) => {
      marker.setIcon(pin(id === selectedId));
      marker.setZIndexOffset(id === selectedId ? 1000 : 0);
    });
  }, [selectedId, treeKey]);

  return <div ref={mount} style={{ height }} className="z-0 w-full overflow-hidden rounded-3xl" role="application" aria-label="트리 명소 지도" />;
}
