import assert from "node:assert/strict";
import { retained, storageEnv } from "./archive.mjs";

const client = storageEnv("https://access%40id:key%2B%2F%3D@storage.example:9443", "eu-west-1");
assert.equal(client.RCLONE_CONFIG_VAULT_ENDPOINT, "https://storage.example:9443");
assert.equal(client.RCLONE_CONFIG_VAULT_ACCESS_KEY_ID, "access@id");
assert.equal(client.RCLONE_CONFIG_VAULT_SECRET_ACCESS_KEY, "key+/=");
assert.equal(client.RCLONE_CONFIG_VAULT_REGION, "eu-west-1");
assert.equal(client.RCLONE_CONFIG_VAULT_NO_CHECK_BUCKET, "true");
assert.ok(Object.keys(client).every((key) => /^(PATH$|HOME$|RCLONE_CONFIG_VAULT_)/.test(key)));
assert.equal(storageEnv("http://id:key@fixture-store:9000").RCLONE_CONFIG_VAULT_REGION, "us-east-1");
for (const url of [
  "http://id:key@storage.example",
  "http://id:key@fixture-store:9001",
  "https://storage.example",
  "https://id:key@storage.example/path",
  "https://id:key@storage.example/?other=value",
]) {
  assert.throws(() => storageEnv(url));
}

const now = Date.UTC(2026, 0, 31, 2);
const name = (time) => time + "-0123456789abcdef.ipx";
const daily = Array.from({ length: 400 }, (_, i) => name(now - i * 86400000));
const keep = retained([...daily, name(now - 1000)], now);
assert.equal(keep.size, 41); // January's monthly is also the newest daily.
for (const key of daily.slice(0, 30)) assert.ok(keep.has(key));
assert.ok(!keep.has(daily[30]));
for (let month = 1; month <= 11; month++) assert.ok(keep.has(name(Date.UTC(2025, month + 1, 0, 2))));
assert.throws(() => retained(["foreign-file"], now));
