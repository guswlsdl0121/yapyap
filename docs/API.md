# SantaCross API 목록

2026-12-19 기준 · [로컬 앱](http://localhost:3000/) · [운영 앱](https://yapyap-chi.vercel.app/) · [운영 상태](https://yapyap-chi.vercel.app/api/health)

HTTP 메서드와 경로를 기준으로 총 **49개**다. 쿼리 차이와 `HEAD`·`OPTIONS`는 별도로 세지 않았다.

| 구분 | 개수 | 기준 |
|---|---:|---|
| 공통 | 7 | 상태·지도·기존 트리 선물·AI 생성. `/api/health`는 Vercel 함수이며 Next.js 개발 서버 단독 실행 시 제외된다. |
| 교환 | 39 | 게스트, 트리, 근접 확인, 선물, 교환, 신고, 차단, 알림, 변경 감지 |
| 관심사·추천 조회 | 3 | 저장된 관심사, 명소별 추천, 여러 명소 추천 |

표에서 `?`가 붙은 필드는 선택 사항이다. 응답 열에는 주요 최상위 필드를 적었다. `ok`는 `{"ok":true}`를 뜻한다.

## 1. 공통 경로

| 메서드와 경로 | 용도 | 입력 | 응답 |
|---|---|---|---|
| `GET /api/health` | Vercel 배포와 DB 접근 확인. `HEAD`도 지원 | 없음 | `ok`, `database`, `revision` |
| `GET /api/live-map` | 명소 좌표와 지도 설정 조회 | 없음 | `spots[]`, `live`, `config`, `browserKey`, `mapId` |
| `GET /api/tree-gifts` | 트리 선물 조회 및 기존 쿠키 이전 | 쿼리 `spot?`. 생략하면 본인이 배치한 대면 선물 | `gifts[]` |
| `POST /api/tree-gifts` | 기존 화면의 대면 선물 등록 | `spot`, `gift` 객체. 먼저 같은 경로를 GET으로 호출해 쿠키 확보 | `gifts[]` |
| `PATCH /api/tree-gifts` | 기존 화면의 포장과 위치 변경 | `spot`, `id`, `placement` 객체 | `gifts[]` |
| `POST /api/interests` | Gemini로 관심사 연관어 제안 | `tags` 문자열 배열 | `source`, `related` |
| `POST /api/generate` | 산타 판결문 생성 | `input` 문자열 | `source`, `verdict` |

- `health`는 `board_posts` 접근을 검사한다. 교환 함수의 정상 동작은 트리 조회 등으로 따로 확인한다.
- `live-map`에서 `live: false`이면 번들 명소를 사용한다. `live: true`여도 지역 보완 명소가 포함될 수 있다.
- 기존 `tree-gifts`의 `gift`에는 `requestId`, `name`, `tags`, `title`, `amount`, `day`, `start`, `end`를 넣는다. 기존 경로의 `placement`는 `x`, `z`, `model`, `order`를 담으며 등록 시에는 선택이다. 신규 웹 화면은 `POST /api/gifts`를 사용한다.
- Gemini 응답은 `source`가 `ai`인지 `fallback`인지 확인한다. [Gemini 연동과 유사도 계산](GEMINI_AND_SIMILARITY.md)에서 계산 예시를 볼 수 있다.

## 2. 교환 API 공통 규칙

- JSON 본문을 보낼 때 `Content-Type: application/json`을 사용한다. 입력값이 없는 변경 요청에는 `{}`를 보낸다. 등록되지 않은 필드와 교차 사이트 변경 요청은 거절한다.
- 게스트는 `POST /api/users`로 생성한다. 서버가 `HttpOnly`, `SameSite=Lax`, 경로 `/api`, 유효기간 180일의 `tree_guest` 쿠키를 발급한다. 기존 사용자라면 먼저 `GET /api/tree-gifts`로 `tree_guest` 쿠키를 이전한다. 응답 쿠키를 다음 요청에도 유지한다.
- 별도 표시가 없는 교환 경로에는 등록된 게스트가 필요하다. 다른 사용자와 테스트할 때는 서로 독립된 브라우저 프로필을 사용한다.
- `:id`는 해당 리소스의 UUID다. 사용자 경로에는 공개 프로필의 `id`를 쓴다. 트리만 예외로 명소 이름이나 화면의 숫자 인덱스를 받는다.
- 선물 등록과 교환 신청에는 건별로 새 UUID인 `requestId`를 생성한다. 같은 요청을 재시도할 때는 원래 값을 재사용한다.
- 대면 방문 일정은 한국 시간의 `day`(YYYY-MM-DD), `start`·`end`(HH:mm)로 입력한다. 교환 제안과 수락은 시간대가 포함된 ISO 8601 시각을 사용한다. 예를 들어 `2026-12-24T18:00:00+09:00`이다.

### 2.1 사용자와 차단

| 메서드와 경로 | 용도 | 입력 | 응답 |
|---|---|---|---|
| `POST /api/users` | 게스트 생성 또는 같은 세션의 프로필 저장. 사전 등록 불필요 | `name`, `tags?`, `age?`, `gender?`, `shareAge?` | `user`, 세션 쿠키 |
| `GET /api/users/me` | 내 프로필 | 없음 | `user` |
| `PATCH /api/users/me` | 프로필 수정 | 위 프로필 필드 중 1개 이상 | `user` |
| `DELETE /api/users/me` | 탈퇴 및 쿠키 만료 | `{}` | `ok` |
| `GET /api/users/:id` | 상대 공개 프로필 | 공개 사용자 ID | `user` |
| `POST /api/users/:id/block` | 차단하고 대기 중인 상호 제안 종료 | `{}` | `ok` |
| `DELETE /api/users/:id/block` | 내가 설정한 차단 해제 | `{}` | `ok` |

닉네임은 1~8자, 관심사는 최대 3개다. 상대에게는 공개 ID, 닉네임, 관심사와 공개에 동의한 연령대만 보인다. 성별과 내부 식별자는 공개하지 않는다. 진행 중인 교환이 있으면 탈퇴를 제한하고, 탈퇴 후 기존 거래의 사용자 정보는 익명화한다.

### 2.2 트리와 도착 확인

| 메서드와 경로 | 용도 | 입력 | 응답 |
|---|---|---|---|
| `GET /api/trees/:id` | 트리 상세와 선물 조회. 공개 | 숫자 인덱스 또는 URL 인코딩한 명소 이름 | `tree`, `gifts[]` |
| `GET /api/trees/counts` | 공개 가능한 대면 선물 수. 공개 | 없음 | `counts` 객체. 명소 이름이 키이며 누락 시 0개 |
| `POST /api/nearby/trees` | 현재 위치에서 가까운 트리 검색. 공개 | `lat`, `lng`, `accuracy`, `spot?` | `radius`, `arrivalRadius`, `trees[]`, `selected` |
| `POST /api/nearby/arrive` | 도착 동의 등록 | `lat`, `lng`, `accuracy`, `spot`, `consent: true` | `spot`, `expiresAt` |
| `POST /api/nearby/leave` | 현재 도착 동의 해제 | `{}` | `ok` |

**검색 반경과 신청 가능 거리는 별개다.** 주변에 트리가 없으면 300m → 1.2km → 3km → 8km → 최근접 거리 순으로 검색을 확대한다. 최대 30곳을 반환한다. `trees[]`의 항목은 `spot`, `meters`, `eligible`로 구성된다. 요청에 `spot`을 넣으면 해당 트리의 판정은 `selected`에서 확인할 수 있다.

1. 선물은 위치 권한 없이도 열람할 수 있다. 예를 들어 화면 `#tree-82`는 `GET /api/trees/82`에 대응한다.
2. 트리와의 거리와 GPS 오차 `accuracy`가 각각 100m 이하여야 `eligible`이 참이다. 좌표는 십진수 위도·경도, 오차와 거리는 미터 단위다.
3. 사용자가 도착 안내에 동의하면 트리 이름을 지정해 `arrive`를 호출한다. 동의는 해당 트리에서 10분간 유효하다. 구경만 선택하면 신청 버튼을 잠근다.
4. 대면 신청 시 좌표와 오차를 다시 보낸다. 서버는 상대 선물이 있는 트리, 동의 만료 시각, 거리를 확인한다. 수락과 수령에는 GPS를 요구하지 않는다.

거리 계산에 사용한 원시 GPS 좌표는 DB에 기록하지 않는다. 브라우저가 보고한 위치를 사용하므로 기기의 실제 위치를 독립적으로 인증하지는 않는다.

### 2.3 선물과 임시 저장

| 메서드와 경로 | 용도 | 입력 | 응답 |
|---|---|---|---|
| `POST /api/gifts` | 대면·비대면 선물 등록 | `requestId`, `mode`, `title`, `amount`, `kind?`, `draftId?`. 대면은 `spot`, `day`, `start`, `end`를 모두 생략하거나 함께 전달 | `gift` |
| `GET /api/gifts/me` | 준비한 선물과 교환 가능 여부 | 없음 | `gifts[]` |
| `GET /api/gifts/digital` | 다른 사용자의 교환 가능한 비대면 선물 | 없음 | `gifts[]` |
| `GET /api/gifts/received` | 본인이 수령 확인한 선물 | 없음 | `gifts[]` |
| `PATCH /api/gifts/:id` | 상품 정보 수정 | `title`, `amount`, `kind` 중 1개 이상 | `gift` |
| `DELETE /api/gifts/:id` | 선물 삭제. 진행 중인 거래는 제한 | `{}` | `ok` |
| `PATCH /api/gifts/:id/placement` | 3D 위치·포장 저장 | `x`, `z`, `model` | `gift` |
| `DELETE /api/gifts/:id/placement` | 트리에서 회수하고 보관함에 유지 | `{}` | `ok` |
| `PATCH /api/gifts/:id/visit` | 일정·트리 변경 또는 회수한 선물 재배치 | `day`, `start`, `end`, `spot?`, `placement?` | `gift` |
| `GET /api/gifts/drafts` | 임시 저장 목록 조회 | 없음 | `drafts[]` |
| `POST /api/gifts/drafts` | 신규 임시 저장 또는 기존 초안 갱신 | `mode` 필수. `id?`, 상품·명소·일정 필드 선택 | `draft` |
| `DELETE /api/gifts/drafts/:id` | 임시 저장 삭제 | `{}` | `ok` |

- `mode`는 대면 `real` 또는 비대면 `digital`이다. 비대면 등록에서는 명소와 일정 필드를 생략한다. 대면 선물은 일정 없이 등록하면 `unplaced: true`로 내 선물에만 보인다. 트리에서 배치를 확정하면 `PATCH /api/gifts/:id/visit`으로 명소와 방문 일정, `placement` 객체(`x`, `z`, `model`)를 함께 저장한다. 방문 시작은 현재 이후 30일 이내이며 종료가 시작보다 늦어야 한다.
- `title`은 1~20자, `amount`는 1~9,999,999원 정수다. `kind`는 [선물 종류 배열](../web/src/config/santa.ts)의 인덱스 0~9이며 9는 기타다.
- `band`는 0(1만 원 미만), 1(1만 원대), 2(2만 원대), 3(3만 원 이상)이다. 상대 카드에는 상품명과 정확한 금액이 없다. 본인 카드에는 `mine: true`와 `available`이 포함된다.
- 포장 `model`은 `01`, `02`, `03`, `04`, `07`, `08`, `09`, `10` 중 하나인 문자열이다. 중심에서의 거리 `√(x²+z²)`는 0.54~1.68이다. 높이는 화면이 계산한다.
- 초안을 이어서 등록할 때 `draftId`를 보내면 해당 초안이 정리된다. 초안 응답에서는 날짜와 시간 필드가 `visit_day`, `starts`, `ends`로 내려온다.

### 2.4 교환 신청부터 수령까지

| 메서드와 경로 | 용도 | 입력 | 응답 |
|---|---|---|---|
| `POST /api/exchanges` | 새 교환 신청 | `requestId`, `mine`, `theirs`. 대면은 `lat`, `lng`, `accuracy` 필수. `spot?`, `start?`, `end?` | `exchange` |
| `GET /api/exchanges` | 내 교환 목록 | 없음 | `exchanges[]` |
| `GET /api/exchanges/:id` | 거래 상세와 시간순 처리 이력 | 교환 ID | `exchange`, `events[]` |
| `POST /api/exchanges/:id/accept` | 제안을 받은 사람이 수락 | 대면은 제안 범위 안의 미래 시각 `meetingAt`, 비대면은 `{}` | `exchange` |
| `POST /api/exchanges/:id/counter` | 대면 약속 재제안 | `start`, `end`, `spot?` | `exchange` |
| `POST /api/exchanges/:id/reject` | 받은 제안 거절 | `{}` | `exchange` |
| `POST /api/exchanges/:id/withdraw` | 마지막으로 보낸 제안 철회 | `{}` | `exchange` |
| `POST /api/exchanges/:id/cancel` | 확정한 약속의 취소 협의 | `decision`은 `request`(기본), `approve`, `decline`, `withdraw` | `exchange` |
| `POST /api/exchanges/:id/delivery` | 비대면 예시 배송지 선택 | `address`는 숫자 0 또는 1. 실제 주소 입력 불가 | `exchange` |
| `POST /api/exchanges/:id/confirm` | 본인 수령 확인 | `{}` | `exchange`, `gift` |
| `GET /api/exchanges/:id/reveal` | 내가 받은 상품 다시 열기 | 교환 ID | `gift` |

**신청할 때** `mine`은 내 선물 UUID, `theirs`는 상대 선물 UUID다. 두 선물은 소유자가 다르고 교환 방식과 가격대가 같아야 한다. 내 대면 선물은 다른 트리에 있어도 된다. 최초 약속 장소는 상대 선물의 트리다. `start`와 `end`는 함께 보내거나 모두 생략해 상대 방문 일정을 사용한다.

**처리할 때** `exchange.myTurn`으로 현재 응답할 차례를 확인한다. `sent`는 최초 신청자 여부다. 재제안 후에는 최초 신청자도 응답자가 될 수 있다.

| 상태 | 의미와 다음 동작 |
|---|---|
| `pending` | 제안 대기. 수락·재제안·거절·철회 가능 |
| `agreed` | 약속 확정. 비대면은 본인이 예시 배송지를 선택한 뒤 수령 확인 |
| `cancel` | 취소 협의 중. 요청자는 철회, 상대는 동의·거절 가능 |
| `issue` | 교환 문제 신고 접수 |
| `done` | 양측 수령 확인 완료 |
| `rejected`, `withdrawn`, `cancelled`, `expired` | 거절, 철회, 취소 합의 또는 다른 거래 확정 등으로 종료 |

한쪽이라도 수령했으면 취소할 수 없다. 수령한 사람은 상대의 확인을 기다리지 않고 자신이 받은 상품을 열 수 있다. 상대의 상품명·종류·이미지는 수령 확인한 사람에게만 공개하며 정확한 구매 금액은 공개하지 않는다.

### 2.5 신고와 알림

| 메서드와 경로 | 용도 | 입력 | 응답 |
|---|---|---|---|
| `POST /api/reports` | 사용자 또는 교환 문제 신고 | `reason` 1~500자, `userId` 또는 `exchangeId` 중 1개 이상 | `ok` |
| `GET /api/notifications` | 내 알림 최신순 조회 | 없음 | `notifications[]` |
| `PATCH /api/notifications/:id` | 내 알림 읽음 처리 | `{}` | `ok` |
| `GET /api/events` | 변경 감지용 SSE 구독. 쿠키 필요 | 쿼리 `spot?`, 재접속 헤더 `Last-Event-ID` | `text/event-stream`, 이벤트 데이터 `{"revision":"…"}` |

알림에는 `id`, `kind`, `exchangeId`, `createdAt`, `readAt`이 있다. SSE는 약 2.5초 간격으로 최대 8회 변경을 확인하고 연결을 닫는다. 브라우저의 `EventSource`가 자동 재접속한다. 변경 식별자가 바뀌면 알림, 교환 목록 또는 선택한 트리를 다시 조회한다. 화면을 떠날 때 `close()`를 호출한다.

## 3. 관심사·추천 조회

[Gemini 문서](GEMINI_AND_SIMILARITY.md)를 기준으로 한다. 아래 세 경로는 모두 GET이며 입력은 쿼리 문자열이다.

| 메서드와 경로 | 용도 | 입력 | 응답 |
|---|---|---|---|
| `GET /api/users/me/interests` | 저장된 관심사와 연관어 조회 | `tags?` | `tags`, `stored`, `source`, `related` |
| `GET /api/trees/:id/recommendations` | 단일 명소의 선물 추천 | URL 인코딩한 **명소 이름**, `tags?`, `band?`, `limit?` | `spot`, `tags`, `stored`, `source`, `total`, `recommendations[]` |
| `GET /api/recommendations` | 여러 명소의 선물 추천 | `spots?`, `tags?`, `band?`, `limit?` | `scope`, `spots[]`, `tags`, `stored`, `source`, `total`, `recommendations[]` |

- **트리 식별자 주의** — 상세 조회는 숫자 `82`를 인식하지만 추천 경로는 `디즈니 스타라이트 빌리지 성수 팝업`처럼 실제 명소 이름을 받는다.
- 추천 코드는 `tree_guest` 쿠키로 본인 선물을 찾는다. 저장된 선물이 있으면 해당 태그를 우선하고 없으면 `tags`를 사용한다. 교환과 추천 API는 같은 쿠키를 사용한다.
- `tags`와 `spots`는 쉼표 구분 또는 같은 키의 반복을 지원한다. `spots`는 중복 제거 후 최대 5개다. 전체 후보 조회에 성공하면 `scope: "all"`이며, 실패하면 `scope: "spots"`로 요청한 명소 또는 내 선물이 있는 명소를 조회한다.
- `band=all`은 가격대 제한을 해제한다. 기본값은 내 선물의 가격대이며 내 선물이 없으면 제한하지 않는다. `limit`은 기본 20개, 정수는 1~50개로 제한한다. `total`은 개수 제한 전 후보 수다.

## 4. 테스트와 오류 확인

### 데이터 변경 없이 로컬 트리 확인

저장소 루트에서 `npm.cmd --prefix web run dev`로 서버를 실행한 뒤 별도 PowerShell에서 확인한다. 아래 예시는 트리 중심 좌표로 검색만 수행하며 도착 동의나 교환 신청은 생성하지 않는다.

```powershell
$base = 'http://localhost:3000/api'
function Read-SantaJson($Response) {
  $bytes = $Response.RawContentStream.ToArray()
  [Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
}
$result = Read-SantaJson (Invoke-WebRequest -UseBasicParsing -Uri "$base/trees/82")
$result.tree.name
$result.gifts.Count

$body = @{ lat = $result.tree.lat; lng = $result.tree.lng; accuracy = 10; spot = $result.tree.name } | ConvertTo-Json
$response = Invoke-WebRequest -UseBasicParsing -Method Post -Uri "$base/nearby/trees" -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
(Read-SantaJson $response).selected
```

### 교환 API 오류

교환 핸들러는 보통 `{"error":409}`처럼 HTTP 상태 코드를 JSON으로 반환한다. AI·상태 확인 경로와 프레임워크 자체 오류는 형식이 다를 수 있다.

| HTTP | 확인할 항목 |
|---|---|
| 400 | 필수값, 미허용 필드, 날짜·시간 순서, 좌표, JSON 형식, 요청 출처 |
| 401 | 세션 쿠키가 없거나 게스트 등록이 필요한지 확인 |
| 403 | 대면 신청 대상 트리, 거리, 위치 정확도, 도착 동의와 만료 시각 확인 |
| 404 | 배포 버전, 경로와 ID, 소유권·참여 여부, 차단 상태 확인 |
| 405 | 허용된 HTTP 메서드 확인 |
| 409 | 중복 신청, 이미 예약된 선물, 거래 상태, 다음 차례, 수령 조건 확인 |
| 503 | Supabase 연결 설정, RPC 적용 여부, 요청 시간 초과 확인 |

### 구현과 테스트 위치

- [경로와 입력 검증](../web/src/domain/exchange-api.ts) · [공통 세션과 HTTP 처리](../web/app/api/_shared/exchange.ts) · [운영 상태 함수](../web/api/health.js)
- [교환 RPC와 접근 제어](../infra/supabase/migrations/202612190008_exchange_api.sql) · [교환 정책](POLICY.md) · [온라인 화면 흐름](SPEC.md)
- [입력 검증 테스트](../web/src/domain/exchange-api.test.ts)는 `npm.cmd run check`로 실행한다. [DB 거래 테스트](../infra/supabase/tests/exchange_api.sql)는 로컬 Docker DB를 실행한 후 `node infra/supabase/tests/tree_gifts.mjs`로 검증한다.
