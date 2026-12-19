// 비밀값/개인정보 검사. 사용: node scripts/scan-secrets.mjs <폴더> | --staged
import { readdir, readFile } from "node:fs/promises";
import { execSync } from "node:child_process";
import path from "node:path";

const PATTERNS = [
  ["Google API key", /AIza[0-9A-Za-z_-]{35}/],
  ["OpenAI/Anthropic key", /\bsk-(ant-)?[A-Za-z0-9_-]{20,}/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ["Private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["Env assignment", /\b[A-Z_]*(API_KEY|SECRET|TOKEN|PASSWORD)\s*=\s*['"]?[A-Za-z0-9_\-]{12,}/],
  ["휴대폰 번호", /01[016789]-?\d{3,4}-?\d{4}/],
];

const arg = process.argv[2] ?? "history";
let files = [];
if (arg === "--staged") {
  files = execSync("git diff --cached --name-only --diff-filter=ACM", { encoding: "utf8" }).split("\n").filter(Boolean);
} else {
  const walk = async (d) => {
    const entries = await readdir(d, { withFileTypes: true }).catch(() => []);
    const nested = await Promise.all(entries.map((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])));
    return nested.flat();
  };
  files = await walk(arg);
}

const hits = [];
for (const f of files) {
  if (/\.(png|jpe?g|gif|webp|zip|pdf|ico)$/i.test(f) || f.endsWith("scan-secrets.mjs")) continue;
  const text = await readFile(f, "utf8").catch(() => "");
  text.split("\n").forEach((line, i) => {
    for (const [name, re] of PATTERNS) if (re.test(line)) hits.push(`${f}:${i + 1}  [${name}]`);
  });
}
if (hits.length) {
  console.error("✗ 비밀값/개인정보로 보이는 내용이 있어요. 지우거나 *** 로 가린 뒤 다시 실행하세요:\n" + hits.join("\n"));
  process.exit(1);
}
console.log(`✓ 비밀값 검사 통과 (${files.length}개 파일)`);
