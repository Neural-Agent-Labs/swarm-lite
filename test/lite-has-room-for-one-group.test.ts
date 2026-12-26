/**
 * SWARM Lite is the limited edition: eight workers online at once and twenty
 * accounts. A machine that is already in never loses its place to a newcomer.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LITE } from "../src/limits.ts";
import { ADMIN, useHub } from "./helpers.ts";

describe("Lite holds eight workers", () => {
  const t = useHub();

  it("refuses the ninth, keeps the eight, and frees a place when one leaves", async () => {
    assert.equal(LITE.workersOnline, 8);
    const { key } = await t.account();
    for (let i = 0; i < 8; i += 1) assert.equal((await t.register(key, `w${i}`, ["m"])).status, 200);

    const ninth = await t.register(key, "w8", ["m"]);
    assert.equal(ninth.status, 403);
    assert.match(((await ninth.json()) as { detail: string }).detail, /SWARM Lite serves up to 8 workers/);

    assert.equal((await t.register(key, "w0", ["m"])).status, 200, "one of the eight may register again");
    assert.equal((await t.poll(key, "w0", ["m"])).status, 204);

    // Everyone but w0 goes quiet; w0 polls on, so seven places are free.
    t.shiftClock(100_000);
    try {
      assert.equal((await t.poll(key, "w0", ["m"])).status, 204);
      for (let i = 8; i < 15; i += 1) assert.equal((await t.register(key, `w${i}`, ["m"])).status, 200);
      // w1 is known to the hub, but its place is gone: polling is not a way round.
      assert.equal((await t.poll(key, "w1", ["m"])).status, 403);
      assert.equal((await t.poll(key, "w8", ["m"])).status, 204);
    } finally {
      t.resetClock();
    }
  });
});

describe("Lite holds twenty accounts", () => {
  const t = useHub();

  it("refuses the twenty-first and says what to do instead", async () => {
    for (let i = 0; i < 20; i += 1) await t.account({}, `a${i}`);
    const res = await t.call("POST", "/admin/accounts", { token: ADMIN, body: { name: "one more" } });
    assert.equal(res.status, 403);
    assert.match(((await res.json()) as { detail: string }).detail, /up to 20 accounts.*rotate-key/);
  });
});
