import test from "node:test";
import assert from "node:assert/strict";
import { syncBarBrawlResourceIndices } from "../scripts/services/bar-brawl-resources.mjs";

globalThis.game = {
  modules: {
    get: () => ({ active: true })
  },
  scenes: []
};

const previous = [{ id: "hp" }, { id: "mana" }];

test("base actor Bar Brawl bars follow reordered resource indexes", async () => {
  const actor = {
    id: "actor-1",
    prototypeToken: {
      flags: {
        barbrawl: {
          resourceBars: {
            bar1: { attribute: "customResources.0.value" },
            bar2: { attribute: "customResources.1" }
          }
        }
      },
      bar1: { attribute: "customResources.0.value" },
      bar2: { attribute: "" }
    },
    updates: [],
    system: {
      toObject() {
        return { customResources: [{ id: "mana" }, { id: "hp" }] };
      }
    },
    async update(update) {
      this.updates.push(update);
    }
  };

  await syncBarBrawlResourceIndices(actor, previous);
  assert.equal(actor.updates.length, 1);
  assert.equal(
    actor.updates[0]["prototypeToken.flags.barbrawl.resourceBars"].bar1.attribute,
    "customResources.1.value"
  );
  assert.equal(
    actor.updates[0]["prototypeToken.flags.barbrawl.resourceBars"].bar2.attribute,
    "customResources.0"
  );
  assert.equal(actor.updates[0]["prototypeToken.bar1.attribute"], "customResources.1.value");
});

test("unlinked token actor Bar Brawl bars update that token document", async () => {
  const token = {
    flags: {
      barbrawl: {
        resourceBars: {
          bar1: { attribute: "customResources.0.value" }
        }
      }
    },
    bar1: { attribute: "customResources.0.value" },
    bar2: { attribute: "" },
    updates: [],
    async update(update) {
      this.updates.push(update);
    }
  };
  const actor = {
    id: "actor-2",
    token,
    system: {
      toObject() {
        return { customResources: [{ id: "mana" }, { id: "hp" }] };
      }
    }
  };

  await syncBarBrawlResourceIndices(actor, previous);
  assert.equal(token.updates.length, 1);
  assert.equal(
    token.updates[0]["flags.barbrawl.resourceBars"].bar1.attribute,
    "customResources.1.value"
  );
  assert.equal(token.updates[0]["bar1.attribute"], "customResources.1.value");
});
