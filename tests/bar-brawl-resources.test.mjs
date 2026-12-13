import test from "node:test";
import assert from "node:assert/strict";
import {
  remapBarMap,
  remapResourceAttribute,
  resourceIndexMap
} from "../scripts/helpers/bar-brawl-resources.mjs";

const resources = (...ids) => ids.map(id => ({ id, name: id }));

test("resource index maps follow stable IDs across reorder, insert, and delete", () => {
  const previous = resources("hp", "mana", "rage");
  assert.deepEqual(
    [...resourceIndexMap(previous, resources("rage", "mana", "hp")).entries()],
    [[0, 2], [1, 1], [2, 0]]
  );
  assert.deepEqual(
    [...resourceIndexMap(previous, resources("new", "hp", "mana", "rage")).entries()],
    [[0, 1], [1, 2], [2, 3]]
  );
  assert.deepEqual(
    [...resourceIndexMap(previous, resources("hp", "rage")).entries()],
    [[0, 0], [2, 1]]
  );
});

test("Bar Brawl custom resource attributes follow remapped indexes", () => {
  const map = new Map([[0, 2], [1, 1], [2, 0]]);
  assert.equal(remapResourceAttribute("customResources.0", map), "customResources.2");
  assert.equal(remapResourceAttribute("customResources.0.value", map), "customResources.2.value");
  assert.equal(remapResourceAttribute("system.customResources.2.value", map), "system.customResources.0.value");
  assert.equal(remapResourceAttribute("resources.health", map), "resources.health");
  assert.equal(remapResourceAttribute("customResources.9", map), "");
});

test("Bar Brawl bar maps keep the same resources after reordering", () => {
  const previous = resources("hp", "mana", "rage");
  const next = resources("rage", "hp", "mana");
  const map = resourceIndexMap(previous, next);
  const remapped = remapBarMap({
    bar1: { id: "bar1", attribute: "customResources.0.value" },
    bar2: { id: "bar2", attribute: "customResources.2" },
    bar3: { id: "bar3", attribute: "resources.health" }
  }, map);
  assert.deepEqual(remapped, {
    bar1: { id: "bar1", attribute: "customResources.1.value" },
    bar2: { id: "bar2", attribute: "customResources.0" },
    bar3: { id: "bar3", attribute: "resources.health" }
  });
});

test("deleted resources clear their Bar Brawl attributes instead of retargeting", () => {
  const previous = resources("hp", "mana");
  const map = resourceIndexMap(previous, resources("mana"));
  const remapped = remapBarMap({
    bar1: { id: "bar1", attribute: "customResources.0.value" },
    bar2: { id: "bar2", attribute: "customResources.1" }
  }, map);
  assert.equal(remapped.bar1.attribute, "");
  assert.equal(remapped.bar2.attribute, "customResources.0");
});

test("renaming resources does not change bar indexes", () => {
  const previous = resources("hp", "mana");
  const next = [{ id: "hp", name: "True HP" }, { id: "mana", name: "Arcana" }];
  const map = resourceIndexMap(previous, next);
  assert.equal(remapResourceAttribute("customResources.0.value", map), "customResources.0.value");
  assert.equal(remapBarMap({ bar1: { attribute: "customResources.1" } }, map), null);
});

test("array-shaped Bar Brawl bar data stays an array", () => {
  const map = resourceIndexMap(resources("hp", "mana"), resources("mana", "hp"));
  const remapped = remapBarMap([
    { id: "bar1", attribute: "customResources.0.value" }
  ], map);
  assert.ok(Array.isArray(remapped));
  assert.equal(remapped[0].attribute, "customResources.1.value");
});
