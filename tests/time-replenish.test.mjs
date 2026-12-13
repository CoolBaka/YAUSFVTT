import test from "node:test";
import assert from "node:assert/strict";
import {
  clearTimeReplenishClock,
  clearTimeReplenishLastGain,
  compareTimePoints,
  defaultTimeReplenish,
  normalizeTimeReplenish,
  phaseStepsBetween,
  replenishedValue,
  startTimeReplenishClock,
  timeReplenishConfigChanged,
  timeReplenishDueTicks,
  timeReplenishLastGain
} from "../scripts/helpers/time-replenish.mjs";

const counts = { "-1": 5, 0: 5, 1: 5, 2: 3, 3: 4, 4: 5, 5: 5, 6: 5, 7: 5, 8: 5 };
const phaseCount = day => counts[day] ?? 5;

test("time replenish defaults to add +1 every day", () => {
  const config = normalizeTimeReplenish(null);
  assert.equal(config.enabled, false);
  assert.equal(config.mode, "add");
  assert.equal(config.interval, 1);
  assert.equal(config.unit, "days");
  assert.equal(config.anchorDay, null);
});

test("time replenish normalization preserves anchors and sanitizes choices", () => {
  const current = startTimeReplenishClock({
    ...defaultTimeReplenish(),
    enabled: true
  }, { day: 12, phase: 3 });
  const next = normalizeTimeReplenish({
    enabled: true,
    mode: "max",
    interval: 0,
    unit: "weeks"
  }, current);
  assert.equal(next.mode, "max");
  assert.equal(next.interval, 1);
  assert.equal(next.unit, "weeks");
  assert.equal(next.anchorDay, 12);
  assert.equal(next.anchorPhase, 3);
  assert.equal(timeReplenishConfigChanged(next, current), true);
});

test("disabling time replenish clears the recovery clock", () => {
  const current = startTimeReplenishClock({
    ...defaultTimeReplenish(),
    enabled: true
  }, { day: 4, phase: 2 });
  const next = normalizeTimeReplenish({ enabled: false }, current);
  assert.equal(next.anchorDay, null);
  assert.equal(next.processedDay, null);
});

test("the latest actual recovery gain is stored and can be cleared", () => {
  const config = normalizeTimeReplenish({
    ...defaultTimeReplenish(),
    enabled: true,
    lastGainDay: 3,
    lastGainPhase: 2,
    lastGainBefore: 2,
    lastGainAfter: 4
  });
  assert.deepEqual(timeReplenishLastGain(config), {
    day: 3,
    phase: 2,
    before: 2,
    after: 4
  });
  assert.equal(timeReplenishLastGain(clearTimeReplenishLastGain(config)), null);
  assert.equal(timeReplenishLastGain({ ...config, lastGainAfter: 2 }), null);
  assert.equal(
    timeReplenishLastGain(startTimeReplenishClock(config, { day: 5, phase: 1 })).day,
    3
  );
  assert.equal(
    timeReplenishLastGain(clearTimeReplenishClock(config)),
    null
  );
});

test("phase steps cross variable phase counts without using phase length", () => {
  assert.equal(phaseStepsBetween({ day: 0, phase: 3 }, { day: 0, phase: 4 }, phaseCount), 1);
  assert.equal(phaseStepsBetween({ day: 1, phase: 4 }, { day: 2, phase: 0 }, phaseCount), 1);
  assert.equal(phaseStepsBetween({ day: 1, phase: 2 }, { day: 2, phase: 1 }, phaseCount), 4);
  assert.equal(phaseStepsBetween({ day: 1, phase: 2 }, { day: 3, phase: 1 }, phaseCount), 7);
  assert.equal(phaseStepsBetween({ day: 3, phase: 1 }, { day: 1, phase: 2 }, phaseCount), 0);
});

test("day recovery waits for the remembered phase", () => {
  const config = startTimeReplenishClock({
    ...defaultTimeReplenish(),
    enabled: true,
    mode: "add",
    interval: 1,
    unit: "days"
  }, { day: 0, phase: 3 });
  assert.equal(timeReplenishDueTicks(config, { day: 1, phase: 2 }, phaseCount), 0);
  assert.equal(timeReplenishDueTicks(config, { day: 1, phase: 3 }, phaseCount), 1);
  assert.equal(timeReplenishDueTicks(config, { day: 2, phase: 4 }, phaseCount), 2);
});

test("day recovery uses the last phase when the target day is shorter", () => {
  const config = startTimeReplenishClock({
    ...defaultTimeReplenish(),
    enabled: true,
    interval: 1,
    unit: "days"
  }, { day: 1, phase: 4 });
  assert.equal(timeReplenishDueTicks(config, { day: 2, phase: 1 }, phaseCount), 0);
  assert.equal(timeReplenishDueTicks(config, { day: 2, phase: 2 }, phaseCount), 1);
  assert.equal(compareTimePoints({ day: 2, phase: 2 }, { day: 2, phase: 1 }), 1);
});

test("week recovery waits seven days", () => {
  const config = startTimeReplenishClock({
    ...defaultTimeReplenish(),
    enabled: true,
    interval: 1,
    unit: "weeks"
  }, { day: 0, phase: 2 });
  assert.equal(timeReplenishDueTicks(config, { day: 6, phase: 4 }, phaseCount), 0);
  assert.equal(timeReplenishDueTicks(config, { day: 7, phase: 2 }, phaseCount), 1);
  assert.equal(timeReplenishDueTicks(config, { day: 14, phase: 2 }, phaseCount), 2);
});

test("multi-day recovery intervals repeat from the anchor", () => {
  const config = startTimeReplenishClock({
    ...defaultTimeReplenish(),
    enabled: true,
    interval: 2,
    unit: "days"
  }, { day: 0, phase: 2 });
  assert.equal(timeReplenishDueTicks(config, { day: 1, phase: 4 }, phaseCount), 0);
  assert.equal(timeReplenishDueTicks(config, { day: 2, phase: 2 }, phaseCount), 1);
  assert.equal(timeReplenishDueTicks(config, { day: 4, phase: 2 }, phaseCount), 2);
});

test("phase recovery counts phase-index ticks", () => {
  const config = startTimeReplenishClock({
    ...defaultTimeReplenish(),
    enabled: true,
    interval: 2,
    unit: "phases"
  }, { day: 0, phase: 0 });
  assert.equal(timeReplenishDueTicks(config, { day: 0, phase: 1 }, phaseCount), 0);
  assert.equal(timeReplenishDueTicks(config, { day: 0, phase: 2 }, phaseCount), 1);
  assert.equal(timeReplenishDueTicks(config, { day: 0, phase: 5 }, phaseCount), 2);
});

test("processed time prevents duplicate awards and rewinds do not refund", () => {
  const config = {
    ...startTimeReplenishClock({
      ...defaultTimeReplenish(),
      enabled: true,
      interval: 1,
      unit: "days"
    }, { day: 0, phase: 1 }),
    processedDay: 2,
    processedPhase: 1
  };
  assert.equal(timeReplenishDueTicks(config, { day: 2, phase: 1 }, phaseCount), 0);
  assert.equal(timeReplenishDueTicks(config, { day: 1, phase: 4 }, phaseCount), 0);
  assert.equal(timeReplenishDueTicks(config, { day: 3, phase: 1 }, phaseCount), 1);
});

test("replenishment adds and caps at the resource maximum", () => {
  assert.equal(replenishedValue({ value: 2, max: 5, mode: "add" }, 2), 4);
  assert.equal(replenishedValue({ value: 4, max: 5, mode: "add" }, 3), 5);
  assert.equal(replenishedValue({ value: 2, max: null, mode: "add" }, 3), 5);
  assert.equal(replenishedValue({ value: 2, max: 8, mode: "max" }, 1), 8);
  assert.equal(replenishedValue({ value: 9, max: 8, mode: "add" }, 1), 9);
  assert.equal(replenishedValue({ value: 9, max: 8, mode: "max" }, 1), 9);
  assert.equal(replenishedValue({ value: 2, max: null, mode: "max" }, 1), 2);
});
