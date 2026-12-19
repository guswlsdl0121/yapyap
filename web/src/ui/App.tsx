"use client";
// 화면은 한 번에 한 가지만 묻는다: 선물 올리기 → 바꿀 선물 고르기 → 트리와 시각 고르기 → 제안 → 약속 카드.
// 제안(#p=)과 약속 카드(#x=)는 서버에 저장하지 않고 링크에 담아 주고받는다.
import dynamic from "next/dynamic";
import { useState } from "react";
import { MEET_TIMES, PRICE_BAND_LABELS, SEED_GIFTS, TREES } from "@/src/config/catalog";
import { GiftSchema, priceBandOf, priceGap, type Gift } from "@/src/domain/swap/gift";
import { ProposalSchema, canPropose, ornamentFor, santaNameFor, treesOpenAt, type Proposal } from "@/src/domain/swap/exchange";
import { matchGifts } from "@/src/domain/swap/match";
import { decodeShare, encodeShare } from "@/src/domain/share";
import { update, useAppState, useHash, type AppState } from "./store";

// three.js와 Leaflet은 브라우저에서만 돌고 용량이 커서 첫 화면 번들과 서버 렌더에서 뺀다
const TreeScene = dynamic(() => import("./TreeScene").then((m) => m.TreeScene), {
  ssr: false,
  loading: () => <div className="h-[240px] w-full rounded-3xl bg-[#0b1f3a]" />,
});
const TreeMap = dynamic(() => import("./TreeMap").then((m) => m.TreeMap), {
  ssr: false,
  loading: () => <div className="h-[260px] w-full rounded-3xl bg-[#f2f4f6]" />,
});

const SEEDS: Gift[] = SEED_GIFTS.map((g) => ({ ...g }));
const isSeed = (gift: Gift) => gift.ownerId.startsWith("seed-");
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const band = (gift: Gift) => PRICE_BAND_LABELS[priceBandOf(gift.price)];
const go = (hash: string) => { window.location.hash = hash; };
const linkTo = (hash: string) => `${window.location.origin}${window.location.pathname}${hash}`;

const title = "whitespace-pre-line text-[26px] font-bold leading-[1.35] tracking-tight text-[#191f28]";
const sub = "text-[15px] leading-relaxed text-[#6b7684]";
const primary = "h-14 w-full rounded-2xl bg-[#3182f6] text-[17px] font-semibold text-white transition active:scale-[0.98] disabled:bg-[#d1d6db]";
const secondary = "h-14 w-full rounded-2xl bg-[#f2f4f6] text-[17px] font-semibold text-[#4e5968] transition active:scale-[0.98]";
const input = "h-14 w-full rounded-2xl bg-[#f2f4f6] px-4 text-[17px] text-[#191f28] outline-none placeholder:text-[#b0b8c1] focus:ring-2 focus:ring-[#3182f6]";

export function App() {
  const state = useAppState();
  const hash = useHash();
  if (!state) return <main className="mx-auto min-h-dvh w-full max-w-md" />;
  if (hash.startsWith("#p=") || hash.startsWith("#x=")) {
    return <ProposalView key={hash} state={state} token={hash.slice(3)} accepted={hash.startsWith("#x=")} />;
  }
  return state.gift ? <Pick mine={state.gift} /> : <Start state={state} />;
}

/** 본문은 스크롤되고 버튼은 화면 아래에 붙는다 */
function Screen({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-white">
      <div className="rise flex flex-1 flex-col gap-5 px-5 pb-6 pt-10">{children}</div>
      {footer && <div className="sticky bottom-0 z-10 flex flex-col gap-2 bg-gradient-to-t from-white from-80% to-transparent px-5 pb-6 pt-4">{footer}</div>}
    </main>
  );
}

function Start({ state }: { state: AppState }) {
  const [step, setStep] = useState<"hero" | "gift">("hero");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const amount = Number(price);
  const valid = name.trim() !== "" && price !== "" && amount <= 1_000_000;

  if (step === "hero") {
    return (
      <Screen footer={<button type="button" className={primary} onClick={() => setStep("gift")}>내 선물 올리고 시작하기</button>}>
        <TreeScene height={240} />
        <h1 className={title}>{"솔로 크리스마스,\n트리 앞에서 선물 바꿔요"}</h1>
        <p className={sub}>선물 줄 사람이 없어도 괜찮아요. 같은 가격대 선물을 준비한 솔로 산타를 고르고, 가까운 크리스마스트리 앞에서 만나 맞바꿔요.</p>
        <ol className="flex flex-col gap-3">
          {[["🎁", "내 선물을 올려요"], ["🎅", "솔로 산타의 선물을 골라요"], ["🎄", "트리 앞에서 만나 교환해요"]].map(([emoji, text]) => (
            <li key={text} className="flex items-center gap-3 rounded-2xl bg-[#f9fafb] px-4 py-3 text-[16px] font-medium text-[#333d4b]">
              <span className="text-2xl">{emoji}</span>{text}
            </li>
          ))}
        </ol>
      </Screen>
    );
  }

  const save = () => {
    const gift = GiftSchema.safeParse({
      id: crypto.randomUUID(), owner: santaNameFor(state.deviceId), ownerId: state.deviceId,
      name: name.trim(), price: amount, emoji: "🎁", createdAt: Date.now(),
    });
    if (gift.success) update((s) => ({ ...s, gift: gift.data }));
  };
  return (
    <Screen footer={<button type="button" className={primary} disabled={!valid} onClick={save}>바꿀 선물 보러 가기</button>}>
      <div className="float text-6xl">🎁</div>
      <h1 className={title}>{"어떤 선물을\n준비했나요?"}</h1>
      <input className={input} value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="선물 이름 (예: 드립백 세트)" aria-label="선물 이름" />
      <input className={input} value={price} inputMode="numeric" maxLength={7} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} placeholder="얼마짜리인가요? (예: 11200)" aria-label="금액" />
      {valid && (
        <p className="rounded-2xl bg-[#e8f3ff] px-4 py-3 text-[15px] font-semibold text-[#1b64da]">
          {PRICE_BAND_LABELS[priceBandOf(amount)]} 선물이네요. 같은 가격대 산타부터 보여 드릴게요.
        </p>
      )}
    </Screen>
  );
}

function GiftRow({ gift, tag, onClick }: { gift: Gift; tag?: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-3xl shadow-sm">{gift.emoji ?? "🎁"}</span>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="truncate text-[17px] font-semibold text-[#191f28]">{gift.name}</span>
        <span className="text-[14px] text-[#6b7684]">{gift.owner} · {won(gift.price)}</span>
      </span>
      {tag && <span className="shrink-0 rounded-full bg-[#e8f3ff] px-2.5 py-1 text-[13px] font-semibold text-[#1b64da]">{tag}</span>}
    </>
  );
  const box = "flex w-full items-center gap-3 rounded-3xl bg-[#f2f4f6] p-3";
  return onClick
    ? <button type="button" onClick={onClick} className={`${box} transition active:scale-[0.98]`}>{body}</button>
    : <div className={box}>{body}</div>;
}

function Pick({ mine }: { mine: Gift }) {
  const [want, setWant] = useState<Gift | null>(null);
  const matches = matchGifts(mine, SEEDS);
  const same = matches.filter((m) => m.sameBand).length;
  if (want) return <Meet mine={mine} want={want} onBack={() => setWant(null)} />;
  return (
    <Screen>
      <h1 className={title}>{same > 0 ? `${band(mine)} 솔로 산타 ${same}명이\n기다리고 있어요` : "바꾸고 싶은 선물을\n골라 보세요"}</h1>
      <div className="flex flex-col gap-2">
        <p className="text-[14px] font-semibold text-[#8b95a1]">내 선물</p>
        <GiftRow gift={mine} />
        <button type="button" className="self-end text-[14px] font-medium text-[#8b95a1] underline" onClick={() => update((s) => ({ ...s, gift: null }))}>
          다른 선물로 바꾸기
        </button>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-[14px] font-semibold text-[#8b95a1]">바꾸고 싶은 선물을 눌러 보세요</p>
        {matches.map(({ gift, sameBand }) => (
          <GiftRow key={gift.id} gift={gift} tag={sameBand ? "같은 가격대" : undefined} onClick={() => setWant(gift)} />
        ))}
        <p className="pt-1 text-center text-[13px] text-[#b0b8c1]">데모라서 예시 솔로 산타만 보여요</p>
      </div>
    </Screen>
  );
}

function SwapSide({ gift }: { gift: Gift }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-4xl shadow-sm">{gift.emoji ?? "🎁"}</span>
      <span className="w-full truncate text-[16px] font-semibold text-[#191f28]">{gift.name}</span>
      <span className="text-[13px] text-[#6b7684]">{gift.owner}</span>
    </div>
  );
}

function Swap({ offer, want }: { offer: Gift; want: Gift }) {
  const gap = priceGap(offer, want);
  return (
    <div className="flex flex-col gap-2 rounded-3xl bg-[#f2f4f6] p-4 text-center">
      <div className="flex items-center justify-between gap-2">
        <SwapSide gift={offer} />
        <span className="text-2xl text-[#3182f6]" role="img" aria-label="맞바꾸기">⇄</span>
        <SwapSide gift={want} />
      </div>
      <p className="text-[13px] text-[#8b95a1]">{gap === 0 ? "금액이 똑같아요" : `${won(gap)} 차이 · 정산 없이 그대로 바꿔요`}</p>
    </div>
  );
}

function Meet({ mine, want, onBack }: { mine: Gift; want: Gift; onBack: () => void }) {
  const [treeId, setTreeId] = useState<string>(TREES[0].id);
  const [meetAt, setMeetAt] = useState<string>(MEET_TIMES[1]);
  const tree = TREES.find((t) => t.id === treeId)!;
  const open = (time: string) => treesOpenAt([tree], time).length > 0;
  const ready = open(meetAt);
  const propose = () => {
    const proposal: Proposal = { id: crypto.randomUUID(), offer: mine, want, treeId, meetAt };
    go(`#p=${encodeShare(proposal)}`);
  };
  return (
    <Screen
      footer={
        <button type="button" className={primary} disabled={!ready} onClick={propose}>
          {ready ? `${meetAt}에 ${tree.name} 앞에서 바꾸기` : "이 시각에는 트리가 닫혀 있어요"}
        </button>
      }
    >
      <button type="button" className="-mb-2 self-start text-[15px] font-medium text-[#8b95a1]" onClick={onBack}>← 다른 선물 고르기</button>
      <h1 className={title}>{"어느 트리 앞에서\n만날까요?"}</h1>
      <Swap offer={mine} want={want} />
      <TreeMap trees={TREES} selectedId={treeId} onSelect={setTreeId} height={220} />
      <div className="flex flex-col gap-1 rounded-3xl bg-[#f2f4f6] p-4">
        <p className="text-[17px] font-semibold text-[#191f28]">🎄 {tree.name}</p>
        <p className="text-[14px] text-[#6b7684]">{tree.spot} · {tree.opens}~{tree.closes} · 예시 정보</p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {MEET_TIMES.map((time) => (
          <button
            key={time}
            type="button"
            disabled={!open(time)}
            aria-pressed={meetAt === time}
            onClick={() => setMeetAt(time)}
            className={`h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold transition disabled:text-[#d1d6db] ${meetAt === time && open(time) ? "bg-[#191f28] text-white" : "bg-[#f2f4f6] text-[#4e5968]"}`}
          >
            {time}
          </button>
        ))}
      </div>
    </Screen>
  );
}

function CopyLink({ hash, label }: { hash: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={secondary}
      onClick={async () => {
        await navigator.clipboard.writeText(linkTo(hash)).catch(() => {});
        setCopied(true);
      }}
    >
      {copied ? "링크를 복사했어요" : label}
    </button>
  );
}

function Broken() {
  return (
    <Screen footer={<button type="button" className={primary} onClick={() => go("")}>처음으로</button>}>
      <div className="text-6xl">🥲</div>
      <h1 className={title}>{"링크가\n깨졌어요"}</h1>
      <p className={sub}>주소가 잘렸거나 형식이 달라요. 보낸 사람에게 링크를 다시 받아 주세요.</p>
    </Screen>
  );
}

function ProposalView({ state, token, accepted }: { state: AppState; token: string; accepted: boolean }) {
  const proposal = decodeShare(token, ProposalSchema);
  const [asRecipient, setAsRecipient] = useState(false);
  const [declined, setDeclined] = useState(false);
  const tree = TREES.find((t) => t.id === proposal?.treeId);
  if (!proposal || !tree || !canPropose(proposal.offer, proposal.want)) return <Broken />;

  const { offer, want, meetAt } = proposal;
  const place = (
    <div className="flex flex-col gap-1 rounded-3xl bg-[#f2f4f6] p-4">
      <p className="text-[17px] font-semibold text-[#191f28]">🎄 {tree.name} · 오늘 {meetAt}</p>
      <p className="text-[14px] text-[#6b7684]">{tree.spot} · 예시 정보</p>
    </div>
  );

  if (accepted) {
    const done = state.confirmed.includes(proposal.id);
    const ornament = ornamentFor(proposal.id);
    return (
      <Screen
        footer={
          <>
            <button type="button" className={primary} disabled={done} onClick={() => update((s) => ({ ...s, confirmed: [...s.confirmed, proposal.id] }))}>
              {done ? "교환 완료 🎉" : "선물 받았어요"}
            </button>
            {done
              ? <button type="button" className={secondary} onClick={() => go("")}>다른 선물도 바꾸기</button>
              : <CopyLink hash={`#x=${token}`} label="상대에게 약속 카드 보내기" />}
          </>
        }
      >
        <h1 className={title}>{done ? "메리 크리스마스!\n교환을 마쳤어요" : "약속이 잡혔어요\n트리 앞에서 만나요"}</h1>
        <div className="overflow-hidden rounded-3xl bg-[#0b1f3a] text-center text-white">
          <TreeScene height={220} highlight={ornament.replace(/ \d+$/, "")} />
          <div className="px-4 pb-5">
            <p className="text-[14px] text-white/70">서로의 화면에 뜬 이 오너먼트를 찾으세요</p>
            <p className="text-[32px] font-extrabold tracking-tight">{ornament}</p>
          </div>
        </div>
        <Swap offer={offer} want={want} />
        {place}
        <TreeMap trees={[tree]} selectedId={tree.id} height={180} />
      </Screen>
    );
  }

  if (declined) {
    return (
      <Screen footer={<button type="button" className={primary} onClick={() => go("")}>나도 선물 올려 보기</button>}>
        <div className="text-6xl">🙅</div>
        <h1 className={title}>{"제안을\n거절했어요"}</h1>
        <p className={sub}>두 선물은 그대로 다른 산타와 바꿀 수 있어요.</p>
      </Screen>
    );
  }

  const proposer = offer.ownerId === state.deviceId && !asRecipient;
  return (
    <Screen
      footer={
        proposer ? (
          <>
            {isSeed(want) && <button type="button" className={primary} onClick={() => setAsRecipient(true)}>데모: {want.owner} 화면으로 보기</button>}
            <CopyLink hash={`#p=${token}`} label="제안 링크 복사하기" />
          </>
        ) : (
          <>
            <button type="button" className={primary} onClick={() => go(`#x=${token}`)}>좋아요, 여기서 만나요</button>
            <button type="button" className={secondary} onClick={() => setDeclined(true)}>다음에 할게요</button>
          </>
        )
      }
    >
      <div className="float text-6xl">{proposer ? "💌" : "🎅"}</div>
      <h1 className={title}>{proposer ? `${want.owner}에게\n제안을 보냈어요` : `${offer.owner}의 제안\n트리 앞에서 선물 바꿀까요?`}</h1>
      {proposer && <p className={sub}>상대가 수락하면 약속 카드가 열려요.</p>}
      <Swap offer={offer} want={want} />
      {place}
      <TreeMap trees={[tree]} selectedId={tree.id} height={180} />
    </Screen>
  );
}
