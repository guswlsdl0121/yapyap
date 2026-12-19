"use client";

import { useRef, useState } from "react";
import type { Gift } from "@/src/domain/gift";
import { gifts, mine, profile, areas } from "./samples";
import { Icon, Summary } from "./ui";
import { Detail } from "./browse/Detail";
import { Inbox } from "./exchange/Inbox";
import { Browse } from "./browse/Browse";
import { ProfileForm } from "./prepare/ProfileForm";
import { GiftForm } from "./prepare/GiftForm";
import { Exchange, draft, type Offer } from "./exchange/Exchange";

type Screen =
  | "profile"
  | "bag"
  | "register"
  | "saved"
  | "detail"
  | "inbox"
  | "offer";
const blank: Gift = {
  ...mine[0],
  name: "",
  story: "",
  tags: [],
  area: areas[0],
  price: 0,
};

export function Prototype() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [me, setMe] = useState(profile);
  const [bag, setBag] = useState(mine);
  const [temp, setTemp] = useState<Gift>();
  const [selected, select] = useState(gifts[0]);
  const [liked, setLiked] = useState<string[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [current, setCurrent] = useState(0);
  function open(next: Screen) {
    setScreen(next);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function detail(g: Gift) {
    select(g);
    open("detail");
  }
  function toggle(g: Gift) {
    setLiked((list) =>
      list.includes(g.photo)
        ? list.filter((n) => n !== g.photo)
        : [...list, g.photo],
    );
  }
  function view(i: number) {
    setCurrent(i);
    open("offer");
  }
  function propose() {
    const existing = offers.findIndex(
      (o) =>
        o.gift === selected &&
        ["작성", "보낸 제안", "받은 제안"].includes(o.status),
    );
    if (existing >= 0) return view(existing);
    const item = bag.find((g) => g.method === selected.method);
    if (!item) return open("register");
    setOffers([...offers, draft(selected, item)]);
    view(offers.length);
  }
  function save(next: Offer) {
    setOffers(offers.map((o, i) => (i === current ? next : o)));
    if (next.status !== offers[current].status) dialog.current?.scrollTo(0, 0);
  }
  const available = gifts.filter(
    (g) =>
      !offers.some(
        (o) =>
          o.gift === g &&
          [
            "교환 확정",
            "상대 확인 대기",
            "교환 완료",
            "신고 확인 중",
            "취소 동의 대기",
          ].includes(o.status),
      ),
  );
  const close = () => dialog.current?.close();

  return (
    <>
      <header>
        <button className="brand" onClick={() => window.scrollTo(0, 0)}>
          <Icon name="gift" size={32} />
          산타크로스
        </button>
        <nav>
          <button
            className="active"
            onClick={() =>
              document
                .querySelector("section")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            선물 둘러보기
          </button>
          <button onClick={() => open("inbox")}>교환함</button>
          <button onClick={() => open("bag")}>내 선물</button>
        </nav>
        <div className="actions">
          <button aria-label="찜한 선물" onClick={() => open("saved")}>
            <Icon name="heart" size={23} filled={!!liked.length} />
          </button>
          <button className="primary" onClick={() => open("register")}>
            <Icon name="plus" size={18} />내 선물 담기
          </button>
          <button
            className="avatar"
            aria-label="프로필 수정"
            onClick={() => open("profile")}
          >
            🎅
          </button>
        </div>
      </header>
      <main>
        <div className="hero">
          <small>✦ CHRISTMAS GIFT SWAP</small>
          <h1>우리, 서로의 산타가 될까요?</h1>
          <p>내가 준비한 선물로 취향에 꼭 맞는 선물을 찾아보세요.</p>
          <button className="primary" onClick={() => open("register")}>
            내 선물 담기
            <Icon name="arrow" />
          </button>
        </div>
        <Browse
          items={available}
          tags={me.tags}
          open={detail}
          liked={liked}
          toggle={toggle}
        />
        <footer>산타크로스 · 화면 시연용입니다. 새로고침하면 초기화돼요.</footer>
      </main>
      <dialog
        ref={dialog}
        onClose={() => setScreen(null)}
        aria-label="산타크로스"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <button className="close" aria-label="닫기" onClick={close}>
          <Icon name="close" />
        </button>
        <div className="panel" key={screen}>
          {screen === "profile" && (
            <ProfileForm
              initial={me}
              save={(p) => {
                setMe(p);
                close();
              }}
            />
          )}
          {screen === "register" && (
            <GiftForm
              initial={temp ?? blank}
              save={(g, pending) => {
                setTemp(pending ? g : undefined);
                if (!pending) setBag([{ ...g, owner: me.name }, ...bag]);
                open("bag");
              }}
            />
          )}
          {screen === "bag" && (
            <>
              <h2>{me.name}님의 선물함</h2>
              <button className="secondary" onClick={() => open("profile")}>
                프로필 수정 · {me.tags.join(" · ") || "관심사 선택"}
              </button>
              {temp && (
                <button onClick={() => open("register")}>
                  임시 저장 · {temp.name || "이어서 작성"}
                </button>
              )}
              {bag.map((g, i) => (
                <Summary key={i} gift={g} />
              ))}
              <button className="primary" onClick={() => open("register")}>
                내 선물 담기
              </button>
            </>
          )}
          {screen === "saved" && (
            <>
              <h2>찜한 선물</h2>
              {!available.some((g) => liked.includes(g.photo)) && (
                <p>선물 사진의 하트를 눌러 담아 보세요.</p>
              )}
              {available
                .filter((g) => liked.includes(g.photo))
                .map((g) => (
                  <button key={g.photo} onClick={() => detail(g)}>
                    <Summary gift={g} />
                  </button>
                ))}
            </>
          )}
          {screen === "detail" && (
            <Detail gift={selected} tags={me.tags} propose={propose} />
          )}
          {screen === "inbox" && (
            <Inbox offers={offers} view={view} close={close} />
          )}
          {screen === "offer" && (
            <Exchange
              key={current}
              offer={offers[current]}
              options={bag.filter(
                (g) => g.method === offers[current].gift.method,
              )}
              save={save}
              back={() => open("inbox")}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
