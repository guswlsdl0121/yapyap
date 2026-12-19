import { describe, expect, it } from "vitest";
import { exchangeCommand } from "./exchange-api";

const id = "71086f83-54ba-4bc7-ac7f-2e59f4796045";
describe("exchangeCommand", () => {
  it("resolves national trees and rejects unknown indices", () => {
    expect(exchangeCommand("GET", ["trees","82"],{})).toMatchObject({op:"tree",data:{spot:"디즈니 스타라이트 빌리지 성수 팝업"}});
    expect(exchangeCommand("GET", ["trees","999999"],{})).toBe(404);
    expect(exchangeCommand("GET", ["gifts","digital"],{})).toMatchObject({op:"digital"});
    expect(exchangeCommand("POST", ["gifts","received"],{})).toBe(405);
  });
  it("validates price, schedule and owner fields", () => {
    const body = { mode:"digital", title:"컵", amount:1, requestId:id };
    const create = (extra: object) => exchangeCommand("POST",["gifts"],{...body,...extra});
    expect(create({})).toMatchObject({op:"gift.create"});
    expect(create({amount:9999999})).toMatchObject({op:"gift.create"});
    expect(create({mode:"real",kind:9})).toMatchObject({op:"gift.create"});
    expect(create({mode:"real",kind:10})).toBe(400);
    expect(create({mode:"real",day:"2026-12-24"})).toBe(400);
    expect(create({amount:0})).toBe(400);
    expect(create({guest:id})).toBe(400);
    expect(create({mode:"real",spot:"A",day:"2026-12-24",start:"10:00",end:"10:00"})).toBe(400);
  });
  it("rejects invalid GPS, arbitrary addresses, roles and malformed identifiers", () => {
    expect(exchangeCommand("POST",["nearby","trees"],{lat:90,lng:180,accuracy:20})).toMatchObject({op:"nearby"});
    expect(exchangeCommand("POST",["nearby","trees"],{lat:91,lng:0})).toBe(400);
    expect(exchangeCommand("POST",["exchanges",id,"delivery"],{address:"주소"})).toBe(400);
    expect(exchangeCommand("POST",["exchanges",id,"confirm"],{side:1})).toBe(400);
    expect(exchangeCommand("PATCH",["gifts",":id"],{title:"test"})).toBe(404);
  });
  it("issues a meeting code without input and verifies only four digits", () => {
    expect(exchangeCommand("POST",["exchanges",id,"code"],{})).toEqual({op:"meet.code",target:id,data:{}});
    expect(exchangeCommand("POST",["exchanges",id,"meet"],{code:"0000"})).toEqual({op:"meet.verify",target:id,data:{code:"0000"}});
    expect(exchangeCommand("POST",["exchanges",id,"meet"],{code:"9999"})).toMatchObject({op:"meet.verify"});
    for (const code of ["123","12345","12a4",1234,""]) expect(exchangeCommand("POST",["exchanges",id,"meet"],{code})).toBe(400);
    expect(exchangeCommand("POST",["exchanges",id,"meet"],{})).toBe(400);
    expect(exchangeCommand("POST",["exchanges",id,"code"],{code:"1234"})).toBe(400);
    expect(exchangeCommand("GET",["exchanges",id,"code"],{})).toBe(405);
  });
  it("validates placement limits and public profile input", () => {
    const set = (x:number) => exchangeCommand("PATCH",["gifts",id,"placement"],{model:"01",x,z:0});
    expect(set(.54)).toMatchObject({op:"placement",target:id});
    expect(set(1.68)).toMatchObject({op:"placement"});
    expect(set(1.69)).toBe(400);
    expect(exchangeCommand("POST",["users"],{name:"가",tags:["<tag>"]})).toBe(400);
    expect(exchangeCommand("PATCH",["users","me"],{})).toBe(400);
  });
});
