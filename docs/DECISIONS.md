# DECISIONS: 지금 유효한 결정

지금 이 프로젝트가 어떤 결정 위에 서 있는지 한 번에 보는 문서다. 시간순 기록이 아니다. 결정이 뒤집히면 그 줄을 고쳐 쓴다. 지난 결정과 과정은 git 이력, 커밋 메시지, `docs/ai-log/`에 있다.

- 한 줄에 결정 하나. 버린 대안과 이유를 같이 적는다.
- "누가"에는 정한 사람의 이름을 적는다. 에이전트가 제안만 한 것은 사람이 받아들인 뒤에 적는다.
- 아직 정하지 않은 것은 "미정"으로 적어 둔다. 정해지면 채운다.

## 서비스

| 결정 | 버린 대안과 이유 | 누가 | 때 |
|-|-|-|-|
| 크리스마스 선물 교환 MVP와 유스케이스로 화면을 먼저 시연한다 | 실제 계정 및 배송 연동은 이번 화면 작업 범위에서 제외한다 | guswlsdl0121 | 12-19 11:20 |
| SantaSwap 독립 데모를 웹 첫 화면으로 사용한다 | 기존 두 화면은 공개 경로에서 제외하고 소스만 보존한다 | guswlsdl0121 | 12-19 12:02 |
| Next.js가 `/`에서 `web/public/index.html`을 제공하고 `/swap`은 `/`로 이동한다 | 오프라인 HTML 전체를 매번 내려받지 않고 웹 원본과 에셋을 따로 제공한다 | Codex | 12-19 12:02 |
| 당일 키워드는 `솔로`. `web/src/config/event.ts`의 `SECOND_KEYWORD`에 넣었다 | | 행사 공지, yeonjun 전달 | 12-19 11:38 |
| 화면 문장은 개발 중에 에이전트가 써서 데이터로 커밋한다 (`write-copy` 스킬) | Gemini API 키 발급, Ollama 같은 로컬 LLM. 키 관리와 설치 부담이 없고 배포 URL에서도 로컬과 똑같이 동작해서 | yeonjun | 12-19 11:00 |
| 런타임 AI 호출(`web/src/ai`, `/api/generate`)은 선택 사항으로 남긴다. 키가 없으면 fallback만 나온다 | 코드 삭제. 사용자 입력마다 새 문장이 필요해질 경우를 대비 | yeonjun | 12-19 11:00 |

## 기술

| 결정 | 버린 대안과 이유 | 누가 | 때 |
|-|-|-|-|
| 앱은 `web/`의 Next.js 16(App Router) + TypeScript + Tailwind CSS v4 | CSS Modules만 쓰기 | yeonjun | 12-19 10:15 |
| 패키지 매니저는 npm | pnpm, yarn. Node.js 24만 있으면 팀원이 바로 설치할 수 있어서 | yeonjun | 12-19 10:15 |
| 앱 폴더는 `web/app`, 규칙과 AI 코드는 `web/src/{config,domain,ai}` | `web/src/app`, `server/`에 규칙 두기 | yeonjun | 12-19 10:25 |
| 백엔드는 `web/app/api`의 Route Handler. 별도 서버를 두지 않는다 | Express를 Railway나 Render에 배포. Railway는 과금 가능성, Render 무료 플랜은 잠들어서 제출 URL이 느리게 열릴 위험. Vercel에 함께 배포되면 CORS와 추가 호스팅이 필요 없다 | yeonjun | 12-19 10:39 |
| 웹소켓과 상시 실행 프로세스는 쓰지 않는다. 상태는 요청 사이에 메모리에 두지 않는다 | 위 결정의 결과. Vercel 함수는 서버리스다 | yeonjun | 12-19 10:39 |
| 배포는 Vercel. `main` 푸시가 곧 운영 배포다. `web/vercel.json`이 프레임워크를 Next.js로 지정한다 | Vercel 프로젝트 설정 변경. 팀 소유자만 바꿀 수 있어서 저장소에서 지정 | yeonjun | 12-19 10:50 |
| 운영 DB 연결은 개발용 Supabase(`yapp-hackathon-dev`). 로컬은 Docker의 PostgreSQL과 Redis | | guswlsdl0121 | 12-19 이전 |

## 운영

| 결정 | 버린 대안과 이유 | 누가 | 때 |
|-|-|-|-|
| 브랜치와 PR 없이 `main`에 바로 푸시한다. 1 commit = 1 push | PR 리뷰와 머지. 해커톤에서는 그 자체가 병목이라서 | yeonjun | 12-19 10:45 |
| 의사결정 기록은 커밋 메시지 본문(작업한 사항, 판단과 이유, 다음 작업에서 알아야 할 사항)에 남긴다 | PR 설명 | yeonjun | 12-19 10:45 |
| 완료 조건은 루트 `npm run check` 통과와 핵심 흐름(첫 화면 → 입력 → 결과 → 공유 → 링크 재진입)이 실제 화면에서 끝까지 동작하는 것. `check`는 pre-commit 훅과 Claude Code Stop 훅이 강제한다 | 테스트 통과만으로 완료 처리. 함수가 있어도 화면에 연결되지 않은 기능이 생겨서 | yeonjun | 12-19 11:08 |
| 테스트 먼저(TDD)는 요구하지 않는다. 규칙과 테스트를 같은 커밋에 넣기만 하면 된다 | `/tdd` 커맨드와 red→green 확인. 해커톤 일정에는 과하다고 판단 | yeonjun | 12-19 11:08 |
| AI를 심사위원으로도 쓴다. `/judge`로 심사 기준 5개와 흐름을 점검하고 기록을 `docs/ai-log/judge.md`에 남긴다 | | yeonjun | 12-19 11:08 |
| 되돌리기 어려운 작업(Vercel 설정, 원격 DB 쓰기, force push, 대량 삭제)은 실행 전에 사람 승인 | | yeonjun | 12-19 11:08 |
| 에이전트 지침은 루트 `AGENTS.md` 한 곳에서 관리한다 | `web/AGENTS.md` 같은 하위 지침. 팀이 같은 안내를 보기 어려워서 | guswlsdl0121 | 12-19 11:01 |
| 기획, 정책, 결정은 `docs/`의 SPEC, POLICY, DECISIONS에 현재 상태로 유지한다. 정책을 바꾸는 커밋은 POLICY를 같이 고친다 | 커밋 메시지와 작업 로그만으로 추적. 흩어져 있어서 지금 유효한 내용을 한 번에 볼 수 없다 | yeonjun | 12-19 11:05 |
