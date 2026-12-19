import Image from "next/image";
import { band, type Gift } from "@/src/domain/gift";
import { interests } from "./samples";

const paths = {
  gift: "M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 6-3 12 8C18-3 23 8 12 8",
  heart: "M12 21 3.6 12.4C-2.1 5.6 6.4-.3 12 6.3 17.6-.3 26.1 5.6 20.4 12.4Z",
  pin: "M12 22S4 15 4 10a8 8 0 1 1 16 0c0 5-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  plus: "M4 12h16M12 4v16",
  close: "M5 5l14 14M19 5 5 19",
  box: "M3 6h18v14H3zM3 7l9 7 9-7",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0",
  tree: "M12 2 5 11h3l-5 7h18l-5-7h3ZM12 18v4",
  screen: "M3 4h18v13H3zM8 21h8m-4 0v-4",
};
export function Icon({
  name,
  size = 20,
  filled = false,
}: {
  name: keyof typeof paths;
  size?: number;
  filled?: boolean;
}) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Photo({ gift }: { gift: Gift }) {
  return (
    <Image
      width={435}
      height={435}
      loading="eager"
      unoptimized
      src={
        gift.photo.startsWith("data:")
          ? gift.photo
          : "/gifts/" + gift.photo + ".webp"
      }
      alt={gift.name}
    />
  );
}
export function Price({ gift }: { gift: Gift }) {
  return (
    <strong>
      {gift.hidden
        ? band(gift.price)
        : gift.price.toLocaleString("ko-KR") + "원"}
    </strong>
  );
}
export function Summary({ gift }: { gift: Gift }) {
  return (
    <div className="summary">
      <Photo gift={gift} />
      <div>
        <small>{gift.method} 교환</small>
        <h3>{gift.name}</h3>
        <Price gift={gift} />
      </div>
    </div>
  );
}
export function Tags({
  tags,
  set,
}: {
  tags: string[];
  set: (tags: string[]) => void;
}) {
  return (
    <div className="chips">
      {interests.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={tags.includes(t)}
          onClick={() =>
            set(tags.includes(t) ? tags.filter((v) => v !== t) : [...tags, t])
          }
        >
          {t}
        </button>
      ))}
    </div>
  );
}
