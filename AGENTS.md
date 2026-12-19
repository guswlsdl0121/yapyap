# AGENTS.md — 얍커톤 팀 하네스

이 파일은 Claude Code, Codex, Cursor 등 이 저장소에서 일하는 모든 AI 에이전트가 따르는 규칙이다.
목표: 17:00까지 **접속 가능한 웹 서비스 URL** + **테스트로 검증된 핵심 로직** + **판단이 보이는 AI 활용 기록**.

팀이 기술 스택과 구조를 정한다. 기존 변경을 보존하고 요청받지 않은 샘플 앱이나 설계 문서를 추가하지 않는다. 앱은 `web/`, 공통 인프라는 `infra/`에 둔다. 작업 규칙은 이 파일 한 곳에서 관리한다.

Next.js 코드를 작성하기 전에 설치 버전에 맞는 `web/node_modules/next/dist/docs/`의 관련 문서와 지원 중단 안내를 읽는다. 개발·빌드 중 업그레이드 안내가 나오면 사용자 결정에 따라 처리한다.

## 0. 행사 제약 (바꾸지 말 것)
- 주제: `CHRISTMAS` + 당일 키워드(`web/src/config/event.ts`의 `SECOND_KEYWORD`). 두 키워드는 장식이 아니라 핵심 기능에 들어가야 한다.
- 심사: 주제 적합성 / 독창성 / 구현 완성도 / AI 활용 / (본선) 사업성.
- 제출 URL이 열리지 않으면 즉시 탈락. 로그인 벽 금지.
- 시간 규칙 (작업 전 `date`로 현재 시각 확인):
  - 14:30 이후: **새 기능 금지**. 버그 수정, 문구, 예외 처리만. 새 기능 요청을 받으면 사람에게 되묻는다.
  - 16:00 이후: 코드 동결. 배포 확인과 제출물 준비만.

## 1. 구조: 규칙은 코드, 문장은 AI
```
web/src/config/   상수 (키워드, 제한값). 로직 없음
web/src/domain/   핵심 비즈니스 로직. 순수 함수만. 반드시 테스트
web/src/ai/       프롬프트 조립, LLM 호출, 응답 검증, fallback. 반드시 테스트 (fetch는 주입)
web/app/      화면과 API 라우트. 얇게 유지. domain/ai 함수를 호출만 한다
```
- 점수, 등급, 매칭, 진행도, 공유 링크, 입력 검증처럼 **결과를 결정하는 규칙은 AI가 아니라 `web/src/domain` 코드가 정한다.** AI는 문장/텍스트 생성만 맡는다.
- 문장은 기본적으로 **개발 중에 에이전트가 직접 써서 데이터로 넣는다** (`.claude/skills/write-copy/SKILL.md`, Claude Code는 `/write-copy`). API 키가 필요 없고 배포 URL에서도 똑같이 동작한다. 런타임 LLM 호출(`web/src/ai`)은 사용자 입력마다 새 문장이 꼭 필요하고 키를 준비했을 때만 쓴다.
- AI 응답은 항상 zod 스키마로 검증하고, `web/src/domain`의 normalize 함수로 규칙을 다시 적용한다 (예: AI가 점수 95에 "석탄"이라고 해도 등급은 코드가 계산).
- `web/src/domain`에서는 `fetch`, React, `Date.now()`, `Math.random()`을 직접 쓰지 않는다. 시간과 난수는 인자로 주입한다.

## 2. 테스트 규칙 (필수)
핵심 비즈니스 로직 = `web/src/domain/**`, `web/src/ai/**`의 export 함수.
1. 규칙을 추가하거나 바꾸면 **같은 커밋에** 테스트를 넣는다. 테스트를 먼저 쓸지 나중에 쓸지는 정하지 않는다.
2. 함수마다 최소: 정상 케이스 1 + 경계값 1 + 잘못된 입력 1.
3. LLM 출력 내용 자체는 테스트하지 않는다. 대신 **계약**을 테스트한다: 스키마 통과/실패, 타임아웃, HTTP 에러, 깨진 JSON → 모두 fallback.
4. `web/src/domain`, `web/src/ai`의 모든 `.ts` 파일은 같은 이름의 `.test.ts`가 있어야 한다 (`npm run check:domain`이 검사).
5. 테스트를 통과시키려고 테스트를 지우거나 `skip`/`only`를 남기지 않는다. 기대값을 바꿔야 하면 이유를 작업 로그에 적는다.
6. **완료 조건 = `npm run check` 통과 + 사용자 흐름이 실제 화면에서 끝까지 동작.** 테스트 통과만으로는 완료가 아니다. 함수와 파일이 있어도 화면의 버튼에서 결과까지 이어지지 않으면 미완성이다.
   - 핵심 흐름은 하나다: 첫 화면 → 입력 → 결과 → 공유 → 공유 링크로 들어와 다시 시작. 기능을 늘리기 전에 이 고리를 먼저 끝까지 잇는다.
   - 화면이나 API를 바꿨으면 로컬이나 배포 URL에서 그 흐름을 직접 눌러 보고, 확인한 단계와 확인하지 못한 단계를 나눠 보고한다. 확인하지 않고 "완료"라고 말하지 않는다.
   - `/judge`로 흐름과 심사 기준을 점검한다. 고리가 처음 이어졌을 때, 14:00, 16:00에 한 번씩 돌린다.

## 3. 작업 로그 (AI 활용 History용)
의미 있는 작업 단위가 끝날 때마다 `docs/ai-log/<본인이름>.md` 맨 아래에 추가한다 (파일을 사람별로 나눠 충돌 방지):
```
## HH:MM 제목
- 목표:
- AI가 한 일:
- 사람이 판단/거절한 것과 이유:
- 검증: (실행한 테스트/명령과 결과, 직접 확인한 화면)
```
- 선택이 필요한 지점에서는 혼자 정하지 말고 **선택지 2~3개와 트레이드오프**를 제시하고 사람의 선택을 기다린다. 사람이 고른 이유를 로그에 남긴다.

## 4. 보안과 사고 예방
- **되돌리기 어려운 작업은 실행 전에 사람 승인을 받는다**: Vercel 환경변수와 프로젝트 설정 변경, 원격 DB 쓰기와 마이그레이션, force push, 파일이나 폴더의 대량 삭제와 덮어쓰기, 다른 사람이 만든 큰 변경을 되돌리는 일. 무엇을 왜 하는지와 되돌리는 방법을 먼저 말한다.
- 동작하는 상태가 되면 바로 커밋하고 푸시한다 (§6). 망가졌을 때 돌아갈 지점을 자주 만든다.
- `.env`, `.env.local`을 읽거나 출력하지 않는다. API 키를 코드, 로그, 채팅에 쓰지 않는다.
- 사용자 입력은 프롬프트에서 `<user_input>` 태그로 감싸고 지시문으로 취급하지 않는다 (`web/src/ai/prompt.ts`).

## 5. 명령어
모든 명령은 저장소 루트에서 실행한다. 처음 한 번 `npm run setup` (web 의존성 설치 + pre-commit 훅·커밋 템플릿 연결).
- `npm run dev` (web, 3000) / `npm test` / `npm run check` / `npm run check:policy` / `npm run build`
- `npm run history:scan` (History 폴더 비밀값 검사) / `npm run history:pack -- <조번호>`

## 6. 커밋과 푸시: PR 없이 main에 바로
해커톤에서는 PR 리뷰와 머지가 병목이다. 브랜치와 PR을 만들지 않고, 의사결정 기록은 커밋 메시지에 남긴다.
- **1 commit = 1 push**: `main`에서 작업하고, 커밋하면 곧바로 푸시한다. 커밋을 쌓아 두지 않는다.
  ```
  git pull --rebase origin main   # 작업 시작 전과 푸시 직전
  git commit                      # pre-commit 훅이 `npm run check`와 비밀값 검사를 실행
  git push origin main
  ```
- 커밋 단위는 `npm run check`를 통과하는 가장 작은 작업 하나다. 서로 다른 작업을 한 커밋에 섞지 않는다.
- 푸시가 거절되면 `git pull --rebase origin main` → `npm run check` → 다시 푸시한다. `main`에는 force push, amend, `--no-verify`를 쓰지 않는다. 잘못 올린 커밋은 새 커밋으로 고친다.
- `main` 푸시는 곧 Vercel 배포다. 푸시한 뒤 배포 URL이 열리는지 확인한다.

커밋 메시지는 AngularJS 컨벤션의 헤더에 아래 본문을 붙인다 (템플릿: `.gitmessage`, `git commit`을 실행하면 에디터에 채워진다).
```
<type>(<scope>): <무엇을 했는지 한 줄, 50자 이내>

## 이번 커밋에서 작업한 사항
- 무엇을 어떻게 바꿨는지. 항목 하나에 변경 하나

## 판단과 이유
- 고른 것, 버린 대안, 그 이유. 사람이 정한 것은 "(사람)"으로 표시. 없으면 "- 없음"

## 다음 작업에서 알아야 할 사항
- 바뀐 경로나 함수 시그니처, 추가된 기능, 의존성·환경변수·스크립트 변경, 남은 일
```
- type: `feat` 기능 / `fix` 버그 / `docs` 문서 / `style` 포맷 / `refactor` 동작 변화 없는 구조 변경 / `test` 테스트 / `chore` 설정·의존성
- scope: `web` `domain` `ai` `harness` `infra` `docs` 중 하나. 생략 가능
- 세 섹션의 제목은 그대로 둔다. "판단과 이유"는 PR 설명을 대신하므로 지어내지 말고 실제로 있었던 선택만 적는다.
- §3 작업 로그는 그대로 쓴다. 커밋 메시지는 변경 하나의 기록이고, 작업 로그는 History 제출용 서술이다.

예시:
```
feat(domain): 점수를 등급으로 바꾸는 규칙 추가

## 이번 커밋에서 작업한 사항
- `gradeFromScore` 추가: 80 이상 gold, 50 이상 silver, 그 외 coal
- 정상·경계값·잘못된 입력 테스트 6개 추가

## 판단과 이유
- (사람) 등급은 AI가 아니라 코드가 정한다. AI가 점수와 다른 등급을 답해도 결과가 흔들리지 않게 하려고
- NaN은 에러 대신 coal로 처리. 데모 중 화면이 깨지는 것보다 낮은 등급이 낫다고 판단

## 다음 작업에서 알아야 할 사항
- `web/src/domain/verdict.ts`에서 `gradeFromScore(score: number): Grade`를 export
- 의존성 변경 없음
- 결과 카드 화면은 아직 이 등급을 쓰지 않음
```

## 7. 서비스 대시보드

| 서비스 | 프로젝트 대시보드 | 바로가기 |
|---|---|---|
| 팀 저장소 | [yapyap](https://github.com/guswlsdl0121/yapyap) | [Actions](https://github.com/guswlsdl0121/yapyap/actions) · [PR](https://github.com/guswlsdl0121/yapyap/pulls) |
| 팀 배포 | [Vercel yapyap](https://vercel.com/gogo-4a62/yapyap) | [운영 주소](https://yapyap-chi.vercel.app) · [DB 연결 확인](https://yapyap-chi.vercel.app/api/health) |
| GitHub 배포 예제 | [yapp-cicd-demo](https://github.com/guswlsdl0121/yapp-cicd-demo) | [Actions](https://github.com/guswlsdl0121/yapp-cicd-demo/actions) · [PR](https://github.com/guswlsdl0121/yapp-cicd-demo/pulls) |
| Vercel 자동 배포 | [yapp-cicd-demo](https://vercel.com/gogo-4a62/yapp-cicd-demo) | [테스트 게시판](https://yapp-cicd-demo.vercel.app) · [조회 API](https://yapp-cicd-demo.vercel.app/api/posts) |
| Vercel 게시판 | [demo-app](https://vercel.com/gogo-4a62/demo-app) | [게시판](https://yapp-board.vercel.app) · [조회 API](https://yapp-board.vercel.app/api/posts) |
| Vercel | [yapp-hackathon-check](https://vercel.com/gogo-4a62/yapp-hackathon-check) | [배포 이력](https://vercel.com/gogo-4a62/yapp-hackathon-check/deployments) · [공개 접속 확인 페이지](https://yapp-hackathon-check.vercel.app) |
| Supabase | [yapp-hackathon-dev](https://supabase.com/dashboard/project/fkcakpycqewgndpdrvhj) | [테이블 편집기](https://supabase.com/dashboard/project/fkcakpycqewgndpdrvhj/editor) · [SQL 편집기](https://supabase.com/dashboard/project/fkcakpycqewgndpdrvhj/sql) |

## 8. MCP

먼저 연결된 도구를 사용한다. 등록 상태는 `codex.cmd mcp list`로 확인한다. 실제 설정은 Codex 사용자 설정에 있으며 `infra/personal/mcp.toml.example`은 로컬에 있을 때만 쓰는 재설정용 예시다. 동일한 서버를 중복 등록하지 않는다.

| 서버 | 사용 범위 |
|---|---|
| github | 공식 GitHub MCP를 읽기 전용으로 사용한다. 시작할 때 이 PC의 GitHub CLI 인증을 사용한다. 변경 작업은 Git과 `gh`로 수행한다. |
| docker | Docker MCP Gateway의 `yapp` 프로필에서 Docker 공식 문서와 MCP 카탈로그를 조회한다. 로컬 컨테이너와 볼륨은 다음 절의 Compose 명령으로 관리한다. |
| playwright | 격리된 Edge에서 로컬 또는 배포 URL을 열어 사용자 흐름과 모바일 화면을 확인한다. |
| vercel | 배포 상태와 빌드 로그를 조회한다. 기존 프로젝트 `yapp-hackathon-check`는 접속 확인용이다. 실제 앱을 배포하기 전에 대상 프로젝트를 확인한다. |
| supabase | `yapp-hackathon-dev` 프로젝트(`fkcakpycqewgndpdrvhj`)에 한정된 읽기 전용 연결이다. 스키마와 쿼리 결과를 확인한다. |

OAuth가 만료되면 해당 서버만 `codex.cmd mcp login vercel` 또는 `codex.cmd mcp login supabase`로 다시 인증한다. CLI 로그인과 MCP 인증은 별개다.

### Docker MCP

Docker Desktop이 실행 중일 때 `docker mcp tools ls --gateway-arg=--profile=yapp`으로 게이트웨이를 확인한다. 새 PC에서만 `docker mcp catalog pull mcp/docker-mcp-catalog` 후 `docker mcp profile create --name yapp --server catalog://mcp/docker-mcp-catalog/docker-docs`로 프로필을 만든다.

## 9. 로컬 실행과 배포 확인

[실행 안내](README.md)에 따라 Node.js 24와 Docker Desktop을 준비한다. 처음에는 §5의 설정을 마치고 아래 명령으로 필요한 서비스를 시작한다.

```sh
node infra/setup.cjs
docker compose -f infra/compose.yaml up -d --wait
docker compose -f infra/compose.yaml ps
node --test infra/health.test.cjs
```

- PostgreSQL은 `127.0.0.1:55433`에서 사용자와 DB 이름 모두 `yapyap`을 쓴다. Redis는 `127.0.0.1:56380`이다. 포트는 `infra/.env`의 `LOCAL_DB_PORT`, `LOCAL_CACHE_PORT`로 조정한다.
- 한 서비스만 필요하면 `--wait` 뒤에 `db` 또는 `cache`를 붙인다. 종료는 `docker compose -f infra/compose.yaml down`으로 한다. 비밀번호 파일과 볼륨을 보존하고 `-v`를 붙이지 않는다.
- Vercel은 `main`의 `web/`만 배포한다. [Actions](https://github.com/guswlsdl0121/yapyap/actions)에서 [검증 절차](.github/workflows/infra.yml)의 결과를 확인한다. 자동 배포는 테스트와 별개로 시작된다.
- [운영 화면](https://yapyap-chi.vercel.app)과 [DB 상태](https://yapyap-chi.vercel.app/api/health)를 열고 배포 커밋을 대조한다. 공유 QR에는 확인한 공개 URL만 넣는다. Playwright로 모바일 화면과 로그인 없이 접근 가능한지 확인한다.
- Preview와 Production은 같은 개발용 Supabase를 쓴다. 원격 DB 변경과 수동 운영 배포는 승인 범위에서만 한다. 수동 미리보기에는 `--environment preview`를 명시한다. 결과 보고에 재현 명령, 검증 결과, 미확인 항목과 후속 담당을 남긴다.

### 연동 예제와 보조 도구

아래 경로는 기존 작업 PC에만 있을 수 있다. 새로 복제한 저장소에서는 위 절차만으로 개발한다.

- Vercel과 Supabase 연동 사례는 `infra/demo-app/api/posts.js`에서 확인한다. 게시판은 `public.board_posts`에 글을 등록하고 최근 50건을 조회한다. 두 예제가 같은 테이블을 쓰므로 공개 테스트 데이터만 쓴다. 예제 폴더에서 `node --test test/posts.test.cjs`와 `gh run list`로 확인한다.
- `infra/personal/compose.yaml`은 별도 예제용이다. PostgreSQL은 55432(사용자와 DB 이름은 `team`), Redis는 56379다. 위 Compose 명령에서 파일 경로만 바꾼다.
- 보조 CLI 의존성이 없을 때만 `npm ci --prefix infra/personal`을 실행한다. 기존 Vercel CLI 연결은 예제 프로젝트이므로 배포 전 대상을 확인한다. Supabase CLI의 연결 대상은 production으로 표시된다.

```powershell
.\infra\personal\node_modules\.bin\supabase.cmd db query --workdir infra/personal --remote --read-only "SELECT 1 AS connection_ok"
.\infra\personal\node_modules\.bin\vercel.cmd --cwd infra/personal ls yapyap
.\infra\personal\node_modules\.bin\qrcode.cmd -o infra/personal/qr.png "https://yapyap-chi.vercel.app"
```

### 빈 저장소에 배포 환경 재현

1. 빈 저장소를 별도로 복제한다. 게시판 재현 시 `git -C infra/demo-app ls-files`의 파일만 복사한다. 인증 파일, 환경 파일, Git 및 CLI 상태는 제외한다.
2. 게시판 DB 변경 이력은 `infra/personal/supabase/migrations/`에 있다. 프로젝트 ID와 적용 승인을 확인한다.
3. Vercel GitHub 앱에 저장소 접근을 허용한다. 앱 루트와 운영 브랜치를 지정하고 Preview와 Production에 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`를 설정한다.
4. Actions를 활성화하고 검증 URL, 테스트 명령, 응답 형식과 커밋 확인 방식을 앱에 맞춘다. 게시판은 `.github/workflows/demo.yml`의 `X-Demo-Revision`을 사용한다. 첫 푸시 후 `gh run list`와 실제 DB 응답을 확인한다. PR을 쓰는 저장소라면 미리보기도 확인한다.

## 10. 문서: 기획·정책·결정은 `docs/`에 현재 상태로
작업을 시작하기 전에 `docs/SPEC.md`(기획), `docs/POLICY.md`(비즈니스 정책), `docs/DECISIONS.md`(결정과 이유)를 읽는다. 세 문서는 지금 유효한 내용만 담는다. 바뀌면 고쳐 쓰고, 과정은 커밋 메시지와 `docs/ai-log/`에 남긴다.
- **정책을 바꾸는 커밋은 `docs/POLICY.md`를 같이 고친다.** 정책은 결과를 정하는 규칙과 값이다: `web/src/domain`의 규칙 함수, `web/src/config`의 제한값. 정책 문장, 코드, 테스트가 같은 커밋에서 같이 바뀐다.
- `web/src/domain`의 export 함수는 모두 POLICY의 "코드" 칸에 `함수이름()`으로 적혀 있어야 하고, 없는 함수가 적혀 있어도 안 된다 (`npm run check:policy`, `npm run check`에 포함).
- 정책을 바꿔 달라는 요청을 받았는데 값이나 경계가 정해지지 않았으면 추측하지 말고 사람에게 묻는다. 사람이 정한 값을 POLICY에 적은 뒤 구현한다.
- 서비스가 하는 일이 바뀌면 `docs/SPEC.md`를, 기술·운영·서비스 결정이 생기거나 뒤집히면 `docs/DECISIONS.md`의 해당 줄을 같은 커밋에서 고친다. "미정" 항목이 정해지면 채운다.
- 커밋 메시지의 "다음 작업에서 알아야 할 사항"에 바뀐 정책 ID(예: P-02)를 적는다.
