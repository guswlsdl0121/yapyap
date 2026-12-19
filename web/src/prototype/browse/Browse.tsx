import { useState } from "react";
import { bands, browse, type Gift } from "@/src/domain/gift";
import { Icon, Photo, Price } from "../ui";
import { areas } from "../samples";

function Filter({
  label,
  value,
  options,
  set,
}: {
  label: string;
  value: string;
  options: string[];
  set: (s: string) => void;
}) {
  return (
    <label className="filter">
      {value || label}
      <Icon name="down" size={16} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{label} 전체</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

export function Browse({
  items,
  tags,
  open,
  liked,
  toggle,
}: {
  items: Gift[];
  tags: string[];
  open: (gift: Gift) => void;
  liked: string[];
  toggle: (gift: Gift) => void;
}) {
  const [method, choose] = useState("");
  const [area, setArea] = useState("");
  const [price, setPrice] = useState("");
  const [latest, sort] = useState(false);
  const visible = browse(items, { tags, latest, area, method, band: price });
  return (
    <section>
      <div className="spread">
        <h2>선물 둘러보기</h2>
        <label className="filter sort">
          {latest || !tags.length ? "최신순" : "추천순"}
          <Icon name="down" size={16} />
          <select
            aria-label="정렬"
            value={latest ? "new" : "best"}
            onChange={(e) => sort(e.target.value === "new")}
          >
            <option value="best">추천순</option>
            <option value="new">최신순</option>
          </select>
        </label>
      </div>
      <div className="filters">
        <div className="chips">
          {["", "디지털", "직접"].map((m) => (
            <button
              key={m}
              aria-pressed={m === method}
              onClick={() => {
                choose(m);
                setArea("");
              }}
            >
              {m ? m + " 교환" : "전체"}
            </button>
          ))}
        </div>
        <Filter label="가격대" value={price} options={bands} set={setPrice} />
        {method === "직접" && (
          <Filter label="동네" value={area} options={areas} set={setArea} />
        )}
      </div>
      <div className="catalog">
        {visible.map((g) => {
          const favorite = liked.includes(g.photo);
          const common = g.tags.filter((t) => tags.includes(t));
          return (
            <article key={g.photo}>
              <button className="product" onClick={() => open(g)}>
                <div className="cover">
                  <Photo gift={g} />
                  <span className="badge">
                    <Icon
                      size={14}
                      name={g.method === "직접" ? "tree" : "screen"}
                    />
                    {g.method} 교환
                  </span>
                </div>
                <h3>{g.name}</h3>
                <Price gift={g} />
                <p>
                  {common.length
                    ? common.join(" · ") + " 취향 일치"
                    : g.tags.join(" · ")}
                  {g.area && " · " + g.area}
                </p>
              </button>
              <button
                className="heart"
                aria-label={g.name + " 찜"}
                aria-pressed={favorite}
                onClick={() => toggle(g)}
              >
                <Icon name="heart" filled={favorite} />
              </button>
            </article>
          );
        })}
      </div>
      {!visible.length && (
        <div className="empty">
          조건에 맞는 선물이 없어요.{" "}
          <button
            onClick={() => {
              choose("");
              setArea("");
              setPrice("");
            }}
          >
            필터 초기화
          </button>
        </div>
      )}
    </section>
  );
}
