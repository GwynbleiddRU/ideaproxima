export const emails = {
  moderation: "审核决定",
  moderationSummary:
    "结果 {outcome}。政策代码 {reason}。{automated, select, yes {此决定由系统自动作出。} other {此决定由审核员作出。}}",
  moderationAppeal:
    "你可以在六个月内通过账户中的审核收件箱申诉。如果无法登录，请联系运营方并提供决定编号 {id}。",
} as const;
