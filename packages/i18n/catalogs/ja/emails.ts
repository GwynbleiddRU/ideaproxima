export const emails = {
  moderation: "モデレーションの決定",
  moderationSummary:
    "結果 {outcome}。ポリシーコード {reason}。{automated, select, yes {自動判定による決定です。} other {モデレーターが審査しました。}}",
  moderationAppeal:
    "アカウントのモデレーション受信箱から6か月以内に異議を申し立てられます。ログインできない場合は、決定番号 {id} を添えて運営者にご連絡ください。",
} as const;
