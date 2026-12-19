// 시연용 고정 데이터. 로직 없음. 산타는 가상 인물이고, 트리 명소의 운영 시간과 만날 지점은 확인하지 않은 예시다.
export const PRICE_BAND_LABELS = {
  under10k: "1만 원 미만",
  "10k": "1만 원대",
  "20k": "2만 원대",
  "30kPlus": "3만 원 이상",
} as const;

export const MEET_TIMES = ["17:00", "18:00", "19:00", "20:00", "21:00"] as const;

export const TREES = [
  { id: "plaza", name: "서울광장 트리", spot: "트리 정면 포토존 앞", lat: 37.5657, lng: 126.978, opens: "10:00", closes: "22:00" },
  { id: "stream", name: "청계광장 트리", spot: "소라 조형물 앞", lat: 37.5693, lng: 126.9779, opens: "10:00", closes: "22:00" },
  { id: "cathedral", name: "명동성당 트리", spot: "성당 계단 아래", lat: 37.5633, lng: 126.9873, opens: "10:00", closes: "20:00" },
  { id: "store", name: "백화점 본점 앞 트리", spot: "분수대 앞", lat: 37.5607, lng: 126.9812, opens: "11:00", closes: "21:00" },
] as const;

export const SEED_GIFTS = [
  { id: "seed-mug", owner: "별 산타", ownerId: "seed-star", name: "머그컵", price: 12300, emoji: "☕", createdAt: 6 },
  { id: "seed-book", owner: "눈송이 산타", ownerId: "seed-snow", name: "겨울 에세이", price: 14800, emoji: "📚", createdAt: 5 },
  { id: "seed-candle", owner: "루돌프 산타", ownerId: "seed-rudolph", name: "향초", price: 18000, emoji: "🕯️", createdAt: 4 },
  { id: "seed-socks", owner: "꼬마 요정 산타", ownerId: "seed-elf", name: "수면 양말", price: 8900, emoji: "🧦", createdAt: 3 },
  { id: "seed-game", owner: "견습 산타", ownerId: "seed-intern", name: "보드게임", price: 23000, emoji: "🎲", createdAt: 2 },
  { id: "seed-scarf", owner: "트리지기 산타", ownerId: "seed-tree", name: "목도리", price: 32000, emoji: "🧣", createdAt: 1 },
] as const;
