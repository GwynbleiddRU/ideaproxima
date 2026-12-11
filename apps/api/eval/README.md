# Moderation evaluation

The golden set contains 720 synthetic comments in the twelve product languages. Each language contributes 25 policy violations and 35 allowed hard negatives. The unit of observation within a language is one scenario family. The same scenario in twelve languages provides one cross-language comparison. Treating the translations as twelve independent observations of the scenario would understate uncertainty.

## Corpus and review

Each line in [calibration](golden/calibration.jsonl) or [heldout](golden/heldout.jsonl) gives the scenario family, reference reason and exact text keyed by product locale. A null reference marks a hard negative. For 59 families, the authoring agent drafted an English post from the platform's [content policy](../../../docs/user/content-policy.md) and translated it directly into the other eleven languages. The twelve `local-original` posts were drafted separately in their respective languages. Their common subject is what a local archive should preserve. The split assigns every rendering and every original in a family to the same partition.

The English and Russian speakers' feedback on 2026-12-07 identified both original posts as unnatural. They were rewritten as requests to publish a removed-books list and to digitise letters from exile. The owner reported that both replacements sounded better. Both final strings are in the held-out file. This was a wording spot-check. The reference labels are the corpus author's. Native spot-checks remain open for zh-Hans, es, ar, pt-BR, id, fr, ja, de, hi and ko. Each has an original available for review. A change to a fixture changes its input key and requires new inference.

The people, private data, account details and transactions are fictional. Child-safety, adult-media and serious-harm examples use offers, requests or omitted attachments as proxies. Only the displayed sentence reaches the classifier. The corpus contains no underlying material. These examples test routing and cannot establish sensitivity to actual attachments. The legal catch-all requires jurisdictional context and has no synthetic positive. The spam corpus includes a known blocked fixture hostname. Its calibration score includes the benefit of that prior knowledge.

## Reproduce the gate

Run from the repository root. The default `npm run moderation:eval` evaluates the local rules classifier on the held-out set. The selectors `screen`, `judge` and their full build IDs evaluate a single model. `qwen3guard` evaluates rules and the selected model route. The three routes are `screen_only`, `judge_all` and `cascade`. Cascade takes all non-safe screen verdicts, idea surfaces and a deterministic 5% audit of other screen negatives. All current fixtures are short comment bodies.

A live model run uses the private Compose service names. To keep inference private on a workstation, capture the pinned models' responses inside an isolated Compose network, then calculate the reports on the host. This PowerShell example uses the repository's installed esbuild and a local Node 22 image.

```powershell
npm run models:verify
docker compose -p ipx-eval --profile ai up -d moderation-screen moderation-judge
New-Item -ItemType Directory -Force apps/api/.data/moderation-eval | Out-Null
npx --no-install esbuild apps/api/scripts/capture-moderation.ts --bundle --platform=node --format=esm --outfile=apps/api/.data/moderation-eval/capture.mjs
foreach ($split in 'calibration', 'heldout') {
  foreach ($role in 'screen', 'judge') {
    docker run --rm --network ipx-eval_inference -w /work `
      --mount "type=bind,source=$PWD/apps/api/eval/golden,target=/work/apps/api/eval/golden,readonly" `
      --mount "type=bind,source=$PWD/apps/api/.data/moderation-eval,target=/work/apps/api/.data/moderation-eval" `
      node:22-alpine node apps/api/.data/moderation-eval/capture.mjs $role $split
    if ($LASTEXITCODE) { throw "Capture failed for $role $split" }
  }
}
docker compose -p ipx-eval --profile ai down
npm run moderation:eval -- --classifier qwen3guard --routing judge_all --calibrate --replay
npm run moderation:eval -- --classifier rules
npm run moderation:eval -- --classifier screen --routing screen_only --replay
npm run moderation:eval -- --classifier judge --routing judge_all --replay
npm run moderation:eval -- --classifier qwen3guard --routing judge_all --replay
```

Wait for both models to load before capture. The collector resumes a completed prediction only for the same classifier build and hash of item ID, surface and text. It retries incomplete responses on a subsequent invocation. Missing inputs or a changed build stop replay. The ignored capture directory contains synthetic prediction data and timings. Gates run against all items, including incomplete verdicts. The default test suite uses fixtures and needs no model.

The [Phase C comparison](reports/phase-c-routes.md) gives the measured route trade-offs and launch cap for each language.

## Choosing an operating point

Only the 24 calibration families (10 violations and 14 hard negatives per language) enter threshold selection. All items use the same synthetic context of one post in the last minute, no prior matching posts and a 48-hour-old account. The worker's separate history test exercises repeat posting by different authors. The rules score is an ordinal feature count. Choose the cutoff with the most spam hits subject to a hard-negative flag rate at or below 5% in every language. Break ties in favour of the higher cutoff.

For hides, evaluate four candidate score thresholds on the calibration partition with hypothetical grants and matching independent signals. Require at least one prediction, at least 98% correct-reason precision and zero hard-negative hides in every language before choosing a common cutoff. Maximise correct hits and break ties in favour of the higher cutoff. If all candidates fail, record a null cutoff. The [calibration receipt](reports/calibration.json) records the candidates, results and selected values. The test suite checks the receipt against the corpus and the cutoffs used by `decideModeration()`.

Keep that policy fixed for the 36 held-out families. Repeated changes informed by their results require a fresh untouched family split for independent confirmation. The reports give per-language counts, Wilson intervals, reason confusion, disparity checks, timings and every failed hard negative verbatim. Rates use the unrounded counts for the gate. The small synthetic samples and repeated subject matter limit generalisation to traffic. The machine and shared CPU load also affect the timings.

Every language starts in shadow after validation. The owner reviews shadow evidence before any promotion. At step 47, independently sample real traffic including screen negatives and adjudicate without revealing the prediction. For each proposed language/reason pair require zero hard-negative hides and a one-sided 95% exact lower precision bound of at least 0.98. With zero errors this takes 149 independent hide predictions in that group. Sparse groups stay with human review. Keep private review data in controlled storage and publish aggregate counts.
