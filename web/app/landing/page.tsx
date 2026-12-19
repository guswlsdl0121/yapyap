// SantaSwap 소개 페이지. 사용자가 얻는 세 가지 가치(설렘, 외출, 인연)를 먼저 보여 주고,
// 두 키워드(CHRISTMAS, 솔로)가 기능이 된 자리를 그 뒤에 둔다.
// 여기 적는 기능은 데모(/)에 실제로 있는 것만 쓴다.

const face = (n: number) => ({ backgroundPosition: `${(n % 3) * 50}% ${Math.floor(n / 3) * 100}%` });
const goods = (n: number) => ({ backgroundPosition: `${(n % 3) * 50}% ${Math.floor(n / 3) * 50}%` });

const PROMISES = [
  { emoji: "🎁", label: "뭐가 들었는지 모르는 선물" },
  { emoji: "🎄", label: "혼자서도 갈 수 있는 트리 명소" },
  { emoji: "🤝", label: "거기서 만나는 한 사람" },
];

const CHRISTMAS = [
  { title: "약속 장소는 크리스마스트리", body: "카페나 지하철역이 아니라 트리 명소와 시간대를 골라 제안해요." },
  { title: "오너먼트로 서로를 찾아요", body: "약속 카드의 ‘빨간 장갑 27’ 같은 표시를 대조해 만나요. 이름과 전화번호는 묻지 않아요." },
  { title: "프로필 대신 크리스마스 엽서", body: "상대의 소개는 관심사와 인사가 적힌 엽서 한 장이에요." },
  { title: "포장된 비밀 선물", body: "상대에게는 가격대만 보여요. 내용은 포장을 풀 때 알게 돼요." },
];

const SOLO = [
  { title: "혼자 와서, 한 사람과", body: "일행도 모임도 필요 없어요. 솔로 한 명이 다른 솔로 한 명과 1:1로 만나요." },
  { title: "같은 가격대의 솔로끼리", body: "부담이 같은 선물끼리만 이어져서 처음 만나도 어색한 계산이 없어요." },
  { title: "근처에 혼자 나온 산타 찾기", body: "선물 지도에서 지금 같은 동네에 나와 있는 산타를 찾아요." },
  { title: "공개는 내가 정한 만큼만", body: "성별은 나만 보고, 연령대는 켰을 때만 보여요. 차단과 신고도 할 수 있어요." },
];

const STEPS = [
  { title: "선물 하나를 준비해요", body: "이름과 가격만 적으면 끝. 상대에게는 가격대만 보여요.", art: <i className="goods block w-20" style={goods(0)} /> },
  { title: "엽서를 읽고 제안해요", body: "공통 관심사가 많은 산타부터 보여요.", art: <i className="face block w-16 shadow-md" style={face(1)} /> },
  { title: "트리와 시간을 맞춰요", body: "시간대와 트리 명소를 보내면 상대가 만날 시각을 골라요.", art: <span className="text-5xl">🎄</span> },
  { title: "트리 앞에서 맞바꿔요", body: "같은 오너먼트를 확인하고 선물을 건네요.", art: <i className="gift gift-green block w-20" /> },
];

const shadow = "shadow-[0_9px_30px_#466eb01b]";

function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`font-brand text-sm font-extrabold tracking-[0.18em] ${className}`}>{children}</p>;
}

function Value({ no, tag, tone, title, body, points, visual, flip = false }: {
  no: string;
  tag: string;
  tone: string;
  title: React.ReactNode;
  body: string;
  points: string[];
  visual: React.ReactNode;
  flip?: boolean;
}) {
  return (
    <article className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={flip ? "lg:order-2" : ""}>
        <p className={`flex items-center gap-3 font-brand font-black ${tone}`}>
          <span className="text-5xl leading-none">{no}</span>
          <span className="text-lg tracking-[0.12em]">{tag}</span>
        </p>
        <h3 className="mt-4 text-[30px] font-extrabold leading-[1.3] sm:text-[38px]">{title}</h3>
        <p className="mt-5 text-lg leading-relaxed text-sub">{body}</p>
        <ul className="mt-6 flex flex-col gap-3">
          {points.map((point) => (
            <li key={point} className="flex gap-3 text-[17px] font-medium">
              <span className={tone}>✓</span>
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div className={flip ? "lg:order-1" : ""}>{visual}</div>
    </article>
  );
}

function Feature({ title, body, index, tone }: { title: string; body: string; index: number; tone: "santa" | "pine" }) {
  return (
    <li className={`flex gap-4 rounded-3xl bg-white p-5 ${shadow}`}>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-brand text-sm font-extrabold text-white ${tone === "santa" ? "bg-santa" : "bg-pine"}`}>
        {index + 1}
      </span>
      <div>
        <h4 className="text-[17px] font-bold">{title}</h4>
        <p className="mt-1 text-[15px] leading-relaxed text-sub">{body}</p>
      </div>
    </li>
  );
}

const mystery = (
  <div className="relative mx-auto grid aspect-square w-full max-w-md place-items-center rounded-[40px] bg-gradient-to-b from-[#ffe9ea] to-[#fff6e6]">
    <i className="gift bob block w-3/5" />
    <span className="bob absolute right-[14%] top-[12%] grid h-20 w-20 place-items-center rounded-full bg-white font-brand text-5xl font-black text-santa shadow-lg" style={{ animationDelay: "-1.5s" }}>
      ?
    </span>
    <span className={`absolute bottom-[9%] rounded-full bg-white px-5 py-2.5 text-[17px] font-bold ${shadow}`}>🔒 1만 원대 비밀 선물</span>
  </div>
);

const outing = (
  <div className="relative mx-auto w-full max-w-md">
    <figure className={`overflow-hidden rounded-[32px] bg-white p-3 ${shadow}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 데모와 같은 정적 SVG를 그대로 쓴다 */}
      <img src="/assets/yeonnam-map.svg" alt="연남동 트리 명소 예시 지도" width={1440} height={900} className="block h-auto w-full rounded-[22px]" />
    </figure>
    <div className="relative mx-4 -mt-10 rounded-3xl bg-ink p-5 text-white shadow-xl">
      <p className="text-sm font-semibold text-[#ffd166]">트리 약속 카드 · 예시</p>
      <p className="mt-1 text-xl font-bold">🎄 별빛광장 크리스마스트리</p>
      <p className="mt-2 text-[15px] text-white/75">오늘 오후 7:00 · 트리 왼쪽 빨간 우체통 앞</p>
      <p className="mt-3 inline-block rounded-full bg-white/10 px-3 py-1.5 text-[15px] font-semibold">🧤 빨간 장갑 27</p>
    </div>
  </div>
);

const bond = (
  <div className="relative mx-auto w-full max-w-md py-6">
    <div className="postcard rotate-[-3deg] rounded-md p-6 shadow-[0_24px_50px_#2b4a7a26]">
      <p className="font-script text-3xl text-santa">Merry Christmas</p>
      <p className="mt-3 font-hand text-xl leading-snug">
        저는 <b className="text-santa">커피</b>, <b className="text-santa">독서</b>, 홈카페를 좋아해요.
        <br />
        우리, 취향이 꽤 비슷하네요!
      </p>
      <p className="mt-3 text-right font-hand text-lg text-sub">From. 별</p>
    </div>
    <div className={`relative mx-auto -mt-4 flex w-fit items-center gap-3 rounded-full bg-white px-5 py-3 ${shadow}`}>
      <i className="face block w-11" style={face(0)} />
      <span className="font-brand text-xl font-black text-santa">♥</span>
      <i className="face block w-11" style={face(1)} />
      <span className="text-[16px] font-bold">공통 관심사 2개</span>
    </div>
  </div>
);

export default function Landing() {
  return (
    <main className="overflow-x-clip">
      <header className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <a href="/landing" className="font-brand text-2xl font-black text-santa">
          Santa<span className="text-ink">Swap</span>
        </a>
        <a href="/" className="rounded-full bg-white/80 px-4 py-2 text-sm font-bold text-ink shadow-sm backdrop-blur transition hover:bg-white">
          데모 열기
        </a>
      </header>

      <section className="hero relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {Array.from({ length: 28 }, (_, i) => (
            <i
              key={i}
              className="flake"
              style={{ left: `${(i * 37) % 100}%`, width: (i % 4) + 3, height: (i % 4) + 3, animationDuration: `${14 + (i % 9)}s`, animationDelay: `-${(i * 2.3) % 18}s` }}
            />
          ))}
        </div>
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 pb-24 pt-32 lg:grid-cols-[1.1fr_0.9fr] lg:pb-32 lg:pt-40">
          <div>
            <Eyebrow className="text-santa">CHRISTMAS × SOLO</Eyebrow>
            <h1 className="mt-4 text-[40px] font-extrabold leading-[1.2] tracking-tight sm:text-[56px]">
              혼자인 크리스마스,
              <br />
              집 대신 트리 앞으로
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#3d5473]">
              선물 하나를 들고 크리스마스트리 명소로 나가요. 같은 가격대 선물을 준비한 또 다른 솔로와 만나, 뭐가 들었는지 모르는 상자를 맞바꿔요.
            </p>
            <ul className="mt-7 flex flex-col gap-2.5">
              {PROMISES.map(({ emoji, label }) => (
                <li key={label} className="flex w-fit items-center gap-3 rounded-full bg-white/85 py-2 pl-3 pr-5 text-[17px] font-bold shadow-sm backdrop-blur">
                  <span className="text-xl">{emoji}</span>
                  {label}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="/" className="rounded-2xl bg-santa px-7 py-4 text-lg font-bold text-white shadow-[0_10px_24px_#ed384240] transition hover:-translate-y-0.5">
                지금 산타 되어 보기
              </a>
              <a href="#values" className="rounded-2xl bg-white px-7 py-4 text-lg font-bold text-ink shadow-sm transition hover:-translate-y-0.5">
                무엇이 달라지나요
              </a>
            </div>
          </div>

          <div className="relative mx-auto h-[420px] w-full max-w-md">
            <div className="postcard absolute left-1/2 top-8 w-[300px] -translate-x-1/2 rotate-[-4deg] rounded-md p-6 shadow-[0_24px_50px_#2b4a7a33]">
              <p className="font-script text-3xl text-santa">Merry Christmas</p>
              <p className="mt-3 font-hand text-xl leading-snug text-ink">
                To. 혼자 온 당신에게
                <br />
                오늘 저녁 7시,
                <br />
                별빛광장 트리 앞에서 만나요.
              </p>
              <p className="mt-4 text-right font-hand text-lg text-sub">From. 같은 1만 원대 산타</p>
            </div>
            <i className="gift bob absolute bottom-0 left-2 block w-40 sm:left-6" style={{ ["--tilt" as string]: "-6deg" }} />
            <i className="gift gift-green bob absolute bottom-2 right-2 block w-40 sm:right-6" style={{ ["--tilt" as string]: "6deg", animationDelay: "-2s" }} />
          </div>
        </div>
      </section>

      <section id="values" className="mx-auto max-w-6xl scroll-mt-10 px-6 py-20 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow className="text-pine">WHAT YOU GET</Eyebrow>
          <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[44px]">
            선물 하나로 생기는
            <br />
            크리스마스의 세 가지
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-sub">
            SantaSwap은 선물을 주고받는 데서 멈추지 않아요. 혼자인 날에 설렘과 나갈 이유, 그리고 누군가를 만날 기회를 만들어요.
          </p>
        </div>

        <div className="mt-16 flex flex-col gap-24 lg:mt-24 lg:gap-32">
          <Value
            no="01"
            tag="설렘"
            tone="text-santa"
            title={<>풀어 보기 전까지는<br />아무도 몰라요</>}
            body="상대에게 보이는 건 가격대와 엽서 한 장뿐이에요. 상자 안에 뭐가 들었는지는 트리 앞에서 포장을 푸는 순간에야 알게 돼요. 내 선물도 상대에게는 비밀이에요."
            points={["보이는 건 ‘1만 원대 비밀 선물’이라는 한 줄", "같은 가격대끼리만 이어져서 손해 볼 걱정 없이", "포장을 푸는 순간이 교환의 마지막 장면"]}
            visual={mystery}
          />
          <Value
            flip
            no="02"
            tag="외출"
            tone="text-pine"
            title={<>혼자서도, 트리 명소에<br />갈 이유가 생겨요</>}
            body="크리스마스트리 명소는 같이 갈 사람이 있어야 가는 곳 같았죠. SantaSwap에서는 트리가 곧 약속 장소예요. 기다리는 사람이 있으니, 혼자 나서는 걸음이 어색하지 않아요."
            points={["약속 장소는 카페가 아니라 크리스마스트리", "트리마다 만날 지점과 관람 시간이 정해져 있어요", "근처에 혼자 나온 산타를 지도에서 바로 찾을 수도 있어요"]}
            visual={outing}
          />
          <Value
            no="03"
            tag="인연"
            tone="text-[#d97706]"
            title={<>선물만 바꾸고<br />끝이 아닐지도 몰라요</>}
            body="만나기 전에 엽서로 서로의 관심사를 먼저 읽어요. 취향이 통하는 사람과 트리 앞에서 직접 마주 서고, 같은 오너먼트를 확인하며 첫인사를 나눠요. 그다음 이야기는 두 사람의 몫이에요."
            points={["공통 관심사가 많은 산타부터 보여 줘요", "택배가 아니라 얼굴을 보고 건네는 선물", "이름도 전화번호도 묻지 않고 시작하는 만남"]}
            visual={bond}
          />
        </div>
      </section>

      <section className="bg-[#eaf4ff] py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow className="text-santa">TWO KEYWORDS</Eyebrow>
          <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[40px]">
            두 키워드는 장식이 아니라
            <br />
            기능이에요
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-sub">
            크리스마스를 빼면 만날 장소와 서로를 찾는 방법이 사라지고, 솔로를 빼면 만날 사람이 사라져요.
          </p>
          <div className="mt-12 grid gap-10 lg:grid-cols-2">
            <div>
              <div className="flex items-center gap-3">
                <span className="text-4xl">🎄</span>
                <h3 className="font-brand text-2xl font-black text-santa">CHRISTMAS</h3>
              </div>
              <p className="mt-2 text-[15px] text-sub">어디서, 어떻게 만나는지를 크리스마스가 정해요</p>
              <ul className="mt-5 flex flex-col gap-3">
                {CHRISTMAS.map((f, i) => <Feature key={f.title} {...f} index={i} tone="santa" />)}
              </ul>
            </div>
            <div>
              <div className="flex items-center gap-3">
                <i className="face block w-10 shadow-sm" style={face(0)} />
                <h3 className="font-brand text-2xl font-black text-pine">SOLO · 솔로</h3>
              </div>
              <p className="mt-2 text-[15px] text-sub">누가, 누구와 만나는지를 솔로가 정해요</p>
              <ul className="mt-5 flex flex-col gap-3">
                {SOLO.map((f, i) => <Feature key={f.title} {...f} index={i} tone="pine" />)}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <Eyebrow className="text-pine">HOW IT WORKS</Eyebrow>
        <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[40px]">네 걸음이면 트리 앞이에요</h2>
        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ title, body, art }, i) => (
            <li key={title} className={`flex flex-col rounded-3xl bg-white p-6 ${shadow}`}>
              <div className="grid h-28 place-items-center rounded-2xl bg-[#f1f7ff]">{art}</div>
              <p className="mt-5 font-brand text-sm font-extrabold text-santa">STEP {i + 1}</p>
              <h3 className="mt-1 text-xl font-bold">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-sub">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="hero relative py-24 text-center lg:py-32">
        <div className="relative mx-auto max-w-2xl px-6">
          <div className="mx-auto flex w-fit items-end gap-2">
            <i className="gift bob block w-24" />
            <i className="gift gift-green bob block w-24" style={{ animationDelay: "-2s" }} />
          </div>
          <h2 className="mt-6 text-3xl font-extrabold leading-snug sm:text-[44px]">
            올해 크리스마스,
            <br />
            혼자 가도 약속이 있어요
          </h2>
          <a href="/" className="mt-8 inline-block rounded-2xl bg-santa px-8 py-4 text-lg font-bold text-white shadow-[0_10px_24px_#ed384240] transition hover:-translate-y-0.5">
            데모에서 산타 되어 보기
          </a>
          <p className="mx-auto mt-8 max-w-md text-sm leading-relaxed text-[#5b708e]">
            시연용 데모예요. 산타, 선물, 트리 명소와 지도는 모두 예시이고 실제 계정 간 교환, 위치 매칭, 배송은 연결되어 있지 않아요.
          </p>
        </div>
      </section>
    </main>
  );
}
