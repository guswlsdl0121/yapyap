// SantaCross 소개 페이지. 사용자가 얻는 세 가지 가치(설렘, 외출, 인연)를 가장 먼저, 가장 크게 보여 준다.
// 그 가치가 하루 저녁에 어떻게 이어지는지를 이야기로 보여 준 뒤, 두 키워드(CHRISTMAS, 솔로)가 기능이 된 자리를 둔다.
// 여기 적는 기능은 데모(/)에 실제로 있는 것만 쓴다. 맨 아래 BUSINESS MODEL만 계획이고 화면에 계획이라고 적는다.

const face = (n: number) => ({ backgroundPosition: `${(n % 3) * 50}% ${Math.floor(n / 3) * 100}%` });
const goods = (n: number) => ({ backgroundPosition: `${(n % 3) * 50}% ${Math.floor(n / 3) * 50}%` });

// 아래 WHAT YOU GET의 01 설렘, 02 외출, 03 인연과 같은 순서·이름이다
const VALUES = [
  { id: "value-thrill", no: "01", name: "설렘", emoji: "🎁", label: "뭐가 들었는지 모르는 선물" },
  { id: "value-outing", no: "02", name: "외출", emoji: "🎄", label: "혼자서도 갈 수 있는 트리 명소" },
  { id: "value-bond", no: "03", name: "인연", emoji: "🤝", label: "거기서 만나는 한 사람" },
];

// 예시로 그린 저녁. 시각과 장소는 데모의 예시 데이터와 맞춘다
const EVENING = [
  { time: "오후 6:20", value: "외출", title: "선물을 들고 집을 나서요", body: "소파 대신 목도리를 둘러요. 오늘은 갈 곳이 있으니까요." },
  { time: "오후 7:00", value: "외출", title: "트리 앞에 도착해요", body: "불빛 아래에서 나와 같은 ‘빨간 장갑 27’을 가진 사람을 찾아요." },
  { time: "오후 7:05", value: "설렘", title: "상자를 맞바꿔요", body: "뭐가 들었을까. 수령을 확인하는 순간, 받은 선물이 열려요." },
  { time: "오후 7:10", value: "인연", title: "이야기가 시작돼요", body: "“저도 커피 좋아해요.” 그다음은 두 사람의 몫이에요." },
];

const CHRISTMAS = [
  { title: "약속 장소는 크리스마스트리", body: "전국 지도에서 트리 명소를 골라요. 그 트리에 선물을 놓으면서 언제 갈 수 있는지 방문 시간대를 정해요." },
  { title: "3D 트리 아래에 놓는 선물", body: "포장 8종 중 하나를 골라 트리 아래 원하는 자리에 떨어뜨려요. 같은 트리를 여는 사람은 모두 같은 장면을 봐요." },
  { title: "오너먼트로 서로를 찾아요", body: "약속 카드에 적힌 ‘빨간 장갑 27’ 같은 표시가 서로 같은지 확인해요." },
  { title: "멀리서도 건네는 크리스마스 엽서", body: "비대면 교환에서는 엽서에 적힌 관심사와 인사를 읽고 상대를 골라요." },
  { title: "포장된 비밀 선물", body: "가격대는 미리 볼 수 있어요. 선물의 이름과 종류는 내가 수령을 확인하면 알 수 있어요." },
];

const SOLO = [
  { title: "혼자 와서, 한 사람과", body: "일행도 모임도 필요 없어요. 솔로 한 명이 다른 솔로 한 명과 1:1로 만나요." },
  { title: "같은 가격대의 선물끼리", body: "두 선물의 교환 방식과 가격대가 같으면 교환을 신청할 수 있어요." },
  { title: "취향이 통하는 산타 찾기", body: "관심사는 세 개까지, 목록에 없으면 직접 적어요. 관심사가 비슷한 산타부터 보여 주고 겹치는 관심사는 눈에 띄게 표시해요." },
  { title: "말이 달라도 AI가 이어 줘요", body: "‘아이폰’을 적은 사람과 ‘애플’을 적은 사람은 글자가 달라도 같은 취향이에요. AI가 연관된 말을 찾아 둘을 이어 줘요." },
  { title: "공개는 내가 정한 만큼만", body: "닉네임만으로 시작해요. 성별은 나만 보고, 연령대는 공개를 켰을 때만 보여요." },
];

// 관심사 연결에 쓰는 Gemini API. 내용은 docs/POLICY.md의 T-12와 맞춘다
const AI_POINTS = [
  { title: "AI는 낱말만, 순위는 코드가", body: "Gemini는 연관 낱말만 제안해요. 유사도 점수와 추천 순서는 테스트로 검증한 규칙이 계산해요." },
  { title: "AI가 멈춰도 추천은 계속", body: "호출이 실패하거나 응답 형태가 틀리면 연관 낱말 없이 규칙만으로 추천해요." },
  { title: "키는 서버에만", body: "API 키는 서버에만 두고 브라우저로 보내지 않아요." },
];

// 사업 모델. 데모에 있는 기능이 아니라 계획이다. 가격은 검증할 가설이라 화면에도 그렇게 적는다
const BM_VALUES = [
  { feature: "전국 크리스마스트리 지도", user: "방문할 장소 발견", biz: "오프라인 매장 방문 유도" },
  { feature: "3D 트리와 선물 배치", user: "게임처럼 즐기는 경험", biz: "브랜드 체험 공간" },
  { feature: "관심사 기반 매칭", user: "자연스러운 만남", biz: "행사 참여 동기" },
  { feature: "같은 가격대 선물 교환", user: "교환에 대한 부담 완화", biz: "입점 상품 구매 기회" },
  { feature: "방문 시간 조율", user: "구체적인 외출 약속", biz: "시간대별 방문 유도" },
  { feature: "오너먼트와 수령 확인", user: "크리스마스만의 특별한 경험", biz: "이벤트 참여 성과 측정" },
];

const BM_TREE = [
  "지도에 브랜드 공식 크리스마스트리를 노출해요",
  "브랜드 전용 3D 트리와 선물 포장을 제공해요",
  "그 매장에서 선물 교환 약속이 이뤄져요",
  "교환을 마치면 시즌 메뉴 할인 쿠폰을 건네요",
];

const BM_PLANS = [
  { name: "Basic", price: "30만 원", body: "장소 등록, 공식 트리, 교환 이벤트" },
  { name: "Standard", price: "100만 원", body: "브랜드 전용 트리, 쿠폰, 참여 통계" },
  { name: "Premium", price: "300만 원~", body: "다지점 캠페인, 브랜드 디자인, 성과 보고서" },
];

const BM_GIFTS = [
  { interest: "커피", gift: "크리스마스 드립백 세트" },
  { interest: "독서", gift: "북마크와 독서용품" },
  { interest: "디저트", gift: "크리스마스 쿠키 세트" },
  { interest: "빈손으로 온 날", gift: "마켓 입점 상품" },
];

const STEPS = [
  { title: "산타가 되어 선물을 등록해요", body: "닉네임과 관심사로 프로필을 만들고 ‘내 선물’에 선물을 등록해요. 종류는 커피부터 기타까지 열 가지예요.", art: <i className="goods block w-20" style={goods(0)} /> },
  { title: "트리에 선물을 놓아요", body: "대면은 전국 지도에서 트리를 골라 준비한 선물을 놓고, 비대면은 산타의 엽서를 둘러봐요.", art: <span className="text-5xl">🎄</span> },
  { title: "교환을 신청해요", body: "같은 가격대의 내 선물을 골라 신청해요. 직접 만난다면 상대의 방문 시간대 안에서 시간을 조율해요.", art: <i className="face block w-16 shadow-md" style={face(1)} /> },
  { title: "선물을 열어 봐요", body: "트리 앞에서 선물을 맞바꾸거나 비대면으로 받아요. 각자 수령을 확인하면 받은 선물이 보여요.", art: <i className="gift gift-green block w-20" /> },
];

// 맨 위 목차. href는 아래 각 섹션의 id와 맞춘다
const TOC = [
  { href: "#values", label: "가치" },
  { href: "#keywords", label: "키워드" },
  { href: "#ai", label: "AI" },
  { href: "#evening", label: "하루 저녁" },
  { href: "#how", label: "사용법" },
  { href: "#business", label: "사업 모델" },
];

const shadow = "shadow-[0_9px_30px_#466eb01b]";

function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`font-brand text-sm font-extrabold tracking-[0.18em] ${className}`}>{children}</p>;
}

function Value({ id, no, tag, tone, title, body, points, visual, flip = false }: {
  id: string;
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
    <article id={id} className="grid scroll-mt-10 items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={flip ? "lg:order-2" : ""}>
        <p className={`flex items-center gap-3 font-brand font-black ${tone}`}>
          <span className="text-5xl leading-none">{no}</span>
          <span className="rounded-full bg-current/10 px-4 py-1.5 text-2xl">{tag}</span>
        </p>
        <h3 className="mt-5 text-[32px] font-extrabold leading-[1.28] sm:text-[44px]">{title}</h3>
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
    <li className={`flex gap-4 rounded-3xl border border-white bg-white/75 p-5 ${shadow}`}>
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

// 서비스로 들어가는 두 길: 큰 버튼과 QR. 히어로와 마지막 섹션에 같은 묶음을 둔다
function GoPair({ hero = false }: { hero?: boolean }) {
  return (
    <div className="flex w-full flex-col items-center gap-4 sm:flex-row sm:items-stretch">
      <div className="flex w-full flex-1 flex-col justify-center gap-2">
        <a
          href="/"
          className="flex items-center justify-center gap-2 rounded-2xl bg-santa px-6 py-5 text-[22px] font-extrabold text-white shadow-[0_14px_30px_#1264e659] ring-4 ring-white transition hover:bg-pine lg:py-6 lg:text-[26px]"
        >
          서비스 바로가기
          <span aria-hidden>→</span>
        </a>
        {hero && (
          <a href="#values" className="rounded-2xl px-5 py-2 text-center text-[15px] font-bold text-sub underline-offset-4 hover:underline">
            무엇이 달라지나요
          </a>
        )}
      </div>
      <figure className={`flex shrink-0 flex-col items-center rounded-3xl bg-white px-3 pt-3 pb-4 ring-1 ring-[#d6e6fb] ${shadow}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- QR 모듈이 흐려지지 않게 원본 PNG를 정수 배율로 그대로 쓴다 */}
        <img
          src="/landing/qr-service.png"
          alt="산타크로스 서비스 바로가기 QR 코드"
          width={1312}
          height={1312}
          loading={hero ? "eager" : "lazy"}
          className="qr block h-[164px] w-[164px] lg:h-[205px] lg:w-[205px]"
        />
        <figcaption className="mt-1 text-center">
          <strong className="block text-lg font-extrabold text-ink">QR로 바로가기</strong>
          <span className="mt-0.5 block max-w-[190px] text-[13px] leading-snug text-sub">휴대폰 카메라로 찍으면 서비스가 열려요</span>
        </figcaption>
      </figure>
    </div>
  );
}

const mystery = (
  <div className="ice relative mx-auto grid aspect-square w-full max-w-md place-items-center rounded-[40px]">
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
      <p className="text-sm font-semibold text-[#a6d9ff]">트리 약속 카드 · 예시</p>
      <p className="mt-1 text-xl font-bold">🎄 별빛광장 크리스마스트리</p>
      <p className="mt-2 text-[15px] text-white/75">오늘 오후 7:00 · 트리 왼쪽 빨간 우체통 앞</p>
      <p className="mt-3 inline-block rounded-full bg-white/10 px-3 py-1.5 text-[15px] font-semibold">🧤 빨간 장갑 27</p>
    </div>
  </div>
);

const bond = (
  <div className="relative mx-auto w-full max-w-md py-6">
    <div className="ice rotate-[-2deg] rounded-[32px] p-6 sm:p-8">
      <p className="font-brand text-2xl font-black text-pine">Merry Christmas</p>
      <p className="mt-3 text-lg leading-snug">
        저는 <b className="text-pine">커피</b>, <b className="text-pine">독서</b>, 홈카페를 좋아해요.
        <br />
        우리, 취향이 꽤 비슷하네요!
      </p>
      <p className="mt-3 text-right font-semibold text-sub">From. 별</p>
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
      <header className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-y-2 px-5 py-3 sm:px-6 sm:py-5">
        <a href="/landing" className="font-brand text-2xl font-black text-pine">
          Santa<span className="text-ink">Cross</span>
        </a>
        <nav aria-label="목차" className="order-last w-full lg:order-none lg:w-auto">
          <ul className="flex gap-1 overflow-x-auto lg:gap-2">
            {TOC.map(({ href, label }) => (
              <li key={href} className="shrink-0">
                <a href={href} className="block rounded-full bg-white/75 px-2 py-1.5 text-[13px] font-bold text-pine backdrop-blur transition hover:bg-white lg:px-4 lg:py-2 lg:text-[15px]">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <a href="/" className="flex items-center gap-1.5 rounded-full bg-ink px-5 py-3 text-[17px] font-extrabold text-white shadow-[0_10px_26px_#18213059] ring-4 ring-white/70 transition hover:bg-santa sm:px-8 sm:py-4 sm:text-xl">
          서비스 바로가기
          <span aria-hidden>→</span>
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
        <div className="intro relative mx-auto grid max-w-6xl justify-items-center gap-y-5 px-5 pt-32 text-center lg:grid-cols-[1.1fr_0.9fr] lg:justify-items-start lg:gap-x-10 lg:gap-y-6 lg:px-6 lg:pt-40 lg:pb-24 lg:text-left">
          <div>
            <Eyebrow className="text-pine">CHRISTMAS × SOLO</Eyebrow>
            <h1 className="mt-2 text-[clamp(30px,8vw,56px)] font-extrabold leading-[1.2] tracking-tight lg:mt-4">
              혼자인 크리스마스,
              <br />
              집 대신 트리 앞으로
            </h1>
          </div>
          <div className="stage flex flex-col items-center lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:self-center lg:justify-self-center">
            <div className="invite mb-6 text-center lg:mb-8">
              <p className="font-brand text-sm font-black text-santa lg:text-lg">Merry Christmas</p>
              <p className="mt-1 text-xs text-sub lg:text-sm">To. 혼자 온 당신에게</p>
              <p className="my-1 font-bold leading-snug lg:text-xl">
                오늘 저녁 7시,
                <br />
                별빛광장 트리 앞에서 만나요.
              </p>
              <p className="text-xs text-sub lg:text-sm">From. 같은 1만 원대 산타</p>
            </div>
            <i className="santa" aria-hidden="true" />
          </div>
          <p className="max-w-md text-[15px] leading-relaxed text-[#344863] text-pretty lg:text-lg">
            혼자라서 집에만 있던 크리스마스였다면, 올해는 선물 하나 들고 나가 보세요. 트리 앞에는 같은 마음으로 나온 또 다른 솔로가, 뭐가 들었는지 모를
            선물을 들고 기다리고 있어요.
          </p>
          <section aria-labelledby="core-values" className="w-full max-w-md">
            <h2 id="core-values" className="text-[15px] font-extrabold text-pine lg:text-base">
              산타크로스가 중요하게 생각하는 핵심 가치 3가지
            </h2>
            <ol className="mt-3 grid grid-cols-3 gap-2 lg:gap-3">
              {VALUES.map(({ id, no, name, emoji, label }) => (
                <li key={id}>
                  <a href={`#${id}`} className={`flex h-full flex-col items-center rounded-2xl bg-white/85 px-2 pt-3 pb-3.5 text-center backdrop-blur transition hover:bg-white ${shadow}`}>
                    <span aria-hidden className="text-2xl leading-none">{emoji}</span>
                    <span className="mt-2 font-brand text-xs font-extrabold text-santa">{no}</span>
                    <strong className="text-xl font-extrabold leading-tight">{name}</strong>
                    <span className="mt-1 text-[13px] leading-snug text-sub">{label}</span>
                  </a>
                </li>
              ))}
            </ol>
          </section>
          <div className="actions row-start-4 w-full max-w-md lg:col-start-1 lg:max-w-xl">
            <GoPair hero />
          </div>
        </div>
      </section>

      <section id="values" className="mx-auto max-w-6xl scroll-mt-10 px-6 py-20 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow className="text-pine">3 CORE VALUES · 핵심 가치</Eyebrow>
          <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[44px]">
            선물 하나로 생기는
            <br />
            크리스마스의 세 가지
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-sub">
            산타크로스(SantaCross)는 선물을 주고받는 데서 멈추지 않아요. 혼자 보내던 크리스마스에 상자를 여는 설렘, 집을 나설 이유, 새로운 인연의
            가능성을 만들어요.
          </p>
        </div>

        <div className="mt-16 flex flex-col gap-24 lg:mt-24 lg:gap-32">
          <Value
            id={VALUES[0].id}
            no="01"
            tag="설렘"
            tone="text-santa"
            title={<>뭐가 들었을까?<br />받는 순간까지 비밀이에요</>}
            body="상대의 선물은 포장된 채로만 보여요. 아는 건 ‘1만 원대’라는 가격대 하나뿐. 약속을 잡고 트리로 가는 내내 상자 속을 상상하게 돼요. 내가 준비한 선물도 상대에게는 똑같이 비밀이에요."
            points={["정확한 금액은 숨기고 ‘1만 원대’처럼 가격대만 표시해요", "‘수령 확인하고 열기’를 누르면 내가 받은 선물이 보여요", "두 사람 모두 수령을 확인하면 교환이 끝나요"]}
            visual={mystery}
          />
          <Value
            flip
            id={VALUES[1].id}
            no="02"
            tag="외출"
            tone="text-pine"
            title={<>올해는 집 대신,<br />트리 앞에 서 있어요</>}
            body="혼자서는 좀처럼 가지 않던 크리스마스트리 명소가 약속 장소가 돼요. 기다리는 사람이 있으니 혼자 나서는 걸음이 어색하지 않고, 가는 길의 불빛과 거리까지 내 크리스마스가 돼요."
            points={["전국 지도에서 트리를 열고 ‘내 선물’에 등록한 선물을 골라요", "방문 시간을 정하고 선물을 놓으면 교환을 신청할 수 있어요", "시간이 맞지 않으면 다른 시간대를 제안해 보세요"]}
            visual={outing}
          />
          <Value
            id={VALUES[2].id}
            no="03"
            tag="인연"
            tone="text-santa"
            title={<>교환이 끝난 자리에서<br />인연이 시작될지도 몰라요</>}
            body="선물만 건네고 돌아서지 않아도 돼요. 취향이 통하는 사람을 먼저 골라 만났으니, 트리 앞에서 건넬 첫마디가 이미 있어요. “저도 커피랑 책을 좋아해요.” 그다음 이야기는 두 사람의 몫이에요."
            points={["대면 목록과 비대면 교환에서 관심사가 비슷한 산타부터 보여요", "‘아이폰’과 ‘애플’처럼 말이 달라도 AI가 같은 취향으로 이어 줘요", "겹치는 관심사는 색으로 강조해요"]}
            visual={bond}
          />
        </div>
      </section>

      <section id="keywords" className="bg-linear-to-b from-[#eaf4ff] to-[#d3edff] py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow className="text-santa">TWO KEYWORDS</Eyebrow>
          <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[40px]">
            크리스마스에 솔로끼리
            <br />
            서로의 산타가 돼요
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-sub">
            크리스마스트리와 엽서가 혼자 연말을 보내는 두 사람을 이어 줘요.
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
              <p className="mt-2 text-[15px] text-sub">혼자 온 두 사람이 서로의 산타가 돼요</p>
              <ul className="mt-5 flex flex-col gap-3">
                {SOLO.map((f, i) => <Feature key={f.title} {...f} index={i} tone="pine" />)}
              </ul>
            </div>
          </div>
          <div id="ai" className="mt-10 scroll-mt-10 rounded-[32px] bg-ink p-7 text-white sm:p-10">
            <Eyebrow className="text-[#a6d9ff]">POWERED BY GEMINI API</Eyebrow>
            <h3 className="mt-3 text-2xl font-extrabold leading-snug sm:text-[32px]">
              글자가 달라도 같은 취향,
              <br />
              Gemini가 찾아 줘요
            </h3>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-white/70">
              글자만 비교하면 ‘아이폰’과 ‘애플’은 남남이에요. 직접 적은 관심사는 서버가 Gemini API에 연관 낱말을 물어, 말이 달라도 취향이 통하는 산타를 이어 줘요.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3 text-[15px] font-bold">
              <span className="rounded-full bg-white px-4 py-2 text-ink">내 관심사 · 아이폰</span>
              <span aria-hidden className="text-[#a6d9ff]">→</span>
              <span className="rounded-full bg-santa px-4 py-2">Gemini 연관 낱말 · 애플, 스마트폰</span>
              <span aria-hidden className="text-[#a6d9ff]">→</span>
              <span className="rounded-full bg-white px-4 py-2 text-ink">상대 관심사 · 애플</span>
              <span aria-hidden className="text-[#a6d9ff]">=</span>
              <span className="rounded-full bg-white/12 px-4 py-2 ring-1 ring-white/25">비슷한 관심사</span>
            </div>
            <ul className="mt-8 grid gap-4 sm:grid-cols-3">
              {AI_POINTS.map(({ title, body }) => (
                <li key={title} className="rounded-3xl bg-white/8 p-5 ring-1 ring-white/10">
                  <h4 className="text-[17px] font-bold">{title}</h4>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/70">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="evening" className="bg-ink py-20 text-white lg:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow className="text-[#a6d9ff]">ONE EVENING</Eyebrow>
          <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[40px]">
            혼자 보내던 저녁이
            <br />
            이렇게 달라져요
          </h2>
          <p className="mt-5 text-lg text-white/65">세 가지가 하루 저녁에 이어지는 모습을 예시로 그려 봤어요.</p>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EVENING.map(({ time, value, title, body }) => (
              <li key={title} className="flex flex-col rounded-3xl bg-white/8 p-6 ring-1 ring-white/10">
                <div className="flex items-center justify-between">
                  <span className="font-brand text-lg font-black text-[#a6d9ff]">{time}</span>
                  <span className="rounded-full bg-white/12 px-3 py-1 text-sm font-bold">{value}</span>
                </div>
                <h3 className="mt-5 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-white/70">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <Eyebrow className="text-pine">HOW IT WORKS</Eyebrow>
        <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[40px]">선물 등록부터 수령까지 네 걸음</h2>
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

      <section id="business" className="bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow className="text-santa">BUSINESS MODEL</Eyebrow>
          <h2 className="mt-3 text-3xl font-extrabold leading-snug sm:text-[40px]">
            만남은 솔로에게,
            <br />
            방문과 소비는 지역 상권에게
          </h2>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-sub">
            산타크로스는 혼자 보내는 크리스마스를 특별한 만남으로 잇고, 그 만남을 지역 상권의 방문과 소비로 이어요. 크리스마스 마켓과 오프라인 행사 운영사, 브랜드가 비용을 내고 사용자는 무료로 쓰는 B2B2C 체험형 이벤트 플랫폼을 계획하고 있어요.
          </p>

          <div className={`mt-12 overflow-hidden rounded-3xl bg-[#f1f7ff] ${shadow}`}>
            <div className="hidden grid-cols-3 gap-4 bg-ink px-6 py-4 text-[15px] font-bold text-white sm:grid">
              <span>지금 구현된 기능</span>
              <span>사용자가 얻는 것</span>
              <span>기업이 얻는 것</span>
            </div>
            <ul>
              {BM_VALUES.map(({ feature, user, biz }) => (
                <li key={feature} className="grid gap-1 border-t border-white px-6 py-4 text-[15px] sm:grid-cols-3 sm:gap-4">
                  <strong className="font-bold">{feature}</strong>
                  <span className="text-sub">{user}</span>
                  <span className="font-bold text-santa">{biz}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <article className={`flex flex-col rounded-3xl bg-linear-to-b from-[#eaf4ff] to-[#d3edff] p-7 ${shadow}`}>
              <p className="font-brand text-sm font-extrabold text-santa">수익 모델 1 · 핵심</p>
              <h3 className="mt-1 text-2xl font-extrabold">🎄 브랜드 제휴 트리</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-sub">
                백화점, 복합 쇼핑몰, 카페, 크리스마스 마켓 운영사가 자기 공간에 공식 트리를 열어요. 기업은 방문과 참여를 부르는 이벤트를 사고, 사용자는 무료로 써요.
              </p>
              <ul className="mt-5 flex flex-col gap-2">
                {BM_TREE.map((line) => (
                  <li key={line} className="flex gap-3 text-[15px] font-medium">
                    <span className="text-santa">✓</span>
                    {line}
                  </li>
                ))}
              </ul>
              <ul className="mt-6 grid gap-3 sm:grid-cols-3">
                {BM_PLANS.map(({ name, price, body }) => (
                  <li key={name} className="rounded-2xl bg-white p-4">
                    <p className="font-brand text-sm font-extrabold text-pine">{name}</p>
                    <p className="mt-1 text-xl font-extrabold">{price}</p>
                    <p className="mt-2 text-[13px] leading-snug text-sub">{body}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] text-sub">가격은 검증하려는 가설이에요. 실제 계약 단가가 아니에요.</p>
            </article>

            <article className={`flex flex-col rounded-3xl bg-linear-to-b from-[#eaf4ff] to-[#d3edff] p-7 ${shadow}`}>
              <p className="font-brand text-sm font-extrabold text-pine">수익 모델 2 · 확장</p>
              <h3 className="mt-1 text-2xl font-extrabold">🎁 브랜드와 함께하는 선물 추천</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-sub">
                “교환하고 싶은데 무슨 선물을 사야 하지?” 선물을 고민하는 순간에 브랜드와 협업한 상품을 관심사에 맞춰 추천해요. 사용자가 구매하면 판매자에게서 제휴 수수료를 받아요.
              </p>
              <ul className="mt-5 flex flex-col gap-3">
                {BM_GIFTS.map(({ interest, gift }) => (
                  <li key={interest} className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                    <span className="rounded-full bg-white px-4 py-2">{interest}</span>
                    <span aria-hidden className="text-santa">→</span>
                    <span className="rounded-full bg-santa px-4 py-2 text-white">{gift}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-[15px] leading-relaxed text-sub">
                크리스마스 마켓 안의 상품을 이으면 행사 운영사와 입점 상인 모두에게 제휴할 이유가 생겨요.
              </p>
            </article>
          </div>
          <p className="mt-8 text-sm leading-relaxed text-[#5b708e]">
            사업 모델은 계획이에요. 제휴 트리, 쿠폰, 참여 통계, 상품 추천은 아직 데모에 없어요.
          </p>
        </div>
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
          <div className="mx-auto mt-8 max-w-xl text-left">
            <GoPair />
          </div>
          <p className="mx-auto mt-8 max-w-md text-sm leading-relaxed text-[#5b708e]">
            시연용 데모예요. 예시 산타와 선물이 함께 보이고, 교환 약속과 수령은 한 브라우저에서 두 역할을 바꿔 가며 시연해요. 실제 배송과 위치 매칭은 연결되어 있지 않아요.
          </p>
        </div>
      </section>
    </main>
  );
}
