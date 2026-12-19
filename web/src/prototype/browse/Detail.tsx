import type { Gift } from "@/src/domain/gift";
import { Photo, Price } from "../ui";

export function Detail({
  gift,
  tags,
  propose,
}: {
  gift: Gift;
  tags: string[];
  propose: () => void;
}) {
  const common = gift.tags.filter((t) => tags.includes(t));
  return (
    <>
      <h2>{gift.owner} 산타의 선물</h2>
      <Photo gift={gift} />
      <div className="spread">
        <h3>{gift.name}</h3>
        <Price gift={gift} />
      </div>
      <small>
        {gift.method} 교환 {gift.area && " · " + gift.area + " · 영수증 확인"} ·{" "}
        {gift.tags.join(" · ")}
      </small>
      <p>“{gift.story}”</p>
      {common.length > 0 && (
        <div className="note">{common.join(" · ")}에 함께 관심이 있어요.</div>
      )}
      <button className="primary" onClick={propose}>
        교환 제안하기
      </button>
    </>
  );
}
