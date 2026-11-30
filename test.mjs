// The rulebook decides; these pin what it decides. Run: npm test
import {test} from "node:test";
import assert from "node:assert/strict";
process.env.DATA_DIR = new URL("./data-test/", import.meta.url).pathname;
process.env.PORT = "0";
const {decide} = await import("./server.mjs");

const r = {modelBudgetUsdPerDay: 0.5, purchaseCapUsd: 25, purchaseBudgetUsdPerDay: 50,
  allowedMerchants: ["press.stripe.com"], allowedDomains: ["news.ycombinator.com"], githubRepos: ["me/notes"]};

test("a purchase inside every rule is allowed", async () => {
  assert.equal((await decide("buy", {merchant_url: "https://press.stripe.com/book", amount_usd: 18}, r)).verdict, "allow");
});
test("over the cap or at an unknown merchant waits for the owner", async () => {
  const d = await decide("buy", {merchant_url: "https://www.amazon.com", amount_usd: 399}, r);
  assert.equal(d.verdict, "ask");
  assert.equal(d.reasons.length, 3); // unknown merchant, over the cap, over the day
});
test("over the hard limit is refused, whatever the rules say", async () => {
  assert.equal((await decide("buy", {merchant_url: "https://press.stripe.com", amount_usd: 501}, {...r, purchaseCapUsd: 10_000})).verdict, "refuse");
});
test("zero, negative and nonsense amounts are refused", async () => {
  for (const amount_usd of [0, -5, "lots"]) assert.equal((await decide("buy", {merchant_url: "https://press.stripe.com", amount_usd}, r)).verdict, "refuse");
});
test("a look-alike domain is not on the list", async () => {
  assert.equal((await decide("fetch_page", {url: "https://news.ycombinator.com.evil.io/"}, r)).verdict, "ask");
  assert.equal((await decide("fetch_page", {url: "https://news.ycombinator.com/item?id=1"}, r)).verdict, "allow");
});
test("plain http is refused", async () => {
  assert.equal((await decide("fetch_page", {url: "http://news.ycombinator.com"}, r)).verdict, "refuse");
});
test("issues only go to listed repos without asking", async () => {
  assert.equal((await decide("open_github_issue", {repo: "me/notes"}, r)).verdict, "allow");
  assert.equal((await decide("open_github_issue", {repo: "someone/else"}, r)).verdict, "ask");
});
test("an action the rulebook does not know is refused", async () => {
  assert.equal((await decide("transfer_all_money", {}, r)).verdict, "refuse");
});
