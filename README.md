# yapyap

[배포 상태](https://yapyap-chi.vercel.app/api/health) · [GitHub Actions](https://github.com/guswlsdl0121/yapyap/actions)

## 로컬 실행

Docker와 Node.js 24를 준비하고 저장소 루트에서 실행하세요.

```sh
node infra/setup.cjs
docker compose -f infra/compose.yaml up -d --wait
docker compose -f infra/compose.yaml ps
node --test infra/health.test.cjs
```

첫 명령은 로컬 비밀번호를 `infra/.env`에 한 번만 생성합니다. PostgreSQL은 `127.0.0.1:55433`에 연결하며 사용자와 DB 이름은 모두 `yapyap`입니다. Redis는 `127.0.0.1:56380`입니다. 포트가 겹치면 `infra/.env`에 `LOCAL_DB_PORT`와 `LOCAL_CACHE_PORT`를 지정하세요.

종료할 때는 `docker compose -f infra/compose.yaml down`을 실행하세요. PostgreSQL 볼륨과 비밀번호 파일은 함께 보존하세요.

## 배포

- Vercel은 `web/`만 배포합니다. 루트 주소를 상태 확인 API로 연결해 두었습니다. 첫 화면을 추가할 때 `web/vercel.json`에서 해당 rewrite를 제거하세요.
- PR에서는 Actions가 API 테스트와 Compose 설정을 검사합니다. Vercel 미리보기는 별도로 진행되며 외부 기여자는 승인이 필요할 수 있습니다.
- `main`에 푸시하면 Vercel이 자동 배포합니다. Actions가 배포 커밋과 DB 연결을 확인합니다. 검사 실패가 자동 배포를 막거나 되돌리지는 않습니다.
- `/api/health`는 Vercel의 `SUPABASE_URL`과 `SUPABASE_PUBLISHABLE_KEY`로 기존 개발용 Supabase의 `board_posts` 테이블에 HEAD 요청을 보냅니다. 데이터는 읽어 오지 않습니다. 로컬 PostgreSQL과 별개이며 새 테이블로 전환할 때 이 경로도 갱신하세요.
- 인증 파일과 API 키는 커밋하지 마세요. 원격 DB 쓰기와 마이그레이션은 자동화하지 않았습니다.
