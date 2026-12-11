import test from "node:test";
import assert from "node:assert/strict";
import {
  clearCritExpCooldown,
  critExpCooldownActive,
  critType
} from "../scripts/services/rolls.mjs";

test("critical success and failure use separate EXP types", () => {
  assert.equal(critType("criticalSuccess"), "crit");
  assert.equal(critType("criticalFailure"), "critFail");
  assert.equal(critType("success"), null);
});

test("crit and crit-fail cooldowns are independent", () => {
  const flags = { crit: 1000, critFail: 2000 };
  assert.equal(
    critExpCooldownActive(flags, "crit", { now: 2500, cooldownMs: 1000 }),
    false
  );
  assert.equal(
    critExpCooldownActive(flags, "critFail", { now: 2500, cooldownMs: 1000 }),
    true
  );
});

test("refunding a rerolled crit clears only that crit cooldown", () => {
  const flags = { crit: 1000, critFail: 2000 };
  const cleared = clearCritExpCooldown(flags, { type: "crit", at: 1000 });
  assert.deepEqual(cleared, { critFail: 2000 });

  const newer = clearCritExpCooldown(flags, { type: "crit", at: 500 });
  assert.deepEqual(newer, flags);

  const legacy = clearCritExpCooldown(flags, { type: "crit" });
  assert.deepEqual(legacy, { critFail: 2000 });
});
