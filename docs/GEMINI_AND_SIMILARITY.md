# Gemini 연동과 관심사 유사도

기준 버전은 `main`의 `d77920e`다. 정책값은 [POLICY.md](POLICY.md), 설계 배경은 [DECISIONS.md](DECISIONS.md)에서 확인할 수 있다.

**Gemini는 관심사에 연관된 낱말을 제안하고, 브라우저가 사용자 간 유사도와 추천 순서를 계산한다.** 별도의 유사도 HTTP API는 없다. 예를 들어 Gemini가 ‘아이폰’과 ‘애플’을 연결하면 두 사용자가 서로 다른 단어를 입력해도 추천에 반영할 수 있다.

## 1. 서버 API

| 경로 | 요청 본문 | 응답 | 사용처 |
|---|---|---|---|
| [POST /api/interests](../web/app/api/interests/route.ts) | `{"tags":["아이폰","커피"]}` | `source`, `related` | 프로필 관심사 연관어 생성 |
| [POST /api/generate](../web/app/api/generate/route.ts) | `{"input":"올해 친구를 도왔어요"}` | `source`, `verdict` | 산타 판결문 생성. 현재 교환 화면에서 호출하지 않음 |

두 경로 모두 JSON을 받는다. `/api/generate`는 입력이 비면 HTTP 400을 반환한다. 판결문의 `score`는 0~100점이며 관심사 추천에 사용하지 않는다.

### 관심사 연관어 요청과 응답

로컬 서버 실행 후 PowerShell에서 다음 요청을 보낼 수 있다. 서버에 키가 설정돼 있으면 실제 Gemini 호출이 발생할 수 있다.

```powershell
$body = @{ tags = @('아이폰', '커피') } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri 'http://localhost:3000/api/interests' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) | ConvertTo-Json -Depth 5
```

아래 응답은 형식을 보여 주는 예시다. 실제 낱말은 호출마다 달라질 수 있다.

```json
{
  "source": "ai",
  "related": {
    "아이폰": ["애플", "스마트폰", "전자기기"],
    "커피": ["카페", "홈카페", "에스프레소"]
  }
}
```

- 서버는 [프로필 규칙](../web/src/domain/santa.ts)에 따라 관심사를 최대 3개로 정리한다. 각 낱말은 1~8자로 한글, 영문, 숫자와 단어 사이 공백을 허용한다.
- [프롬프트와 응답 스키마](../web/src/ai/interests.ts)는 Gemini에 관심사별 연관어를 요청한다. 서버는 요청하지 않은 관심사, 원래 단어와 같은 말, 중복, 형식에 맞지 않는 말을 제외하고 관심사당 최대 5개를 반환한다.
- 유효한 관심사가 없으면 Gemini를 호출하지 않고 `{"source":"fallback","related":{}}`을 반환한다. 빈 배열로 이 경로를 확인할 수 있다.

### 서버 설정과 장애 확인

[공통 호출 코드](../web/src/ai/generate.ts)는 서버 환경변수 `GEMINI_API_KEY`를 사용한다. 키는 브라우저에 전달하지 않는다. [모델 설정](../web/src/config/event.ts)의 현재 값은 `gemini-3.5-flash-lite`, 제한 시간은 12초다.

키 누락, 시간 초과, 네트워크 오류, HTTP 오류, JSON 파싱 실패, 응답 스키마 불일치가 발생하면 기본 응답을 사용한다. **HTTP 200만으로 Gemini 호출 성공을 판단할 수 없다.** 유효한 태그로 요청한 뒤 `source`가 `ai`인지, `related`에 실제 연관어가 남았는지 각각 확인한다. `fallback`이면 서버 로그에서 `[ai] interests fallback`을 찾는다.

## 2. 화면에서 추천이 만들어지는 과정

1. [app.js](../web/public/app.js)의 `linkInterests()`가 페이지 초기화와 프로필 저장 시 실행된다. 관심사가 없거나 모든 태그에 저장된 연관어가 있으면 요청을 생략한다.
2. 관심사 태그만 서버로 보낸다. 응답을 기다리는 동안 사용자가 관심사를 바꾸면 이전 응답을 버린다.
3. 브라우저가 연관어를 다시 검증하고 `demo.related`에 넣어 `localStorage`에 저장한다. 프로필 수정 시 선택에서 빠진 관심사의 연관어는 제거한다.
4. [catalog.js](../web/public/catalog.js)와 [santa.ts](../web/src/domain/santa.ts)가 상대방의 관심사와 비교한다. 트리 선물 목록과 비대면 교환 후보 정렬에 결과를 사용한다. 연관어가 없어도 문자열과 주제 그룹으로 추천할 수 있다.

## 3. 유사도 계산

[similarity.ts](../web/src/domain/similarity.ts)의 `interestMatch(mine, theirs, weight, related)`는 `score`, `shared`, `similar`를 반환한다. `shared`는 정확히 일치하는 관심사, `similar`는 정확히 일치하지 않지만 연관성이 있는 상대방의 관심사다.

### 낱말 한 쌍의 점수

아래 후보 중 **가장 큰 값**을 사용한다. 여러 조건에 해당해도 점수를 더하지 않는다.

| 조건 | 후보 점수 |
|---|---:|
| 두 단어 완전 일치 | 1.0 |
| 자모 두 개씩 묶어 비교한 Sørensen–Dice 계수가 0.6 이상 | 해당 계수 |
| 같은 [주제 그룹](../web/src/config/santa.ts)에 속함 | 0.4 |
| 내 연관어와 상대 단어가 일치하거나 Dice 계수가 0.6 이상 | 0.8 × 직접 비교 점수 |
| 해당 조건 없음 | 0 |

문자열 비교는 공백을 제거하고 영문을 소문자로 바꾼 뒤 한글을 자모로 분해한다. Dice 계수는 두 문자열에서 일치하는 두 글자 묶음 수의 두 배를 양쪽 묶음 수의 합으로 나눈 값이다. 연관어 비교에는 주제 그룹 점수를 적용하지 않는다.

### 사용자 두 명의 점수

각 관심사에서 반대편 관심사 중 가장 높은 점수를 선택한다. 이 값을 양방향으로 각각 가중평균한 뒤 두 평균의 산술평균을 소수 둘째 자리까지 반올림한다. 결과 범위는 0~1이며 한쪽 관심사가 비어 있으면 0이다.

가중치 함수 `interestWeights`는 드문 관심사에 더 큰 값을 준다. 사용자 수를 N, 해당 관심사를 가진 사용자 수를 df라 하면 가중치는 `ln((N + 1) / (df + 1)) + 1`이다. 현재 가중치의 기준 집단은 시연용 `neighbors`다.

**계산 예시** — 내 관심사가 ‘아이폰’, 상대 관심사가 ‘애플’과 ‘여행’이고 ‘아이폰 → 애플’이 연결됐다고 가정한다. 모든 가중치를 1로 두면 다음과 같다.

| 방향 | 계산 | 결과 |
|---|---|---:|
| 내 관심사 기준 | 아이폰의 최댓값 | 0.8 |
| 상대 관심사 기준 | (애플 0.8 + 여행 0) ÷ 2 | 0.4 |
| 최종 점수 | (0.8 + 0.4) ÷ 2 | **0.6** |

이때 결과는 `{"score":0.6,"shared":[],"similar":["애플"]}`이다. 양방향 계산 모두 내 연관어를 사용하므로 상대방의 브라우저에서는 보유한 연관어에 따라 결과가 달라질 수 있다.

## 4. 현재 한계와 개선 제안

현재 연관어는 브라우저별로 저장되며 Supabase 전체 사용자 기반의 가중치나 서버 추천 API는 없다. 공유 Supabase에는 [저장용 스키마](../infra/supabase/migrations/202612190004_exchange_schema.sql)를 적용했다. 기존 두 API는 아직 이 테이블을 읽거나 쓰지 않는다.

| 테이블 | 서버 연동 시 사용할 데이터 |
|---|---|
| `tree_guests` | 원본 관심사 배열 `tags`와 IDF 계산에 필요한 사용자 모집단 |
| `interest_links` | 사용자와 원본 낱말별 연관어 최대 5개, 생성 모델과 시각 |
| `interest_matches` | 조회자와 후보, 알고리즘·IDF 버전별 점수와 일치·유사 태그. 응답의 `similar`는 DB의 `similar_tags`에 대응 |
| `ai_verdicts` | 판결문, 점수, 등급, 근거, 모델과 응답 출처. 추천 점수와 별도로 관리 |

사용자의 태그가 바뀌면 DB 트리거가 해당 사용자가 포함된 추천 점수와 제거된 태그의 연관어를 삭제한다. 연관어가 바뀌면 그 사용자가 조회자인 점수만 삭제한다. 전체 IDF 기준을 갱신할 때는 서버가 새 버전을 지정해야 한다. 트리별 추천은 후보의 `tree_gifts.guest`와 `interest_matches.candidate`를 연결하고 명소로 필터링한다.

아래 경로는 **구현 제안**이다.

| 제안 경로 | 역할 |
|---|---|
| `GET /api/users/me/interests` | 내 관심사와 저장된 연관어를 다른 기기에서도 복원 |
| `GET /api/recommendations` | 실제 사용자 분포를 반영해 교환 후보 정렬 |
| `GET /api/trees/:id/recommendations` | 선택한 명소의 교환 가능한 선물만 정렬 |

서버로 옮길 때도 기존 TypeScript 계산 함수를 재사용할 수 있다. 관심사가 변경될 때 연관어를 갱신하고 추천 목록을 열 때는 저장된 결과를 재사용하면 사용자 쌍마다 Gemini를 호출할 필요가 없다.

## 5. 검증

저장소 루트에서 다음 명령으로 [AI 응답 처리](../web/src/ai/interests.test.ts)와 [유사도 계산](../web/src/domain/similarity.test.ts)을 확인한다. 이 테스트는 운영 Gemini 키나 모델의 실제 응답 여부를 검증하지 않는다.

```powershell
Push-Location web
try {
  .\node_modules\.bin\vitest.cmd run src/ai/interests.test.ts src/domain/similarity.test.ts
} finally {
  Pop-Location
}
```
