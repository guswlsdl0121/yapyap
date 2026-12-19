---
description: 핵심 규칙 하나를 테스트 먼저 구현
argument-hint: <POLICY의 규칙 이름 또는 ID>
---
규칙: $ARGUMENTS

1. `docs/POLICY.md`에서 이 규칙과 테스트하는 경우를 확인해. 없으면 먼저 표에 추가하자고 제안해. 구현이 끝나면 "코드" 칸을 `함수이름()` 형태로 맞추고 "바뀐 때"를 적어.
2. `web/src/domain/`(또는 `web/src/ai/`)에 `.test.ts`를 먼저 작성해: 정상 1 + 경계값 1 + 잘못된 입력 1 이상.
3. `npm test`를 실행해 **실패하는 것을 출력으로 보여줘** (red).
4. 최소한으로 구현하고 다시 `npm test` (green). 시간/난수는 인자로 주입.
5. `npm run check` 통과를 확인해.
6. 로그에 red→green 결과와 내가 판단한 부분을 남겨.
