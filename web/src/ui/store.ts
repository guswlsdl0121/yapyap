"use client";
// 로그인과 서버 없이 이 브라우저에만 저장하는 데모 상태. 기기를 바꾸면 사라진다.
import { useSyncExternalStore } from "react";
import type { Gift } from "@/src/domain/swap/gift";

export type AppState = { deviceId: string; gift: Gift | null; confirmed: string[] };

const KEY = "santa-swap:v2";
const listeners = new Set<() => void>();
let cache: AppState | null = null;

function read(): AppState {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as AppState | null;
    if (saved?.deviceId) return saved;
  } catch {}
  const fresh: AppState = { deviceId: crypto.randomUUID(), gift: null, confirmed: [] };
  localStorage.setItem(KEY, JSON.stringify(fresh));
  return fresh;
}

const getSnapshot = () => (cache ??= read());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function update(change: (state: AppState) => AppState) {
  cache = change(getSnapshot());
  localStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

/** 서버 렌더와 첫 하이드레이션에서는 null */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

const subscribeHash = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

export function useHash(): string {
  return useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
}
