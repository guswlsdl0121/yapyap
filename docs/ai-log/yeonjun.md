# yeonjun

## 10:30 초기 세팅과 하네스 연결
- 목표: 프론트(Next.js + TS), 백엔드(Node.js + TS) 초기 세팅과 스타터 하네스를 저장소에 연결하기
- AI가 한 일: Claude Code로 `web/`에 create-next-app 스캐폴드, `server/`에 Express 서버, 스타터의 AGENTS.md·커맨드·훅·스크립트를 루트에 배치하고 경로를 `web/src`로 수정
- 사람이 판단/거절한 것과 이유:
  - 패키지 매니저는 pnpm, yarn 대신 npm 선택. 스타일링은 Tailwind CSS, 폴더는 `src/app` 대신 루트 `app` 선택
  - 백엔드 프레임워크는 추천된 Fastify 대신 Express 선택
  - `src/domain`, `src/ai`는 `server/`가 아니라 `web/`에 두고, 하네스는 루트에 설계하기로 결정
- 검증: 루트 `npm run check` 통과(vitest 35개), `npm run build` 통과, 키 없이 `POST /api/generate`가 fallback 200, `GET :4000/health` 200, `npm run history:scan` 통과. `npm --prefix web run lint`는 스타터 코드의 `any` 4건으로 실패

## 10:39 백엔드 배포 방식 결정, server 제거
- 목표: 백엔드를 무료로 가볍게 배포할 방법 정하기
- AI가 한 일: Railway, Render, Supabase, Vercel을 비교하고 Railway 계정 상태(크레딧 5달러, 구독 비활성, 하드 한도 최소 10달러)를 CLI로 확인. `server/`와 관련 스크립트·문서 참조 제거
- 사람이 판단/거절한 것과 이유: Railway는 과금 가능성 때문에 거절. Express 별도 배포 대신 Vercel Route Handler(`web/app/api`)로 결정하고 `server/`는 PR에서 제외
- 검증: 루트 `npm run check` 통과(vitest 35개)

## 10:44 PR 없이 main에 바로 올리는 방식으로 전환
- 목표: PR 리뷰와 머지에 쓰는 시간을 없애기
- AI가 한 일: AGENTS.md §6(1 commit = 1 push, 커밋 메시지 템플릿)과 `.gitmessage` 작성, `npm run setup`에 템플릿 연결. PR #2의 커밋들을 템플릿 형식의 커밋 하나로 합쳐 main에 푸시
- 사람이 판단/거절한 것과 이유: 해커톤에서는 PR과 머지 자체가 병목이라 브랜치와 PR을 쓰지 않기로 결정. 의사결정 기록은 커밋 메시지 본문에 남기기로 하고 본문 형식 예시를 직접 제시
- 검증: 임시 저장소에서 `##` 제목 줄이 커밋에 남는 것 확인, 루트 `npm run check` 통과

## 11:02 문장 생성을 런타임 API에서 에이전트 스킬로
- 목표: API 키 없이 서비스에 들어갈 문장을 만들 방법 정하기
- AI가 한 일: "로컬 AI 모델"을 Ollama로 잘못 이해해 호출 코드를 Ollama용으로 바꾸고 설치까지 했다가 전부 되돌리고 제거. `write-copy` 스킬 작성, AGENTS.md §1과 CLAUDE.md에 연결
- 사람이 판단/거절한 것과 이유: Gemini API 키 발급과 Ollama 같은 로컬 LLM을 모두 거절. 각자 컴퓨터에 깔린 코딩 에이전트가 저장소의 스킬 하나로 문장을 쓰게 하기로 결정
- 검증: 되돌린 뒤 루트 `npm run check` 통과(vitest 35개). 스킬을 실제 문장 작업에 써 보지는 않음

## 11:04 기획·정책·결정 문서 구조
- 목표: 기획과 최근까지의 결정을 저장소에 남기고, 정책을 바꿀 때 문서도 같이 바뀌게 하기
- AI가 한 일: `docs/README.md`, `POLICY.md`, `DECISIONS.md` 작성, SPEC의 핵심 규칙 표를 POLICY로 이동, `scripts/check-policy-docs.mjs`를 `npm run check`에 연결, AGENTS.md §10과 `/plan`, `/tdd`, `write-copy` 수정
- 사람이 판단/거절한 것과 이유: 기획과 결정 맥락을 저장소 `docs`에 두고, 비즈니스 정책을 고칠 때 docs에도 같이 남기는 방식으로 설계하기로 결정
- 검증: `npm run check` 통과(vitest 35개). 규칙 함수를 추가하거나 POLICY의 함수 이름을 틀리게 하면 `check:policy`가 exit 1로 실패하는 것 확인

## 11:08 네이버 해커톤 글의 교훈을 하네스에 반영, TDD 제외
- 목표: 다른 세션에서 정리한 전략(흐름 우선, AI를 검증자로, 실제 동작 확인, 사고 예방)을 하네스에 넣기
- AI가 한 일: `/judge` 커맨드 작성, 완료 조건을 "check 통과 + 흐름이 화면에서 끝까지 동작"으로 변경, 되돌리기 어려운 작업의 사전 승인 규칙 추가, `/ship-check`에 문서와 화면 대조 추가, `/tdd`와 테스트 먼저 규칙 삭제
- 사람이 판단/거절한 것과 이유: TDD는 굳이 필요 없다고 보고 제외. 새 스타터 zip은 이 세션에서 열 수 없어서 요약에 적힌 내용만 반영했고 `/design`은 내용을 몰라 넣지 않음
- 검증: 루트 `npm run check` 통과. `/judge`는 아직 실행해 보지 않음
