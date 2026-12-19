import { defineConfig } from "@playwright/test";

// E2E_BASE_URL defaults to the local dev server. E2E_PROD=1 adds the read-only production spec.
const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";
const prodURL = process.env.E2E_PROD_URL || "https://yapyap-chi.vercel.app";
const phone = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
};

// 첫 방문은 /landing으로 넘어간다(web/proxy.ts). 서비스 화면을 보는 테스트는 소개 페이지를 이미 본 방문자로 시작한다.
const seen = (url: string) => ({
  cookies: [{ name: "santa_landing", value: "1", domain: new URL(url).hostname, path: "/",
    expires: -1, httpOnly: true, secure: false, sameSite: "Lax" as const }],
  origins: [],
});

export default defineConfig({
  testDir: "./e2e",
  testMatch: "*.spec.ts",
  outputDir: "./test-results",
  retries: 0,
  workers: 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "./playwright-report", open: "never" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "mobile", testIgnore: "prod.spec.ts", use: { ...phone, storageState: seen(baseURL) } },
    ...(process.env.E2E_PROD === "1"
      ? [{ name: "prod-readonly", testMatch: "prod.spec.ts", use: { ...phone, baseURL: prodURL, storageState: seen(prodURL) } }]
      : []),
  ],
});
