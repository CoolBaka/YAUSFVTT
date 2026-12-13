import test from "node:test";
import assert from "node:assert/strict";
import { buildAttackTargets } from "../scripts/services/rolls.mjs";

globalThis.game = {
  i18n: { localize: key => key },
  settings: { get: () => undefined }
};

const targetState = {
  health: 3,
  stress: 0
};

const target = {
  uuid: "Actor.target",
  documentName: "Actor",
  system: {
    derived: { healthMax: 10, stressMax: 10 },
    resources: {
      get health() {
        return { value: targetState.health, max: 10 };
      },
      get stress() {
        return { value: targetState.stress, max: 10 };
      }
    }
  },
  async update(update) {
    if (update["system.resources.health.value"] !== undefined) {
      targetState.health = update["system.resources.health.value"];
    }
    if (update["system.resources.stress.value"] !== undefined) {
      targetState.stress = update["system.resources.stress.value"];
    }
  }
};

globalThis.fromUuid = async uuid => (uuid === target.uuid ? target : null);

test("attack application records actual damage after overkill clamping", async () => {
  const changes = [];
  const resolved = {
    total: 20,
    rangeModifier: 0,
    criticalSuccess: false,
    criticalFailure: false
  };
  const results = await buildAttackTargets([
    {
      name: "Target",
      defense: 10,
      actor: target,
      range: "cqb",
      rangeLabel: "CQB",
      rangeModifier: 0
    }
  ], { total: 10 }, resolved, {
    attacker: null,
    changes
  });
  assert.equal(results[0].hit, true);
  assert.equal(targetState.health, 0);
  assert.deepEqual(changes, [{
    uuid: target.uuid,
    kind: "health",
    before: 3,
    after: 0
  }]);
});
