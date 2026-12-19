import { useState } from "react";
import { difference, type Gift } from "@/src/domain/gift";
import { Summary } from "../ui";

const trees = [
  "별빛광장 트리 · 별빛로 12 · 왼쪽 빨간 우체통 앞",
  "눈꽃공원 트리 · 눈꽃길 7 · 정문 벤치 앞",
];
type Status =
  | "작성"
  | "보낸 제안"
  | "받은 제안"
  | "교환 확정"
  | "상대 확인 대기"
  | "교환 완료"
  | "신고 확인 중"
  | "취소 동의 대기"
  | "취소됨"
  | "거절됨"
  | "철회됨";
export type Offer = {
  gift: Gift;
  mine: Gift;
  status: Status;
  tree: string;
  time: string;
  message: string;
  delivered?: boolean;
  reason?: string;
};
export function draft(gift: Gift, mine: Gift): Offer {
  return {
    gift,
    mine,
    status: "작성",
    tree: trees[0],
    time: "18:20",
    message: mine.story,
  };
}

export function Exchange({
  offer,
  options,
  save,
  back,
}: {
  offer: Offer;
  options: Gift[];
  save: (next: Offer) => void;
  back: () => void;
}) {
  const { gift, mine, status, tree, time, message } = offer;
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  const [address, setAddress] = useState(false);
  const [report, setReport] = useState(false);
  const [reason, setReason] = useState("상품 불일치");
  const direct = gift.method === "직접";
  const editing = status === "작성";
  const received = status === "받은 제안";
  const sent = status === "보낸 제안";
  const confirmed = status === "교환 확정";
  const waiting = status === "상대 확인 대기";
  const gap = difference(gift, mine);
  function change(status: Status) {
    save({ ...offer, status });
  }
  return (
    <>
      <h2>{editing ? "교환 제안하기" : status}</h2>
      {received && (
        <div className="note">
          {gift.owner}님의 화면입니다. 수락하면 제안자의 화면으로 돌아가요.
        </div>
      )}
      <p>
        {received ? mine.owner : gift.owner} 산타와 {gift.method} 교환
      </p>
      {editing && (
        <label>
          내가 줄 선물
          <select
            value={options.indexOf(mine)}
            onChange={(e) => {
              const next = options[+e.target.value];
              save({ ...offer, mine: next, message: next.story });
            }}
          >
            {options.map((g, i) => (
              <option value={i} key={i}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pair">
        <div>
          줄 선물
          <Summary gift={received ? gift : mine} />
        </div>
        <div>
          받을 선물
          <Summary gift={received ? mine : gift} />
        </div>
      </div>
      {gap !== null && (
        <p>가격 차이 {gap.toLocaleString("ko-KR")}원 · 차액 정산은 없어요.</p>
      )}
      {direct &&
        (editing ? (
          <>
            <label>
              트리 앞에서 만나기 · 예시
              <select
                value={tree}
                onChange={(e) => save({ ...offer, tree: e.target.value })}
              >
                {trees.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              오늘 만날 시간
              <input
                type="time"
                value={time}
                onChange={(e) => save({ ...offer, time: e.target.value })}
              />
            </label>
          </>
        ) : (
          <div className="note">
            오늘 {time} · {tree} (예시)
            {(confirmed || waiting) && (
              <h3>🧤 빨간 장갑 27 · 같은 표시를 찾아보세요</h3>
            )}
          </div>
        ))}
      {editing ? (
        <>
          <label>
            한마디
            <textarea
              value={message}
              onChange={(e) => save({ ...offer, message: e.target.value })}
            />
          </label>
          <button
            className="primary"
            disabled={direct && !time}
            onClick={() => change("보낸 제안")}
          >
            제안 보내기
          </button>
        </>
      ) : (
        message && <p>“{message}”</p>
      )}
      {sent && (
        <>
          <button className="primary" onClick={() => change("받은 제안")}>
            상대가 받은 제안 보기 · 시연
          </button>
          <button onClick={() => change("철회됨")}>제안 철회</button>
        </>
      )}
      {received && (
        <>
          <button className="primary" onClick={() => change("교환 확정")}>
            {direct ? "여기서 만나요" : "교환 수락"}
          </button>
          {direct && (
            <button onClick={() => change("작성")}>다른 트리 제안</button>
          )}
          <button onClick={() => change("거절됨")}>거절</button>
        </>
      )}
      {(confirmed || waiting) && !direct && (
        <>
          <button className="secondary" onClick={() => setAddress(!address)}>
            수령 링크 열기 · 배송지 입력
          </button>
          {address && (
            <div className="note">
              모의 수령 페이지 · 실제 배송은 없어요.
              <select aria-label="예시 배송지">
                <option>눈꽃시 산타로 25</option>
                <option>눈꽃시 선물로 12</option>
              </select>
              <button
                onClick={() => {
                  setAddress(false);
                  save({ ...offer, delivered: true });
                }}
              >
                예시 배송지 입력 완료
              </button>
            </div>
          )}
          {offer.delivered && <p>배송지 입력 완료</p>}
        </>
      )}
      {confirmed && (
        <button className="primary" onClick={() => change("상대 확인 대기")}>
          선물 받았어요
        </button>
      )}
      {waiting && (
        <button className="primary" onClick={() => change("교환 완료")}>
          상대도 수령 확인 · 시연
        </button>
      )}
      {confirmed && direct && (
        <button onClick={() => change("취소 동의 대기")}>약속 취소 요청</button>
      )}
      {status === "취소 동의 대기" && (
        <button onClick={() => change("취소됨")}>상대 취소 동의 · 시연</button>
      )}
      {(confirmed || waiting) && (
        <button onClick={() => setReport(!report)}>수령 문제 신고</button>
      )}
      {report && (confirmed || waiting) && (
        <>
          <select
            aria-label="신고 사유"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            <option>상품 불일치</option>
            <option>{direct ? "상대 미방문" : "링크 만료"}</option>
          </select>
          <button
            onClick={() => save({ ...offer, status: "신고 확인 중", reason })}
          >
            신고 접수
          </button>
        </>
      )}
      {offer.reason && <p>{offer.reason}</p>}
      {status === "교환 완료" && (
        <>
          <p>두 산타가 모두 선물을 받았어요!</p>
          <button
            className="primary"
            onClick={() =>
              navigator.clipboard
                .writeText(location.origin)
                .then(() => setCopied(true))
                .catch(() => setLink(location.origin))
            }
          >
            {copied ? "초대 링크 복사됨" : "친구에게 서비스 공유하기"}
          </button>
          {link && <input readOnly value={link} />}
        </>
      )}
      <button onClick={back}>교환함으로</button>
    </>
  );
}
