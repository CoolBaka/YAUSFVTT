import test from "node:test";
import assert from "node:assert/strict";
import {
  TOKEN_HUD_WILDCARD_ID,
  cycleWildcardTokenImage,
  displayedWildcardTokenImage,
  getWildcardTokenImages,
  isWildcardTokenSource,
  resolveDisplayTokenImage
} from "../scripts/helpers/token-wildcard.mjs";

function fakeActor({ source = "tokens/hero_*.webp", defaultImage = "", images = null } = {}) {
  const updates = [];
  const actor = {
    img: "portraits/hero.webp",
    prototypeToken: {
      texture: { src: source },
      flags: { [TOKEN_HUD_WILDCARD_ID]: { default: defaultImage } }
    },
    getTokenImages: async () => images ?? ["tokens/hero_1.webp", "tokens/hero_2.webp", "tokens/hero_3.webp"],
    update: async update => {
      updates.push(update);
      const next = update[`prototypeToken.flags.${TOKEN_HUD_WILDCARD_ID}.default`];
      if (next !== undefined) actor.prototypeToken.flags[TOKEN_HUD_WILDCARD_ID].default = next;
      return actor;
    }
  };
  return { actor, updates };
}

function fakeGame(active = true) {
  return { modules: new Map([[TOKEN_HUD_WILDCARD_ID, { active }]]) };
}

test("wildcard paths are detected by the asterisk", () => {
  assert.equal(isWildcardTokenSource("tokens/hero_*.webp"), true);
  assert.equal(isWildcardTokenSource("tokens/hero.webp"), false);
  assert.equal(isWildcardTokenSource(undefined), false);
});

test("wildcard images require an active module and a wildcard path", async () => {
  const { actor } = fakeActor();
  assert.deepEqual(await getWildcardTokenImages(actor, { gameRef: fakeGame(false) }), []);
  assert.deepEqual(await getWildcardTokenImages(actor, { gameRef: fakeGame(true) }), [
    "tokens/hero_1.webp",
    "tokens/hero_2.webp",
    "tokens/hero_3.webp"
  ]);
  const plain = fakeActor({ source: "tokens/hero.webp" });
  assert.deepEqual(await getWildcardTokenImages(plain.actor, { gameRef: fakeGame(true) }), []);
});

test("the default image wins when valid and falls back to the first image", () => {
  const { actor } = fakeActor({ defaultImage: "tokens/hero_2.webp" });
  const images = ["tokens/hero_1.webp", "tokens/hero_2.webp"];
  assert.equal(displayedWildcardTokenImage(actor, images), "tokens/hero_2.webp");
  assert.equal(displayedWildcardTokenImage(actor, images, actor.img), "tokens/hero_2.webp");
  assert.equal(
    displayedWildcardTokenImage({ ...actor, prototypeToken: { ...actor.prototypeToken, flags: {} } }, images),
    "tokens/hero_1.webp"
  );
});

test("display image uses placed token art or the wildcard default", () => {
  const { actor } = fakeActor({ defaultImage: "tokens/hero_2.webp" });
  const images = ["tokens/hero_1.webp", "tokens/hero_2.webp"];
  assert.equal(resolveDisplayTokenImage(actor, images), "tokens/hero_2.webp");
  assert.equal(
    resolveDisplayTokenImage({ ...actor, token: { texture: { src: "tokens/placed.webp" } } }, images),
    "tokens/placed.webp"
  );
  assert.equal(
    resolveDisplayTokenImage({ ...actor, prototypeToken: { ...actor.prototypeToken, texture: { src: "tokens/plain.webp" } } }, images),
    "tokens/plain.webp"
  );
});

test("cycling wraps in both directions and updates the wildcard default", async () => {
  const { actor, updates } = fakeActor({ defaultImage: "tokens/hero_3.webp" });
  const images = ["tokens/hero_1.webp", "tokens/hero_2.webp", "tokens/hero_3.webp"];

  assert.equal(await cycleWildcardTokenImage(actor, 1, { images }), "tokens/hero_1.webp");
  assert.deepEqual(updates[0], {
    [`prototypeToken.flags.${TOKEN_HUD_WILDCARD_ID}.default`]: "tokens/hero_1.webp"
  });
  assert.equal(await cycleWildcardTokenImage(actor, -1, { images }), "tokens/hero_3.webp");
});
