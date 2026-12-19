// web/src/domain, web/src/ai 의 모든 .ts 파일에 같은 이름의 .test.ts 가 있고, 테스트가 1개 이상인지 검사
import { readdir, readFile, access } from "node:fs/promises";
import path from "node:path";

const DIRS = ["web/src/domain", "web/src/ai"];
const problems = [];

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

for (const dir of DIRS) {
  for (const file of await walk(dir)) {
    if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file) || /\.d\.ts$/.test(file)) continue;
    const testFile = file.replace(/\.(tsx?)$/, ".test.$1");
    try {
      await access(testFile);
      const src = await readFile(testFile, "utf8");
      if (!/\b(it|test)(\.each\([\s\S]*?\))?\s*\(/.test(src)) problems.push(`${testFile}: 테스트 케이스가 없음`);
      if (/\.(only|skip)\(/.test(src)) problems.push(`${testFile}: .only/.skip 이 남아 있음`);
    } catch {
      problems.push(`${file}: 테스트 파일 없음 → ${testFile} 를 먼저 작성하세요`);
    }
  }
}

if (problems.length) {
  console.error("핵심 로직 테스트 규칙 위반 (AGENTS.md §2):\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("domain/ai 테스트 파일 검사 통과");
