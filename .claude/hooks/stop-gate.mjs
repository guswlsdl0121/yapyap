// Claude Code Stop 훅: 코드가 바뀌었으면 `npm run check` 통과 전에는 작업을 끝내지 못하게 한다.
// exit 2 + stderr → Claude가 메시지를 받고 계속 고친다. 무한 루프 방지로 세션당 3회까지만 막는다.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

let raw = "";
for await (const c of process.stdin) raw += c;
let input = {};
try { input = JSON.parse(raw); } catch {}

const cwd = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const run = (cmd) => execSync(cmd, { cwd, stdio: "pipe", encoding: "utf8" });

// 코드 변경이 없으면(질문/기획만 한 턴) 통과
try {
  const changed = run("git status --porcelain -- web/src web/app scripts").trim();
  if (!changed) process.exit(0);
} catch { /* git 저장소가 아니면 항상 검사 */ }

const counter = path.join(cwd, ".claude", `.stop-gate-${input.session_id ?? "x"}`);
let tries = 0;
try { tries = Number(readFileSync(counter, "utf8")) || 0; } catch {}

try {
  run("npm run -s check");
  writeFileSync(counter, "0");
  process.exit(0);
} catch (e) {
  if (tries >= 3) {
    process.stderr.write("check 실패가 3번 반복됨. 사람에게 상황을 보고하고 멈춥니다.\n");
    writeFileSync(counter, "0");
    process.exit(0);
  }
  writeFileSync(counter, String(tries + 1));
  const out = `${e.stdout ?? ""}\n${e.stderr ?? ""}`.slice(-5000);
  process.stderr.write(`npm run check 실패. 끝내기 전에 고치세요 (AGENTS.md §2). 테스트를 지우거나 skip하지 마세요.\n${out}`);
  process.exit(2);
}
