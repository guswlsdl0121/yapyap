@AGENTS.md

## Claude Code 전용
- 슬래시 커맨드: `/plan` 아이디어→SPEC, `/write-copy` 화면 문장을 써서 데이터로 넣기, `/log` 작업 로그, `/judge` 심사위원 관점 채점과 흐름 점검, `/ship-check` 제출 전 점검.
- Stop 훅이 코드 변경이 있으면 `npm run check`를 돌린다. 실패하면 끝내지 말고 고친다.
- 대화 기록은 16:00에 `/export`로 내보내 `history/<본인이름>/`에 넣는다.
