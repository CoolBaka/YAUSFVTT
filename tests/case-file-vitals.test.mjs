import assert from "node:assert/strict";
import test from "node:test";
import { activateVitalMeters, vitalPointValue } from "../scripts/helpers/case-file.mjs";

test("points select an exact value, toggle the current point down, and reject invalid marks", () => {
  assert.equal(vitalPointValue(3, 10, 7), 7);
  assert.equal(vitalPointValue(10, 10, 7), 7);
  assert.equal(vitalPointValue(7, 10, 7), 6);
  assert.equal(vitalPointValue(1, 10, 1), 0);
  assert.equal(vitalPointValue(0, 10, 10), 10);
  assert.equal(vitalPointValue(-2, 10, 1), 1);
  assert.equal(vitalPointValue(12, 10, 10), 10);
  for (const point of [0, -1, 11, 2.5, NaN, Infinity]) {
    assert.equal(vitalPointValue(3, 10, point), null);
  }
  assert.equal(vitalPointValue(0, 0, 1), null);
});

function makeMeters(t, getStyle = () => "caseFile") {
  t.after(() => { delete globalThis.game; delete globalThis.document; });
  globalThis.game = {
    user: { isGM: false }, settings: { get: getStyle },
    i18n: { localize: key => key, format: (_, data) => data.resource + " " + data.value }
  };
  globalThis.document = {
    createElement() {
      return {
        dataset: {}, isConnected: true, classList: { toggle() {} }, setAttribute() {},
        addEventListener(type, fn) { this[type] = fn; }
      };
    }
  };
  return (vital, pointResource) => ({
    dataset: { vital, pointResource }, classList: { add() {}, toggle() {} }, removeAttribute() {},
    replaceChildren(...buttons) { this.buttons = buttons; },
    getBoundingClientRect: () => ({ left: 10, width: 100 })
  });
}

test("meter clicks write only the selected vital and respect ownership, style and live selection", async t => {
  let style = "caseFile", current = true;
  const writes = [];
  const makeTrack = makeMeters(t, () => style);
  const actor = {
    isOwner: true, update: async patch => writes.push(patch),
    system: {
      resources: { health: { value: 3, max: 5 }, stress: { value: 1, max: 8 } },
      derived: { healthMax: 10 }
    }
  };
  const hp = makeTrack("health"), stress = makeTrack("stress"), other = makeTrack("fate");
  const root = { querySelectorAll: () => [hp, stress, other] };
  activateVitalMeters(root, actor, () => current);
  assert.equal(hp.buttons.length, 10);
  assert.equal(stress.buttons.length, 8);
  assert.equal(other.buttons, undefined);
  await hp.buttons[8].click();
  await stress.buttons[0].click();
  current = false;
  await stress.buttons[4].click();
  current = true;
  actor.isOwner = false;
  await hp.buttons[2].click();
  actor.isOwner = true;
  style = "classic";
  await hp.buttons[3].click();
  style = "caseFile";
  actor.system.derived.healthMax = 4;
  await hp.buttons[8].click();
  assert.deepEqual(writes, [{ "system.resources.health.value": 9 }, { "system.resources.stress.value": 0 }]);
  actor.system.derived.healthMax = 100;
  activateVitalMeters(root, actor, () => current);
  assert.equal(hp.buttons.length, 1);
  await hp.buttons[0].click({ clientX: 109.9 });
  assert.deepEqual(writes.at(-1), { "system.resources.health.value": 100 });
});

test("custom points use resource IDs, current limits and the normal linked resource update", async t => {
  const makeTrack = makeMeters(t);
  const resources = [
    { id: "ammo", name: "Ammo", value: 5, max: 8, type: "ordinary", linkedItemId: "clip" },
    { id: "focus", name: "Focus", value: 1, maxMode: "parameter", maxSource: "will", type: "natural" },
    { id: "luck", name: "Luck", value: 3, maxMode: "skill", maxSource: "drive", type: "natural" },
    { id: "cash", name: "Cash", value: 0, max: null, type: "ordinary" },
    { id: "none", name: "Empty", value: 0, max: 0, type: "ordinary" }
  ];
  const writes = [];
  const actor = {
    isOwner: true,
    system: {
      parameterValues: { will: 4 }, skills: [{ id: "drive", level: 3 }],
      customResources: resources, toObject() { return { customResources: structuredClone(this.customResources) }; }
    },
    async update(patch) {
      writes.push(patch);
      this.system.customResources = patch["system.customResources"];
    }
  };
  const tracks = resources.map(r => makeTrack(undefined, r.id));
  const [ammo, focus, luck, cash] = tracks;
  const root = { querySelectorAll: () => tracks };
  activateVitalMeters(root, actor, () => true);
  assert.deepEqual(tracks.map(el => el.buttons?.length), [8, 4, 3, 1, undefined]);
  resources.reverse();
  await ammo.buttons[4].click();
  const get = id => actor.system.customResources.find(r => r.id === id);
  assert.equal(get("ammo").value, 4);
  assert.equal(get("ammo").linkedItemId, "clip");
  assert.equal(get("luck").value, 3);
  await focus.buttons[3].click();
  assert.equal(get("focus").value, 4);
  assert.equal(get("focus").maxMode, "parameter");
  await cash.buttons[0].click();
  assert.equal(get("cash").value, 1);
  assert.equal(get("cash").max, null);
  activateVitalMeters(root, actor, () => true);
  assert.equal(cash.buttons.length, 2);
  actor.system.skills[0].level = 1;
  await luck.buttons[2].click();
  actor.system.customResources = actor.system.customResources.filter(r => r.id !== "ammo");
  await ammo.buttons[5].click();
  actor.isOwner = false;
  await cash.buttons[1].click();
  assert.equal(writes.length, 3);
});
