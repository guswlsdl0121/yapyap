import { describe, it, expect } from "vitest";
import { z } from "zod";
import { encodeShare, decodeShare } from "./share";

const Schema = z.object({ name: z.string(), score: z.number() });

describe("share link", () => {
  it("한글 포함 데이터가 왕복 인코딩된다", () => {
    const data = { name: "이현 🎄", score: 88 };
    expect(decodeShare(encodeShare(data), Schema)).toEqual(data);
  });
  it("URL에 안전한 문자만 쓴다", () => {
    expect(encodeShare({ name: "????>>>", score: 1 })).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it("빈 값, 깨진 토큰, 스키마 불일치는 null", () => {
    expect(decodeShare("", Schema)).toBeNull();
    expect(decodeShare(null, Schema)).toBeNull();
    expect(decodeShare("%%%not-base64", Schema)).toBeNull();
    expect(decodeShare(encodeShare({ name: 1 }), Schema)).toBeNull();
  });
});
