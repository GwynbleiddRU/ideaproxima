import { createHmac } from "node:crypto";
import type { Page } from "@playwright/test";

/** Enter the provisioned key as an independent authenticator would, then save one recovery code. */
export async function enrolAuthenticator(page: Page) {
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const key = await page
    .locator("code")
    .filter({ hasText: /^[A-Z2-7]{32}$/ })
    .innerText();
  const bits = Array.from(key, (ch) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch).toString(2).padStart(5, "0"),
  ).join("");
  const seed = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const mac = createHmac("sha1", seed).update(counter).digest();
  const code = (mac.readUInt32BE(mac[19]! & 15) & 0x7fffffff) % 1_000_000;
  await page.getByLabel("6-digit code").fill(String(code).padStart(6, "0"));
  await page.getByRole("button", { name: "Confirm setup" }).click();
  const recovery = await page.locator("li code").first().innerText();
  await page.getByRole("button", { name: "I’ve saved my codes" }).click();
  return recovery;
}
