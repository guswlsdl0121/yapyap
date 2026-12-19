import { describe, expect, it } from "vitest";
import {
  santaProfile, santaPublicProfile, santaGift, treeGiftCard, canApplyAtTree,
} from "./santa";

const profile = { name: " 별 ", age: "20대", shareAge: true, gender: "여성", tags: ["커피"] };
describe("브라우저 산타 프로필", () => {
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
  it("대면 트리를 유지하고 비대면에서는 제거한다", () => {
    expect(santaGift({...gift,title:" 눈꽃 머그 "})).toEqual(gift);
    expect(santaGift({...gift,mode:"digital"})).not.toHaveProperty("place");
  });
  it("금액, 종류, 장소, 이름의 양 끝을 허용한다", () => {
    for (const amount of [1,9_999_999])
      expect(santaGift({...gift,image:8,place:2,title:"가".repeat(20),amount})).toBeTruthy();
  });
  it("부정확한 장소·종류·금액·상품명은 등록하지 않는다", () => {
    for (const data of [{place:-1},{place:3},{place:undefined},{amount:0},{amount:1.5},
      {amount:10_000_000},{image:9},{title:" "},{title:"가".repeat(21)},{mode:"unknown"}])
      expect(santaGift({...gift,...data})).toBeNull();
    expect(santaGift(null)).toBeNull();
  });
});

const product = {...gift, id:"peer", peer:0};
describe("대면 트리 카드", () => {
  it("공개 가능한 정보만 반환한다", () => {
    expect(treeGiftCard(product,0)).toEqual({id:"peer",peer:0,mode:"real",
      title:gift.title,image:1,kind:"머그컵",band:"1만 원대",place:0});
  });
  it("다른 트리, 미등록, 비대면 선물을 제외한다", () => {
    expect(treeGiftCard(product,1)).toBeNull();
    expect(treeGiftCard({...product,place:undefined},0)).toBeNull();
    expect(treeGiftCard({...product,mode:"digital"},0)).toBeNull();
  });
  it("잘못된 데이터나 장소에 카드를 만들지 않는다", () => {
    expect(treeGiftCard(null,0)).toBeNull();
    expect(treeGiftCard({...product,place:3},3)).toBeNull();
  });
  it("같은 가격대의 타인에게 신청한다", () => {
    const mine = {mode:"real",peer:null,band:"1만 원대"};
    expect(canApplyAtTree(mine,treeGiftCard(product,0))).toBe(true);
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
