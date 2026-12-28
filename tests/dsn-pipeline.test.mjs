// Optional integration test. Run with node --test tests/dsn-pipeline.mjs.
// DSN_DIR can point to another trusted local dice-so-nice module directory.
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import vm from "node:vm";
import {
  animateDiceSoNiceRolls, orderDiceSoNiceRolls, waitForDiceSoNiceMessage
} from "../scripts/services/dice-so-nice.mjs";

const directory = process.env.DSN_DIR ?? (process.env.LOCALAPPDATA &&
  join(process.env.LOCALAPPDATA, "FoundryVTT", "Data", "modules", "dice-so-nice"));
const mapPath = directory && join(directory, "main.js.map");
const skip = !mapPath || !existsSync(mapPath)
  ? "Set DSN_DIR to a Dice So Nice installation with main.js.map"
  : false;

// Evaluate the actual chat hooks, message waiter, notation, queue and throw pipeline
// in one realm. No source from the installed module is copied into the project.
function loadPipeline() {
  const { sources, sourcesContent } = JSON.parse(readFileSync(mapPath, "utf8"));
  const modules = ["Accumulator", "DiceNotation", "throw/RollRules", "throw/AnimationQueue",
    "throw/ThrowPipeline", "Dice3D", "main"];
  return modules.map(name => {
    const file = `../module/${name}.js`;
    const source = sourcesContent[sources.indexOf(file)];
    assert.ok(source, `Missing ${file} in ${mapPath}`);
    return new vm.Script(source.replace(/^import .*$/gm, "").replace(/^export /gm, ""), { filename: file });
  });
}
const scripts = skip ? [] : loadPipeline();

class Die {
  constructor(faces, ...values) {
    this.faces = faces;
    this.number = values.length;
    this.results = values.map(result => ({ result, active: true }));
    this.options = {};
    this.modifiers = [];
  }
  getResultLabel({ result }) { return String(result); }
}
class Roll {
  constructor(...terms) {
    this.terms = terms;
    this.dice = terms.filter(term => term instanceof Die);
    this.options = {};
  }
  static fromTerms(terms) { return new Roll(...terms); }
}

function client(settings) {
  const events = new EventEmitter();
  const Hooks = {
    on: events.on.bind(events), once: events.once.bind(events), callAll: events.emit.bind(events)
  };
  const document = { querySelector: () => null, addEventListener() {} };
  const ui = {
    chat: { element: document, _shouldShowNotifications: () => false, scrollBottom() {} },
    sidebar: { popouts: {} }
  };
  const game = {
    user: { id: "roller" }, messages: new Map(),
    settings: { get: (_, key) => settings[key] ?? false },
    socket: { emit() { throw new Error("Unexpected network dispatch"); } }
  };
  const context = vm.createContext({
    game, ui, document, window: { document, ui }, Hooks, console, setTimeout, clearTimeout,
    CSS: { escape: String }, ChatMessage: { getSpeakerActor: () => null },
    CONFIG: { Dice: { rolls: [Roll] } },
    foundry: {
      dice: { Roll, terms: {
        Die, DiceTerm: Die, ParentheticalTerm: class {}, FunctionTerm: class {}, PoolTerm: class {},
        OperatorTerm: class { evaluate() {} }
      } },
      utils: { duplicate: structuredClone, mergeObject: Object.assign }
    },
    InitiativeMask: { release() {} }, HideRules: { add() {}, remove() {} },
    CompanionLink: { release: () => [] }, SFXFormulaMatcher: { isRealReroll: () => false },
    DsnSettings: {
      CONFIG: () => ({ visibility: "all" }), ALL_CONFIG: () => ({}),
      ALL_CUSTOMIZATION: () => ({ specialEffects: [] }),
      isEnabled: () => true, hasInlineRoll: () => false, rollsFromMessage: message => message.rolls
    }
  });
  for (const script of scripts) script.runInContext(context);
  const { Dice3D, AnimationQueue, ThrowPipeline } =
    vm.runInContext("({ Dice3D, AnimationQueue, ThrowPipeline })", context);
  const queue = new AnimationQueue({ canvasVisibility: { show() {}, hide() {} } });
  const pipeline = new ThrowPipeline({ queue });
  // Skip WebGL startup, but leave the real public methods and queue handlers intact.
  const api = game.dice3d = Object.assign(Object.create(Dice3D.prototype), { queue, pipeline });
  const landed = [];
  queue.attach({
    startUnifiedBatch(batch, _persistent, finish) {
      setTimeout(() => {
        for (const item of batch) for (const die of item.dice) landed.push(die.type);
        finish();
      }, 50);
    }
  });
  return { api, game, events, landed };
}

for (const immediatelyDisplayChatMessages of [false, true]) {
  for (const enabledSimultaneousRolls of [false, true]) {
    const settings = { immediatelyDisplayChatMessages, enabledSimultaneousRolls, maxDiceNumber: 40 };
    const label = `immediate chat ${immediatelyDisplayChatMessages}, grouping ${enabledSimultaneousRolls}`;
    test(`attack, damage and extra critical dice land before YAUS resumes (${label})`, { skip, timeout: 5000 }, async () => {
      const { api, game, events, landed } = client(settings);
      const rolls = [new Roll(new Die(6, 6, 6)), new Roll(new Die(8, 3)), new Roll(new Die(4, 2))];
      orderDiceSoNiceRolls(rolls);
      const message = {
        id: "attack", author: game.user, speaker: {}, rolls,
        isRoll: true, isContentVisible: true, whisper: [], getFlag: () => null
      };
      game.messages.set(message.id, message);
      events.emit("createChatMessage", message);
      const waiting = waitForDiceSoNiceMessage(message, api, game);
      await new Promise(resolve => setImmediate(resolve));
      events.emit("diceSoNiceRollComplete", "unrelated");
      await waiting;
      assert.deepEqual(landed, ["d6", "d6", "d8", "d4"]);
      assert.equal(events.listenerCount("diceSoNiceRollComplete"), 0);
    });

    test(`manual reroll waits for the selected die and damage (${label})`, { skip, timeout: 5000 }, async () => {
      const { game, landed } = client(settings);
      const check = new Roll(new Die(6, 1, 4));
      check.dice[0].results[0].hidden = true;
      const shown = await animateDiceSoNiceRolls([check, new Roll(new Die(8, 5))], {
        gameRef: game, synchronize: false
      });
      assert.equal(shown, true);
      assert.deepEqual(landed, ["d6", "d8"]);
    });
  }
}
