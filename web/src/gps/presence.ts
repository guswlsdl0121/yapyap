import { RealtimeClient } from "@supabase/realtime-js";
import { approximate, valid, type Point } from "./location";

export type Config = { url: string; key: string };
export function connect(config: Config | null, render: (points: Point[]) => void,
  status: (value: string) => void) {
  const id = crypto.randomUUID();
  let current: Point | null = null;
  let closed = false;
  if (!config) {
    // Offline development only. No cross-device connectivity.
    const local = new BroadcastChannel("santa-map-local");
    const peers = new Map<string, Point>();
    const send = () => local.postMessage({ id, point: current });
    local.onmessage = ({ data }) => {
      if (data?.hello) { if (current) send(); return; }
      if (valid(data?.point)) peers.set(data.id, approximate(data.point));
      else peers.delete(data?.id);
      render([...peers.values()]);
    };
    local.postMessage({ hello: true });
    status("이 브라우저의 탭끼리만 연결됨");
    return {
      publish(point: Point | null) { current = point; send(); },
      close() { current = null; send(); local.close(); },
    };
  }
  const client = new RealtimeClient(config.url.replace(/^https:/, "wss:") + "/realtime/v1",
    { params: { apikey: config.key } });
  const channel = client.channel("santa-map-v1", { config: { presence: { key: id } } });
  let connected = false;
  async function sync() {
    if (!connected || closed) return;
    const result = current ? await channel.track(approximate(current)) : await channel.untrack();
    if (!closed && result !== "ok") status("위치 동기화 실패 · 다시 연결해 주세요");
  }
  channel.on("presence", { event: "sync" }, () => {
    if (closed) return;
    const points = Object.entries(channel.presenceState<Point>())
      .filter(([key]) => key !== id).flatMap(([, entries]) => entries)
      .filter(valid).map(approximate);
    render(points);
  }).subscribe(state => {
    if (closed) return;
    connected = state === "SUBSCRIBED";
    if (connected) {
      status("실시간 연결됨");
      if (current) void sync();
    } else {
      render([]);
      status("실시간 연결 끊김");
    }
  });
  return {
    publish(point: Point | null) {
      if (current?.lat === point?.lat && current?.lng === point?.lng) return;
      current = point;
      void sync();
    },
    close() {
      closed = true;
      void client.removeChannel(channel).finally(() => client.disconnect());
    },
  };
}
