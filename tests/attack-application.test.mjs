import test from "node:test";
import assert from "node:assert/strict";
import { applyPendingDamage, buildAttackTargets } from "../scripts/services/rolls.mjs";

globalThis.game = {
  user: { isGM: true },
  i18n: { localize: key => key },
  settings: { get: () => undefined }
};

globalThis.foundry = {
  utils: {
    deepClone: value => JSON.parse(JSON.stringify(value))
  }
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

test("players without target permission get pending damage instead of update errors", async () => {
  targetState.health = 3;
  targetState.stress = 0;
  globalThis.game.user.isGM = false;
  const restricted = {
    ...target,
    isOwner: false,
    async update() {
      throw new Error("A player should not update an unowned target.");
    }
  };
  try {
    const changes = [];
    const results = await buildAttackTargets([
      {
        name: "Target",
        defense: 10,
        actor: restricted,
        range: "cqb",
        rangeLabel: "CQB",
        rangeModifier: 0
      }
    ], { total: 10 }, {
      total: 20,
      rangeModifier: 0,
      criticalSuccess: false,
      criticalFailure: false
    }, {
      attacker: null,
      changes
    });
    assert.equal(results[0].hit, true);
    assert.equal(results[0].damageApplied, false);
    assert.equal(results[0].damagePending, true);
    assert.equal(results[0].pendingDamage.hp, -10);
    assert.equal(targetState.health, 3);
    assert.deepEqual(changes, []);
  } finally {
    globalThis.game.user.isGM = true;
  }
});

test("a GM can apply pending damage and effects and record the actual changes", async () => {
  targetState.health = 20;
  targetState.stress = 5;
  const message = {
    flags: {
      yaus: {
        roll: {
          pendingDamage: [{
            actorUuid: target.uuid,
            hp: -5,
            stress: -2,
            name: "Target"
          }],
          application: { changes: [], resourceCost: null }
        }
      }
    },
    async update(update) {
      this.flags = update.flags;
    }
  };
  const result = await applyPendingDamage(message);
  assert.equal(result.applied, 1);
  assert.equal(targetState.health, 15);
  assert.equal(targetState.stress, 3);
  assert.deepEqual(result.pending, []);
  assert.deepEqual(result.changes, [{
    uuid: target.uuid,
    kind: "health",
    before: 20,
    after: 15
  }, {
    uuid: target.uuid,
    kind: "stress",
    before: 5,
    after: 3
  }]);
  assert.deepEqual(message.flags.yaus.roll.pendingDamage, []);
  assert.deepEqual(message.flags.yaus.roll.application.changes, result.changes);
});
