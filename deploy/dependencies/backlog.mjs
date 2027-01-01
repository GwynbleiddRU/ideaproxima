// Historical clocks, including fixes recorded before automation. See launch-risks.md.
const initial = "2026-11-15T20:25:55Z";
const fixes = "b743d8c6cd7156a18e068347cb147b20161cce30";
const yaml = "4d7c896327882fe3c1792a5d39bf6d6df01caa87";
const entries = [
  ["fchq-xxfc-3c5m", "hono", "low", "2026-12-12T13:22:23Z", "runtime"],
  ["3924-r96c-gp9w", "minimatch", "low", "2026-11-30T19:39:25Z"],
  ["px8p-9vwx-vf98", "fflate", "moderate", "2026-07-22T09:32:13Z", "runtime", "2026-12-14T15:09:34Z"],
  ["2xrw-5p2q-h55j", "js-yaml", "high", "2026-12-06T18:12:18Z"],
  ["2mvf-44v5-7m6v", "minimatch", "low", "2026-12-07T18:05:52Z"],
  ["49wm-jrhm-7jr8", "minimatch", "low", "2026-12-08T18:11:53Z"],
  ["x3pc-7mcg-p4r2", "minimatch", "moderate", "2026-12-17T17:27:26Z"],
  ["69rp-mmxg-f33g", "minimatch", "moderate", "2026-12-25T00:36:06Z"],
  ["69rp-mmxg-f33g", "@isaacs/nonrecursive-glob-match", "moderate", "2026-12-25T00:36:06Z"],
  ["p9q2-3w37-w9wr", "minimatch", "moderate", "2026-12-25T21:54:00Z"],
];

export const backlog = entries.map(
  ([id, component, severity, notice, exposure = "build", firstUse = initial]) => ({
    id: "GHSA-" + id,
    component,
    severity,
    notice,
    exposure,
    firstUse,
    revision: component === "js-yaml" ? yaml : fixes,
  }),
);
