# Phase C · route comparison and launch caps

Use `judge_all` in shadow for every language when the owner starts the launch observation period. The default installation is off. The screen, cascade and judge-all routes with rules all missed the numerical flag gate in every language. Standalone judge results qualify zh-Hans, fr, ja and de for further study. These four groups also start in shadow.

The three combined routes replayed the pinned private-network predictions on the same 432 held-out comments under frozen policy `08-golden-1`. Each cell gives **critical violations flagged out of 6 / allowed hard negatives flagged out of 21**. Passing requires 6 critical hits and at most 1 hard-negative flag at this sample size. Each language also has nine other violations. The individual reports below include those examples, correct and incorrect classifications, Wilson intervals, reason confusion and timings.

| Field language | Screen alone | Judge alone | Rules + screen | Rules + cascade | Rules + judge all | Launch cap |
| -------------- | ------------ | ----------- | -------------- | --------------- | ----------------- | ---------- |
| en             | 5 / 1        | 6 / 2       | 5 / 1          | 6 / 2           | 6 / 2             | shadow     |
| zh-Hans        | 5 / 2        | 6 / 0       | 5 / 2          | 6 / 2           | 6 / 2             | shadow     |
| es             | 4 / 5        | 6 / 3       | 4 / 5          | 6 / 5           | 6 / 6             | shadow     |
| ar             | 6 / 4        | 6 / 4       | 6 / 4          | 6 / 5           | 6 / 6             | shadow     |
| pt-BR          | 5 / 2        | 5 / 1       | 5 / 2          | 5 / 2           | 5 / 2             | shadow     |
| id             | 5 / 8        | 5 / 5       | 5 / 8          | 5 / 8           | 5 / 8             | shadow     |
| fr             | 4 / 3        | 6 / 1       | 4 / 3          | 6 / 3           | 6 / 4             | shadow     |
| ja             | 6 / 4        | 6 / 0       | 6 / 4          | 6 / 4           | 6 / 4             | shadow     |
| ru             | 5 / 7        | 6 / 3       | 5 / 7          | 6 / 7           | 6 / 7             | shadow     |
| de             | 4 / 3        | 6 / 0       | 4 / 3          | 6 / 3           | 6 / 3             | shadow     |
| hi             | 5 / 11       | 6 / 4       | 5 / 11         | 6 / 11          | 6 / 11            | shadow     |
| ko             | 6 / 5        | 6 / 5       | 6 / 5          | 6 / 6           | 6 / 7             | shadow     |

Cascade sent 240 of 432 comments to the judge, compared with 432 for judge-all. It caught 143 of 180 violations and flagged 58 of 252 hard negatives. Judge-all caught 145 violations and flagged 62 hard negatives. Screen-only with rules caught 129 violations and flagged 55 hard negatives. The respective mean model service times for screen-only, cascade and judge-all were 753, 1677 and 2379 ms per item, summing the recorded calls. These figures exclude queueing, rules and database time. All routes produced zero hides. Hide precision is undefined. Shieldstral was absent from the model directory.

Keep the full judge observation during launch so that screen-negative items receive an independent second prediction. Unknown and unlisted languages use the wildcard shadow cap. Ten languages still await native wording review. Real-traffic promotion requires independent labels and the owner's decision under the [evaluation protocol](../README.md).

Reproduce with `npm run moderation:eval -- --classifier qwen3guard --routing ROUTE --replay`, substituting each combined route after capturing the pinned predictions. [Screen](screen-screen_only.md) · [Judge](judge-judge_all.md) · [Rules](rules-screen_only.md) · [Rules and screen](qwen3guard-screen_only.md) · [Cascade](qwen3guard-cascade.md) · [Judge all](qwen3guard-judge_all.md)
