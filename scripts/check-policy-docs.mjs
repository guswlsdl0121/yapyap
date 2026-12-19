// web/src/domain 의 export 함수와 docs/POLICY.md 의 `함수이름()` 표기가 서로 빠짐없이 맞는지 검사
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const DOMAIN = "web/src/domain";
const POLICY = "docs/POLICY.md";

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const exported = new Map();
for (const file of await walk(DOMAIN)) {
  if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file) || /\.d\.ts$/.test(file)) continue;
  const src = await readFile(file, "utf8");
  for (const m of src.matchAll(/^export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) exported.set(m[1], file);
}

const policy = await readFile(POLICY, "utf8").catch(() => "");
const documented = new Set([...policy.matchAll(/`([A-Za-z_$][\w$]*)\(\)`/g)].map((m) => m[1]));

const problems = [];
for (const [name, file] of exported) {
  if (!documented.has(name)) problems.push(`${file}: \`${name}()\` 가 ${POLICY} 에 없음 → 정책 문장과 함께 추가하세요`);
}
for (const name of documented) {
  if (!exported.has(name)) problems.push(`${POLICY}: \`${name}()\` 가 ${DOMAIN} 에 없음 → 지운 규칙이면 문서에서도 지우세요`);
}

if (problems.length) {
  console.error("정책 문서와 코드가 어긋남 (AGENTS.md §10):\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`정책 문서 검사 통과 (규칙 함수 ${exported.size}개)`);
