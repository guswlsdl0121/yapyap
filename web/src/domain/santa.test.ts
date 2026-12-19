import { describe, expect, it } from "vitest";
import spots from "../gps/spots.json";
import regional from "../gps/regional.json";
import {
  places, spotVisitDates, suggestedTopics, maxInterests,
  santaProfile, santaPublicProfile, santaGift, treeGiftCard, canApplyAtTree, canPlaceGift, santaPlacement, canSendGift, receivedGift, visitTimes, validVisit, bySharedInterests, proposalTimes, santaInterests,
} from "./santa";

const profile = { name: " 별 ", age: "20대", shareAge: true, gender: "여성", tags: ["커피"] };
describe("브라우저 산타 프로필", () => {
  it("프로필에 표시된 13개 관심사 중 최대 3개를 선택할 수 있다", () => {
    expect(suggestedTopics).toEqual([
      "커피", "독서", "홈카페", "디저트", "베이킹", "향기", "캠핑",
      "인테리어", "패션", "뜨개질", "산책", "여행", "사진",
    ]);
    expect(maxInterests).toBe(3);
    expect(santaInterests(suggestedTopics)).toEqual(["커피", "독서", "홈카페"]);
  });
  it("브라우저에서 받은 ID를 유지하고 닉네임만 있어도 된다", () => {
    const first = santaProfile({name: "산타"}, "device")!;
    expect(first).toMatchObject({id:"device", name:"산타", tags:[], shareAge:false});
    expect(santaProfile(profile, first.id)).toEqual({...profile, name:"별", id:first.id});
  });
  it("8자까지 받고 알려지지 않은 선택값과 중복을 무시한다", () => {
    expect(santaProfile({name:"a".repeat(8), age:"0대", gender:"?", shareAge:true,
      tags:["커피","커피","<script>"]}, "key")).toMatchObject({
        age:"", gender:"", tags:["커피"], shareAge:false,
      });
  });
  it("빈 이름, 긴 이름, 잘못된 프로필과 빈 ID는 거절한다", () => {
    for (const data of [null, {}, {name:"  "}, {name:"a".repeat(9)}])
      expect(santaProfile(data,"key")).toBeNull();
    expect(santaProfile(profile, "")).toBeNull();
  });
  it("공개에 동의해도 ID와 성별은 제외한다", () => {
    expect(santaPublicProfile(santaProfile(profile, "key"))).toEqual({
      name:"별", tags:["커피"], ageBand:"20대",
    });
  });
  it("미동의 또는 연령대가 비어 있으면 공개하지 않는다", () => {
    for (const data of [{shareAge:false}, {age:""}])
      expect(santaPublicProfile(santaProfile({...profile,...data},"key"))).not.toHaveProperty("ageBand");
  });
  it("프로필이 없을 때는 공개하지 않는다", () => {
    expect(santaPublicProfile(null)).toBeNull();
  });
});

const gift = { mode:"real", image:1, title:"눈꽃 머그", amount:12300, place:0 };
describe("선물 등록", () => {
  it("선물 등록과 위치 배치는 별개다", () => {
    expect(santaGift({...gift,title:" 눈꽃 머그 "})).toEqual({
      title:gift.title, image:1, mode:"real", amount:12300,
    });
    expect(santaGift({...gift,place:undefined})).toBeTruthy();
    expect(santaGift({...gift,mode:"digital"})).not.toHaveProperty("place");
  });
  it("금액, 종류, 이름의 양 끝을 허용한다", () => {
    for (const amount of [1,9_999_999])
      expect(santaGift({...gift,image:8,place:2,title:"가".repeat(20),amount})).toBeTruthy();
  });
  it("아홉 종류에 없는 선물은 마지막 종류 기타(9)로 등록한다", () => {
    expect(santaGift({...gift,image:9})).toEqual({title:gift.title, image:9, mode:"real", amount:12300});
    expect(santaGift({...gift,image:9,mode:"digital"})?.image).toBe(9);
  });
  it("부정확한 종류·금액·상품명은 등록하지 않는다", () => {
    for (const data of [{amount:0},{amount:1.5},
      {amount:10_000_000},{image:10},{image:-1},{image:8.5},{image:"9"},{title:" "},{title:"가".repeat(21)},{mode:"unknown"}])
      expect(santaGift({...gift,...data})).toBeNull();
    expect(santaGift(null)).toBeNull();
  });
});

const product = {...gift, id:"peer", peer:0};
const prepared = {mode:"real", peer:null, band:"1만 원대"};
describe("전국 명소별 대면 트리", () => {
  it("기존 세 트리의 번호와 마감 시각을 보존한다", () => {
    expect(places.slice(0, 3).map(p => [p.name, p.closing])).toEqual([
      ["별빛광장 크리스마스트리", 22], ["경의선숲길 트리", 21], ["책거리 트리", 20],
    ]);
  });
  it("명소 이름과 좌표가 모두 같은 항목만 합치고 원본 순서를 유지한다", () => {
    const keys = [...spots, ...regional].map(p => [p.name, p.lat, p.lng].join("|"));
    expect(places.slice(3).map(p => [p.name, p.lat, p.lng].join("|"))).toEqual([...new Set(keys)]);
    expect(places.slice(3).every(p => p.address === "전국 명소 · 시연 마감 22시" &&
      p.closing === 22 && p.spot === "트리 정면에서 만나요")).toBe(true);
  });
  it("전국 명소에 놓은 선물은 해당 트리에서만 보이고 다른 트리에서도 신청할 수 있다", () => {
    const place = places.length - 1;
    const card = treeGiftCard({ ...product, place }, place);
    expect(card?.place).toBe(place);
    expect(treeGiftCard({ ...product, place }, 3)).toBeNull();
    expect(canApplyAtTree({mode:"real", peer:null, band:"1만 원대", place:3}, card)).toBe(true);
  });
  it("전국 명소는 시연 마감 직전 21:50까지 방문을 등록할 수 있다", () => {
    for (const place of [3, places.length - 1]) {
      const visit = { place, day:"today", start:"21:40", end:"21:50" };
      expect(visitTimes("tomorrow", place).at(-1)).toBe("21:50");
      expect(santaPlacement(prepared, place, visit)).toEqual(visit);
      expect(santaPlacement(prepared, place, { ...visit, end:"22:00" })).toBeNull();
    }
  });
});

describe("대면 트리 카드", () => {
  it("공개 가능한 정보만 반환한다", () => {
    expect(treeGiftCard(product,0)).toEqual({id:"peer",peer:0,mode:"real",
      band:"1만 원대",place:0});
  });
  it("다른 트리, 미등록, 비대면 선물을 제외한다", () => {
    expect(treeGiftCard(product,1)).toBeNull();
    expect(treeGiftCard({...product,place:undefined},0)).toBeNull();
    expect(treeGiftCard({...product,mode:"digital"},0)).toBeNull();
  });
  it("잘못된 데이터나 장소에 카드를 만들지 않는다", () => {
    expect(treeGiftCard(null,0)).toBeNull();
    expect(treeGiftCard({...product,place:places.length},places.length)).toBeNull();
  });
  it("같은 트리에 놓은 같은 가격대의 내 선물로 신청한다", () => {
    const mine = {mode:"real",peer:null,band:"1만 원대",place:0};
    expect(canApplyAtTree(mine,treeGiftCard(product,0))).toBe(true);
  });
  it("다른 트리에 놓은 내 선물로도 신청한다", () => {
    const mine = {mode:"real",peer:null,band:"1만 원대",place:2};
    expect(canApplyAtTree(mine,treeGiftCard(product,0))).toBe(true);
  });
  it("트리에 놓지 않은 내 선물로는 신청할 수 없다", () => {
    const mine = {mode:"real",peer:null,band:"1만 원대"};
    expect(canApplyAtTree(mine,treeGiftCard(product,0))).toBe(false);
    expect(canApplyAtTree({...mine,place:places.length},treeGiftCard(product,0))).toBe(false);
  });
  it("9,999원과 10,000원은 교환할 수 없다", () => {
    const mine = treeGiftCard({...product,id:"me",peer:null,amount:9999},0);
    expect(canApplyAtTree(mine,treeGiftCard({...product,amount:10000},0))).toBe(false);
  });
  it("자기 선물, 비대면, 미등록, 잘못된 정보로 신청할 수 없다", () => {
    const other = treeGiftCard(product,0)!;
    const mine = {...other,id:"me",peer:null};
    expect(canApplyAtTree(mine,mine)).toBe(false);
    expect(canApplyAtTree({...mine,mode:"digital"},other)).toBe(false);
    expect(canApplyAtTree(mine,{...other,place:-1})).toBe(false);
    expect(canApplyAtTree(null,other)).toBe(false);
    expect(canApplyAtTree(mine,null)).toBe(false);
  });
});

describe("내 선물에서 준비하고 트리에서 놓기", () => {
  const mine = {mode:"real", peer:null, band:"1만 원대"};
  it("준비해 둔 대면 선물을 선택한 트리에 놓는다", () => {
    expect(canPlaceGift(mine, 1)).toBe(true);
  });
  it("첫 트리와 마지막 트리까지 허용하고 잘못된 장소를 거절한다", () => {
    expect(canPlaceGift(mine, 0)).toBe(true);
    expect(canPlaceGift(mine, 2)).toBe(true);
    expect(canPlaceGift(mine, 3)).toBe(true);
    expect(canPlaceGift(mine, places.length - 1)).toBe(true);
    expect(canPlaceGift(mine, -1)).toBe(false);
    expect(canPlaceGift(mine, places.length)).toBe(false);
  });
  it("중복 배치와 다른 사람의 선물, 비대면 선물은 거절한다", () => {
    expect(canPlaceGift({...mine, place:0}, 1)).toBe(false);
    expect(canPlaceGift({...mine, place:0}, 0)).toBe(false);
    expect(canPlaceGift({...mine, peer:0}, 0)).toBe(false);
    expect(canPlaceGift({...mine, mode:"digital"}, 0)).toBe(false);
    expect(canPlaceGift(null, 0)).toBe(false);
  });
});

describe("내 선물 등록과 방문 시간 확정", () => {
  const input = {mode:"real", title:" 드립백 ", amount:11200, image:0};
  const visit = {day:"today", start:"18:00", end:"19:00", place:1};
  it("트리 없이 대면 선물을 등록하고, 장소와 방문 정보가 넘어와도 저장하지 않는다", () => {
    const expected = {...input, title:"드립백"};
    expect(santaGift(input)).toEqual(expected);
    expect(santaGift({...input, ...visit, visit})).toEqual(expected);
    expect(treeGiftCard({...santaGift(input), peer:null, id:"gift-1"}, 1)).toBeNull();
  });
  it("트리에 놓을 때만 선택한 트리의 방문 시간대가 필요하다", () => {
    expect(santaPlacement(prepared, 1, {...visit, title:"비밀"})).toEqual(visit);
    expect(santaPlacement(prepared, 1, null)).toBeNull();
    expect(santaPlacement(prepared, 1, {...visit, place:undefined})).toBeNull();
    expect(santaPlacement(prepared, places.length, {...visit, place:places.length})).toBeNull();
    expect(santaPlacement(prepared, 1, {...visit, start:"", end:""})).toBeNull();
    expect(santaPlacement(prepared, 0, visit)).toBeNull();
  });
  it("마감 정각과 뒤집힌 시간대는 거절하고 마감 직전은 받는다", () => {
    expect(santaPlacement(prepared, 1, {...visit, end:"21:00"})).toBeNull();
    expect(santaPlacement(prepared, 1, {...visit, start:"19:00", end:"18:00"})).toBeNull();
    expect(santaPlacement(prepared, 1, {...visit, end:"20:50"})).not.toBeNull();
  });
  it("비대면 선물은 트리 없이 등록하고 트리에 배치할 수 없다", () => {
    const digital = {...input, mode:"digital"};
    expect(santaGift(digital)).toEqual({...digital, title:"드립백"});
    expect(santaGift({...digital, ...visit})).toEqual(santaGift(digital));
    expect(santaPlacement({...prepared, mode:"digital"}, 1, visit)).toBeNull();
  });
  it("선물 정보가 잘못되면 트리가 있어도 등록하지 않는다", () => {
    expect(santaGift({...input, title:" ", ...visit})).toBeNull();
    expect(santaGift({...input, amount:0, ...visit})).toBeNull();
  });
  it("배치 확정 시 다른 사람의 선물이나 이미 놓은 선물은 거절한다", () => {
    expect(santaPlacement(null, 1, visit)).toBeNull();
    expect(santaPlacement({...prepared, peer:0}, 1, visit)).toBeNull();
    expect(santaPlacement({...prepared, place:0}, 1, visit)).toBeNull();
    expect(santaPlacement({...prepared, place:1}, 1, visit)).toBeNull();
  });
});

describe("서버에 연결한 트리의 방문 날짜", () => {
  const now = Date.parse("2026-12-19T18:00:00+09:00");
  const slot = {place:3, date:"2026-12-19", start:"18:10", end:"19:00"};
  it("한국 시간 오늘부터 30일 뒤까지 제공한다", () => {
    const dates = spotVisitDates(now);
    expect(dates).toHaveLength(31);
    expect(dates[0]).toBe("2026-12-19");
    expect(dates.at(-1)).toBe("2027-01-18");
    expect(spotVisitDates(Date.parse("2026-12-19T15:00:00Z"))[0]).toBe("2026-12-20");
    expect(spotVisitDates(NaN)).toEqual([]);
    expect(spotVisitDates(Number.MAX_VALUE)).toEqual([]);
  });
  it("오늘은 시연 기준과 실제 현재 시각을 모두 지난 시간만 고른다", () => {
    expect(visitTimes("today", 3, now)[0]).toBe("18:10");
    expect(visitTimes("today", 3, NaN)).toEqual([]);
    expect(validVisit({...slot,day:"today"},now)).toBe(true);
    expect(santaPlacement(prepared,3,slot,now)).toEqual({...slot,day:"today"});
    expect(santaPlacement(prepared,3,{...slot,start:"18:00"},now)).toBeNull();
    expect(santaPlacement(prepared,3,{...slot,end:"22:00"},now)).toBeNull();
  });
  it("다음 날과 30일째의 오전 방문은 허용하고 범위 밖과 잘못된 날짜는 거절한다", () => {
    const visit = {...slot,start:"10:00"};
    expect(santaPlacement(prepared,3,{...visit,date:"2026-12-20"},now)?.day).toBe("tomorrow");
    expect(santaPlacement(prepared,3,{...visit,date:"2027-01-18"},now)?.day).toBe("2027-01-18");
    for (const date of ["2026-12-18","2027-01-19","2026-12-32",null]) {
      expect(santaPlacement(prepared,3,{...visit,date},now)).toBeNull();
    }
  });
});

describe("신청할 선물 고르기", () => {
  const mine = {peer:null, mode:"digital", band:"1만 원대"};
  const peer = {...mine, peer:0};
  it("상대를 선택한 뒤 같은 가격대의 선물로 신청한다", () => {
    expect(canSendGift(mine,peer)).toBe(true);
  });
  it("가격대 경계와 교환 방식이 달라지면 신청할 수 없다", () => {
    expect(canSendGift({...mine,band:"1만 원 미만"},peer)).toBe(false);
    expect(canSendGift({...mine,mode:"real"},peer)).toBe(false);
  });
  it("잘못된 선물이나 자기 선물을 고를 수 없다", () => {
    expect(canSendGift(mine,mine)).toBe(false);
    expect(canSendGift(null,peer)).toBe(false);
    expect(canSendGift(peer,mine)).toBe(false);
    expect(canSendGift(mine,null)).toBe(false);
  });
});

describe("수령한 본인에게만 상품 공개", () => {
  const offer = {status:"agreed", mine:"me", theirs:"peer", received:[true,false]};
  const sent = {...product, id:"me", peer:null, title:"나의 선물"};
  it("내가 수령한 즉시 대면·비대면 모두 상품을 보여 준다", () => {
    for (const mode of ["real","digital"]) {
      expect(receivedGift(offer,0,{...product,mode})).toEqual({
        title:product.title, image:1, kind:"머그컵",
      });
      expect(receivedGift(offer,1,{...sent,mode})).toBeNull();
    }
  });
  it("기타 종류로 등록한 선물은 종류 이름을 기타로 보여 준다", () => {
    expect(receivedGift(offer,0,{...product,image:9})).toEqual({title:product.title, image:9, kind:"기타"});
    expect(receivedGift(offer,0,{...product,image:10})).toBeNull();
  });
  it("상대만 수령했거나 둘 다 수령한 경우 각 역할에 맞는 상품을 보여 준다", () => {
    const first = {...offer,received:[false,true]};
    expect(receivedGift(first,0,product)).toBeNull();
    expect(receivedGift(first,1,sent)?.title).toBe(sent.title);
    const done = {...offer,status:"done",received:[true,true]};
    expect(receivedGift(done,0,product)?.title).toBe(product.title);
    expect(receivedGift(done,1,sent)?.title).toBe(sent.title);
  });
  it("수락, 과거 개봉 기록, 배송만으로 공개하지 않는다", () => {
    const old = {...offer, received:[false,false], opened:[true,true], delivery:[true,true]};
    expect(receivedGift(old,0,product)).toBeNull();
    expect(receivedGift({...offer,status:"pending"},0,product)).toBeNull();
  });
  it("역할 또는 상품이 다르거나 데이터가 깨지면 비공개다", () => {
    expect(receivedGift(offer,2,product)).toBeNull();
    expect(receivedGift(offer,0,sent)).toBeNull();
    expect(receivedGift(offer,0,null)).toBeNull();
    expect(receivedGift(null,0,product)).toBeNull();
    expect(receivedGift({...offer,received:["true",false]},0,product)).toBeNull();
  });
});

describe("트리에 놓을 때 방문 시간을 정한다", () => {
  it("오늘은 시연 시각 이후부터 마감 전에만 10분 간격으로 고른다", () => {
    expect(visitTimes("today",0).slice(0,2)).toEqual(["18:00","18:10"]);
    expect(visitTimes("today",0).at(-1)).toBe("21:50");
  });
  it("내일 첫 시각과 각 트리의 마지막 시각을 포함한다", () => {
    expect(visitTimes("tomorrow",1)[0]).toBe("10:00");
    expect(visitTimes("tomorrow",1).at(-1)).toBe("20:50");
    expect(visitTimes("today",2).at(-1)).toBe("19:50");
  });
  it("잘못된 날과 위치는 후보가 없다", () => {
    expect(visitTimes("yesterday",1)).toEqual([]);
    expect(visitTimes("today",places.length)).toEqual([]);
  });
  const slot = {day:"today",place:2,start:"18:00",end:"19:00"};
  it("마감 전에 방문할 수 있다", () => expect(validVisit(slot)).toBe(true));
  it("최소 10분과 같은 시각을 구분한다", () => {
    expect(validVisit({...slot,end:"18:10"})).toBe(true);
    expect(validVisit({...slot,end:"18:00"})).toBe(false);
  });
  it("역순, 마감 정각, 잘못된 시각을 거절한다", () => {
    for (const end of ["20:00","17:50","18:05","오후"])
      expect(validVisit({...slot,end})).toBe(false);
    expect(validVisit(null)).toBe(false);
  });
});

describe("공통 관심사가 많은 상대부터", () => {
  const items = [{peer:0},{peer:1},{peer:2},{peer:3}];
  const people = [{tags:["향기"]},{tags:["커피"]},{tags:["커피","독서"]},{tags:["독서"]}];
  it("내림차순으로 표시하며 동점과 공통점 없는 상대를 보존한다", () => {
    expect(bySharedInterests(items,people,["독서","커피"]).map(g=>g.peer)).toEqual([2,1,3,0]);
    expect(items[0].peer).toBe(0);
  });
  it("관심사가 비었으면 순서를 유지한다", () => {
    expect(bySharedInterests(items,people,[])).toEqual(items);
  });
  it("잘못된 프로필을 만나도 다른 상대가 남는다", () => {
    expect(bySharedInterests(items,[null,people[1]],["커피"]).map(g=>g.peer)).toEqual([1,0,2,3]);
  });
});

describe("관심사는 직접 입력을 받되 최대 3개다", () => {
  it("기본 관심사와 직접 입력한 관심사를 함께 받는다", () => {
    expect(santaInterests(["커피", " 러닝 ", "#보드게임"])).toEqual(["커피", "러닝", "보드게임"]);
  });
  it("3개까지만 남기고 중복은 한 번만 센다", () => {
    expect(santaInterests(["커피", "커피", "독서", "여행", "사진"])).toEqual(["커피", "독서", "여행"]);
  });
  it("8자까지 받고 9자, 빈 값, 기호가 든 값은 버린다", () => {
    expect(santaInterests(["가".repeat(8)])).toEqual(["가".repeat(8)]);
    expect(santaInterests(["가".repeat(9), "", "  ", "<b>굵게</b>", "a&b", 3, null])).toEqual([]);
  });
  it("배열이 아니면 빈 목록", () => {
    expect(santaInterests("커피")).toEqual([]);
    expect(santaInterests(undefined)).toEqual([]);
  });
  it("프로필에 직접 입력한 관심사가 저장된다", () => {
    expect(santaProfile({name:"산타", tags:["러닝", "커피", "독서", "여행"]}, "id")!.tags).toEqual(["러닝", "커피", "독서"]);
  });
});

describe("관심사가 비슷한 순으로 정렬", () => {
  it("같은 말이 없어도 닮은 관심사가 있는 상대가 앞에 온다", () => {
    const gifts = [{peer:0},{peer:1},{peer:2}];
    const people = [{tags:["캠핑"]},{tags:["디저트"]},{tags:["홈카페"]}];
    expect(bySharedInterests(gifts, people, ["카페"]).map(g=>g.peer)).toEqual([2,1,0]);
  });
  it("AI가 이어 준 말이 닿는 상대가 앞에 온다", () => {
    const gifts = [{peer:0},{peer:1},{peer:2}];
    const people = [{tags:["캠핑"]},{tags:["애플","여행"]},{tags:["독서"]}];
    expect(bySharedInterests(gifts, people, ["아이폰"]).map(g=>g.peer)).toEqual([0,1,2]);
    expect(bySharedInterests(gifts, people, ["아이폰"], {아이폰:["애플"]}).map(g=>g.peer)).toEqual([1,0,2]);
  });
  it("드문 관심사가 겹치는 상대가 흔한 관심사가 겹치는 상대보다 앞에 온다", () => {
    const gifts = [{peer:0},{peer:1},{peer:2}];
    const people = [{tags:["커피","여행"]},{tags:["뜨개질","여행"]},{tags:["커피","음악"]}];
    expect(bySharedInterests(gifts, people, ["커피","뜨개질"]).map(g=>g.peer)[0]).toBe(1);
  });
});

describe("실제 제안 날짜와 트리 운영시간으로 수락 시각 제한", () => {
  const time = {date:"12월 20일",place:2,start:"19:30",end:"20:20"};
  it("제안 범위와 트리 운영 시간에 모두 포함된 시각만 남긴다", () => {
    expect(proposalTimes(time,"12월 19일","12월 20일")).toEqual(["19:30","19:40","19:50"]);
  });
  it("어제 제안한 내일이 오늘로 바뀌면 이미 지난 시각은 제외한다", () => {
    expect(proposalTimes({...time,start:"17:00",end:"18:00"},"12월 20일","12월 21일")).toEqual(["18:00"]);
  });
  it("날이 지난 제안, 역순, 잘못된 시각을 거절한다", () => {
    expect(proposalTimes(time,"12월 21일","12월 22일")).toEqual([]);
    expect(proposalTimes({...time,end:"18:20"},"12월 19일","12월 20일")).toEqual([]);
    expect(proposalTimes({...time,start:"19:42"},"12월 19일","12월 20일")).toEqual([]);
    expect(proposalTimes(null,"12월 19일","12월 20일")).toEqual([]);
  });
});
