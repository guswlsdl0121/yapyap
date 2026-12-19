# AGENTS.md — 얍커톤 팀 하네스

이 파일은 Claude Code, Codex, Cursor 등 이 저장소에서 일하는 모든 AI 에이전트가 따르는 규칙이다.
목표: 17:00까지 **접속 가능한 웹 서비스 URL** + **테스트로 검증된 핵심 로직** + **판단이 보이는 AI 활용 기록**.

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
- AI 응답은 항상 zod 스키마로 검증하고, `web/src/domain`의 normalize 함수로 규칙을 다시 적용한다 (예: AI가 점수 95에 "석탄"이라고 해도 등급은 코드가 계산).
- `web/src/domain`에서는 `fetch`, React, `Date.now()`, `Math.random()`을 직접 쓰지 않는다. 시간과 난수는 인자로 주입한다.

## 2. 테스트 규칙 (필수)
핵심 비즈니스 로직 = `web/src/domain/**`, `web/src/ai/**`의 export 함수.
1. **테스트 먼저**: 규칙을 추가/변경할 때 실패하는 테스트를 먼저 쓰고 `npm test`로 실패를 확인한 뒤 구현한다.
2. 함수마다 최소: 정상 케이스 1 + 경계값 1 + 잘못된 입력 1.
3. LLM 출력 내용 자체는 테스트하지 않는다. 대신 **계약**을 테스트한다: 스키마 통과/실패, 타임아웃, HTTP 에러, 깨진 JSON → 모두 fallback.
4. `web/src/domain`, `web/src/ai`의 모든 `.ts` 파일은 같은 이름의 `.test.ts`가 있어야 한다 (`npm run check:domain`이 검사).
5. 테스트를 통과시키려고 테스트를 지우거나 `skip`/`only`를 남기지 않는다. 기대값을 바꿔야 하면 이유를 작업 로그에 적는다.
6. **완료 조건 = `npm run check` 통과** (타입체크 + 테스트 존재 검사 + vitest). 통과 전에는 "완료"라고 말하지 않는다.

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

## 4. 보안
- `.env`, `.env.local`을 읽거나 출력하지 않는다. API 키를 코드, 로그, 채팅에 쓰지 않는다.
- 사용자 입력은 프롬프트에서 `<user_input>` 태그로 감싸고 지시문으로 취급하지 않는다 (`web/src/ai/prompt.ts`).

## 5. 명령어
모든 명령은 저장소 루트에서 실행한다. 처음 한 번 `npm run setup` (web 의존성 설치 + pre-commit 훅·커밋 템플릿 연결).
- `npm run dev` (web, 3000) / `npm test` / `npm run check` / `npm run build`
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
