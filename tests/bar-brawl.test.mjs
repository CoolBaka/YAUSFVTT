import test from "node:test";
import assert from "node:assert/strict";
import {
  barMapFromArray,
  defaultBar,
  nextBarId,
  normalizeBar,
  normalizeBarMap,
  normalizePreset,
  starterBars
} from "../scripts/helpers/bar-brawl.mjs";

test("default Bar Brawl bars use actor-relative attribute paths", () => {
  const bars = starterBars();
  assert.deepEqual(bars.map(bar => bar.attribute), [
    "resources.health",
    "resources.stress",
    "resources.fate"
  ]);
  assert.deepEqual(bars.map(bar => bar.id), ["bar1", "bar2", "bar3"]);
});

test("bar normalization keeps known values inside safe bounds", () => {
  const bar = normalizeBar({
    id: "bar1",
    attribute: "custom",
    opacity: 200,
    subdivisions: 40,
    indentLeft: "12",
    mincolor: "not-a-color",
    maxcolor: "#123456",
    hideEmpty: "true"
  });
  assert.equal(bar.opacity, 100);
  assert.equal(bar.subdivisions, 20);
  assert.equal(bar.indentLeft, 12);
  assert.equal(bar.mincolor, "#000000");
  assert.equal(bar.maxcolor, "#123456");
  assert.equal(bar.hideEmpty, true);
});

test("bar normalization strips legacy system prefixes from attributes", () => {
  assert.equal(
    normalizeBar({ id: "bar1", attribute: "system.resources.health" }).attribute,
    "resources.health"
  );
});

test("bar maps sort by order and reindex without gaps", () => {
  const bars = normalizeBarMap({
    bar2: { id: "bar2", attribute: "resources.stress", order: 5 },
    bar1: { id: "bar1", attribute: "resources.health", order: 2 }
  });
  assert.deepEqual(bars.map(bar => bar.id), ["bar1", "bar2"]);
  assert.deepEqual(bars.map(bar => bar.order), [0, 1]);
});

test("bar maps can round-trip through the Bar Brawl object format", () => {
  const map = barMapFromArray([
    defaultBar("bar1", "resources.health", { order: 0 }),
    defaultBar("bar2", "resources.stress", { order: 1 })
  ]);
  assert.deepEqual(Object.keys(map), ["bar1", "bar2"]);
  assert.equal(map.bar1.attribute, "resources.health");
});

test("preset normalization falls back to starter bars only without saved bars", () => {
  const starter = normalizePreset(null);
  assert.equal(Object.keys(starter.bars).length, 3);

  const empty = normalizePreset({ displayBars: 10, bars: {} });
  assert.deepEqual(empty.bars, {});
  assert.equal(empty.displayBars, 10);
});

test("next bar id chooses the first free numbered slot", () => {
  assert.equal(nextBarId([]), "bar1");
  assert.equal(nextBarId([{ id: "bar1" }]), "bar2");
  assert.equal(nextBarId([{ id: "bar1" }, { id: "bar2" }]), "bar3");
});
