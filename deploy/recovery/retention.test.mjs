import assert from "node:assert/strict";
import { retained } from "./archive.mjs";

const now = Date.UTC(2026, 0, 31, 2);
const name = (time) => time + "-0123456789abcdef.ipx";
const daily = Array.from({ length: 400 }, (_, i) => name(now - i * 86400000));
const keep = retained([...daily, name(now - 1000)], now);
assert.equal(keep.size, 41); // January's monthly is also the newest daily.
for (const key of daily.slice(0, 30)) assert.ok(keep.has(key));
assert.ok(!keep.has(daily[30]));
for (let month = 1; month <= 11; month++) assert.ok(keep.has(name(Date.UTC(2025, month + 1, 0, 2))));
assert.throws(() => retained(["foreign-file"], now));
