# docs: 지금 이 서비스가 무엇인지

사람과 에이전트가 작업을 시작하기 전에 읽는 곳이다. 세 문서는 **지금 유효한 내용만** 담는다. 바뀌면 고쳐 쓰고, 지난 내용은 지운다. 변경 과정은 git 이력과 커밋 메시지에 남는다.

| 문서 | 담는 것 | 언제 고치나 |
|-|-|-|
| [SPEC.md](SPEC.md) | 기획: 한 줄 정의, 키워드 반영, 시나리오, 화면, 범위 밖 | 서비스가 하는 일이 바뀔 때 |
| [POLICY.md](POLICY.md) | 비즈니스 정책: 코드가 결정하는 규칙과 그 값 | 규칙이나 값을 바꾸는 **같은 커밋에서** |
| [DECISIONS.md](DECISIONS.md) | 기술·운영·서비스 결정과 이유 | 결정이 새로 생기거나 뒤집힐 때 |

그 밖의 문서:
- [SantaCross API 목록](API.md) — 로컬·운영 경로, 입력과 응답, 도착 확인과 교환 상태, 오류 처리
- [Gemini 연동과 관심사 유사도](GEMINI_AND_SIMILARITY.md) — API 요청·응답, 추천 점수 계산 예시, 장애 확인 방법
- [ai-log/](ai-log/README.md): 사람별 작업 로그. 시간순으로 쌓는 History 제출용 기록이다.
- [report-template.md](report-template.md): AI 활용 보고서 양식.

규칙은 `AGENTS.md` §10에 있다. `npm run check`가 `web/src/domain`의 규칙 함수와 `POLICY.md`가 어긋나면 실패한다.
