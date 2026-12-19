import { useState } from "react";
import { Summary, Tags } from "../ui";
import { areas } from "../samples";
import { bands, type Gift } from "@/src/domain/gift";

export function GiftForm({
  initial,
  save,
}: {
  initial: Gift;
  save: (g: Gift, draft: boolean) => void;
}) {
  const [gift, set] = useState(initial);
  const [ready, prepare] = useState(false);
  const [preview, show] = useState(false);
  const direct = gift.method === "직접";
  if (preview)
    return (
      <>
        <h2>공개 카드 미리보기</h2>
        <Summary gift={gift} />
        <p>
          {gift.tags.join(" · ")} {direct && gift.area}
        </p>
        <p>{gift.story}</p>
        <div className="note">
          {direct ? "샘플 영수증 확인" : "시연용 수령 링크 연결"} · 나에게만
          보여요.
        </div>
        <button className="primary" onClick={() => save(gift, false)}>
          내 선물함에 등록
        </button>
        <button onClick={() => show(false)}>수정하기</button>
      </>
    );
  return (
    <>
      <h2>내 선물 담기</h2>
      <div className="chips">
        {(["디지털", "직접"] as const).map((m) => (
          <button
            key={m}
            aria-pressed={m === gift.method}
            onClick={() => {
              prepare(false);
              set({ ...gift, method: m });
            }}
          >
            {m} 교환
          </button>
        ))}
      </div>
      <label>
        상품명
        <input
          value={gift.name}
          onChange={(e) => set({ ...gift, name: e.target.value })}
        />
      </label>
      <label>
        대표 사진 · 미선택 시 예시 사진
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () =>
              set((g) => ({ ...g, photo: String(reader.result) }));
            reader.readAsDataURL(file);
          }}
        />
      </label>
      <label>
        구매 금액 (원)
        <input
          type="number"
          value={gift.price || ""}
          onChange={(e) => set({ ...gift, price: Number(e.target.value) })}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={!!gift.hidden}
          onChange={(e) => set({ ...gift, hidden: e.target.checked })}
        />{" "}
        가격대만 공개
      </label>
      {!direct && !gift.price && (
        <label>
          또는 가격대 선택
          <select
            defaultValue=""
            onChange={(e) =>
              set({ ...gift, price: +e.target.value, hidden: true })
            }
          >
            <option disabled value="">
              선택
            </option>
            {bands.map((b, i) => (
              <option key={b} value={i ? i * 10000 : 9900}>
                {b}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        한마디
        <textarea
          value={gift.story}
          onChange={(e) => set({ ...gift, story: e.target.value })}
        />
      </label>
      <Tags tags={gift.tags} set={(tags) => set({ ...gift, tags })} />
      {direct && (
        <label>
          만나기 좋은 동네
          <select
            value={gift.area}
            onChange={(e) => set({ ...gift, area: e.target.value })}
          >
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      )}
      <button className="secondary" onClick={() => prepare(!ready)}>
        {direct ? "샘플 영수증 확인" : "시연용 수령 링크 등록"}
        {ready ? " 완료 ✓" : ""}
      </button>
      <button
        className="primary"
        disabled={
          !gift.name.trim() ||
          !Number.isSafeInteger(gift.price) ||
          gift.price <= 0 ||
          !ready
        }
        onClick={() => show(true)}
      >
        공개 카드 미리보기
      </button>
      <button onClick={() => save(gift, true)}>임시 저장</button>
    </>
  );
}
