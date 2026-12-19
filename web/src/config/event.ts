// 09:30 키워드 공개 후 SECOND_KEYWORD만 바꾸면 프롬프트와 화면에 반영된다.
export const FIRST_KEYWORD = "CHRISTMAS";
export const SECOND_KEYWORD = "솔로";

// 모델 이름은 비밀값이 아니라서 환경변수가 아닌 여기서 정한다. gemini-2.5-flash는 새 키에서 404를 준다.
export const AI_MODEL = "gemini-3.5-flash-lite";

export const LIMITS = {
  inputMaxChars: 1000,
  aiTimeoutMs: 12_000,
} as const;
