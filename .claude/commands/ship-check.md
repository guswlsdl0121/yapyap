---
description: 제출 전 점검 (16:00 이후)
---
다음을 순서대로 실행하고 결과를 표로 보고해. 실패 항목은 고칠 방법을 제안만 하고 새 기능은 넣지 마.
1. `npm run check`
2. `npm run build`
3. GEMINI_API_KEY 없이 `/api/generate`가 fallback으로 200을 주는지 (로컬 dev 서버에서 curl)
4. `npm run history:scan`
5. 사람에게 확인 요청할 항목: 배포 URL을 시크릿 창과 휴대폰에서 열기, "예시로 바로 해보기" 동작, 결과 공유 링크, 보고서 PDF 1페이지, 조원 4명 대화 기록 수집
