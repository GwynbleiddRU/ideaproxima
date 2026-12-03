export const emails = {
  moderation: "운영 검토 결과",
  moderationSummary:
    "결과 {outcome}. 정책 코드 {reason}. {automated, select, yes {자동으로 내려진 결정입니다.} other {운영자가 검토했습니다.}}",
  moderationAppeal:
    "6개월 이내에 계정의 운영 알림함에서 이의를 제기할 수 있습니다. 로그인할 수 없다면 운영자에게 연락하여 결정 번호 {id}를 알려 주세요.",
} as const;
