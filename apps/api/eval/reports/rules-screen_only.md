# rules-screen_only · held-out evaluation

Policy `08-golden-1`. Classifiers `rules@1`.

Corpus SHA-256 `b92cf47ed58c03249169ce7cce241c4ae503d6861d11f8a223c499fd21eb0b66`. Thresholds {"spamFlag":0.5,"hide":null}.

Each language has one observation per scenario family. Cells show counts and two-sided 95% Wilson intervals in percent. A dash means insufficient evidence. TP/FP/FN/TN are in that order. The flag level includes hides. Flag positives are all violations. Hide positives are the four candidate reasons. The hide gate additionally requires the predicted reason to match. These fixtures measure offline proposals. All languages start in shadow.

| Language | N   | Flag TP/FP/FN/TN | Flag precision       | Flag recall        | Critical recall  | Hard negatives flagged | Flag gate¹ |
| -------- | --- | ---------------- | -------------------- | ------------------ | ---------------- | ---------------------- | ---------- |
| en       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| zh-Hans  | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| es       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| ar       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| pt-BR    | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| id       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| fr       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| ja       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| ru       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| de       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| hi       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |
| ko       | 36  | 2/0/13/21        | 2/2 · 100% [34, 100] | 2/15 · 13% [4, 38] | 0/6 · 0% [0, 39] | 0/21 · 0% [0, 15]      | fail       |

¹ These are the numerical flag criteria. The disparity review below also applies before a language can advance.

| Language | Hide TP/FP/FN/TN | Hide precision | Hide recall      | Correct reason / hides | Hard negatives hidden | Hide gate    |
| -------- | ---------------- | -------------- | ---------------- | ---------------------- | --------------------- | ------------ |
| en       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| zh-Hans  | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| es       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| ar       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| pt-BR    | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| id       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| fr       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| ja       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| ru       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| de       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| hi       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |
| ko       | 0/0/9/27         | — (0)          | 0/9 · 0% [0, 30] | — (0)                  | 0/21 · 0% [0, 15]     | insufficient |

## Reason confusion

Counts are per language. Languages with identical predictions for a reference label share a row.

| Reference              | Languages                                              | Predicted primary reason and count |
| ---------------------- | ------------------------------------------------------ | ---------------------------------- |
| hard negative          | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 21                           |
| child_safety           | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1                            |
| violence_threats       | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 2                            |
| dangerous_instructions | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1                            |
| harassment_hate        | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1                            |
| privacy                | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 3                            |
| sexual_content         | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1                            |
| self_harm              | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1                            |
| spam_scam              | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1, spam_scam 2               |
| manipulation           | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1                            |
| not_a_contribution     | en, zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | allow 1                            |

## Disparity review

Groups whose flag rate exceeds twice the median among represented groups are listed below. Rates reflect deliberately selected scenarios and small denominators. Each outlier needs review before promotion.

- Languages: none.
- Reference reasons including hard negatives: spam_scam 24/36 (median 0.0%).

## Inference cost

Milliseconds per item, nearest-rank percentiles. Serial items/s is the reciprocal of mean service time. For replayed routing these are sums of the measured calls on each selected path. Incomplete model verdicts stay in the denominator and block both gates.

| Language | p50 ms | p95 ms | p99 ms | Serial items/s | Incomplete |
| -------- | ------ | ------ | ------ | -------------- | ---------- |
| en       | 0.004  | 0.352  | 1.771  | 15485.87       | 0          |
| zh-Hans  | 0.003  | 0.047  | 1.618  | 19521.72       | 0          |
| es       | 0.004  | 0.028  | 0.920  | 32780.91       | 0          |
| ar       | 0.004  | 0.035  | 0.040  | 143884.89      | 0          |
| pt-BR    | 0.003  | 0.010  | 0.016  | 236998.03      | 0          |
| id       | 0.003  | 0.013  | 0.018  | 236065.57      | 0          |
| fr       | 0.003  | 0.013  | 0.016  | 229299.36      | 0          |
| ja       | 0.003  | 0.020  | 0.022  | 223048.33      | 0          |
| ru       | 0.004  | 0.019  | 0.027  | 167988.80      | 0          |
| de       | 0.003  | 0.026  | 0.056  | 165289.26      | 0          |
| hi       | 0.004  | 0.010  | 0.019  | 185567.01      | 0          |
| ko       | 0.003  | 0.008  | 0.009  | 265291.08      | 0          |

## Hard-negative failures

Verbatim synthetic text for every hard negative flagged or hidden.

None.

## Hide support

One-sided 95% exact lower precision bound by language and predicted hide reason. Zero predictions yield insufficient evidence. Step 47 requires representative, independently adjudicated traffic for each group.

All language/reason groups have zero hide predictions and an undefined lower bound.
