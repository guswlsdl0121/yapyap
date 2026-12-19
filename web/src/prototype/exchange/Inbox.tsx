import { Summary } from "../ui";
import type { Offer } from "./Exchange";

export function Inbox({
  offers,
  view,
  close,
}: {
  offers: Offer[];
  view: (i: number) => void;
  close: () => void;
}) {
  return (
    <>
      <h2>교환함</h2>
      {!offers.length && (
        <>
          <p>아직 주고받은 제안이 없어요.</p>
          <button className="primary" onClick={close}>
            선물 둘러보기
          </button>
        </>
      )}
      {offers.map((o, i) => (
        <button key={i} onClick={() => view(i)}>
          <Summary gift={o.gift} />
          <span className="shrink-0">{o.status}</span>
        </button>
      ))}
    </>
  );
}
