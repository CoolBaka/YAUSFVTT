// Deterministic YAUS roll lifecycle. No live world or animation timers required.
import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import { setImmediate as tick } from "node:timers/promises";

const actors = new Map(), messages = new Map(), waits = new Map(), manual = [], faces = [];
const identity = s => s;
const api = {
  waitFor3DAnimationByMessageID(id) {
    const gate = Promise.withResolvers();
    waits.set(id, gate);
    return gate.promise;
  },
  showForRoll(roll, user, sync, whisper, blind, id) {
    const gate = Promise.withResolvers();
    manual.push({ roll, id, gate, whisper, blind });
    return gate.promise;
  }
};
Object.assign(globalThis, {
  CONST: { CHAT_MESSAGE_STYLES: { IC: 1 } },
  foundry: {
    utils: { deepClone: structuredClone, escapeHTML: identity },
    applications: {
      api: { ApplicationV2: class {}, HandlebarsApplicationMixin: identity },
      handlebars: { renderTemplate: async (_, ctx) => ctx.hasPendingDamage ? "apply" : "card" }
    }
  },
  game: {
    user: { isGM: true, id: "gm", targets: new Set(), setFlag: async () => {} },
    modules: new Map(), settings: { get: () => undefined }, messages,
    i18n: { localize: identity, format: identity, has: () => false }
  },
  ui: { notifications: { error: assert.fail, warn: assert.fail } },
  fromUuid: async uuid => actors.get(uuid),
  Roll: class {
    constructor(formula) { this.formula = formula; this.options = {}; }
    static validate(f) { return /^[12]d[46]$/.test(f); }
    async evaluate() {
      const values = faces.shift();
      assert.equal(values?.length, Number(this.formula[0]), this.formula);
      this.dice = [{ results: values.map(result => ({ active: true, result })) }];
      this.total = values.reduce((a,b) => a+b, 0);
      return this;
    }
  },
  ChatMessage: {
    getSpeaker: ({actor}) => ({ actor: actor.id }),
    applyMode: data => data,
    async create(data) {
      const id = "m" + messages.size;
      const msg = {
        id, flags: {}, author: game.user, ...data, edits: [],
        async update(changes) {
          this.edits.push(changes);
          if (changes.content) this.content = changes.content;
          if (changes.flags?.yaus) {
            this.flags.yaus ??= {roll:{}};
            Object.assign(this.flags.yaus.roll, changes.flags.yaus.roll);
          }
          return this;
        }
      };
      messages.set(id, msg);
      return msg;
    }
  }
});

const {
  executeRoll, rerollRollMessage, applyPendingDamage, canRerollMessage,
  revertApplicationChanges, buildAttackTargets
} = await import("../scripts/services/rolls.mjs");
const {YausRollDialog} = await import("../scripts/apps/roll-dialog.mjs");
const {actionOverlay} = await import("../scripts/apps/action-overlay.mjs");

function makeActor(id) {
  const actor = {
    uuid: "Actor."+id, name: id, id, documentName: "Actor", isOwner: true, type: "unnamedNpc",
    system: {
      parameterValues: {agi: 3}, parameters: {agi: 3}, skills: [], features: [], equipment: [],
      customResources: [{ id: "ammo", name:"Ammo", value: 8, max: 8 }],
      resources: {health:{value:20,max:20},stress:{value:0,max:10},fate:{value:4,max:4}},
      toObject() { return JSON.parse(JSON.stringify(this)); }
    },
    writes: [],
    async update(patch) {
      this.writes.push(patch);
      await tick();
      for (const [path, value] of Object.entries(patch)) {
        const parts = path.split("."), key = parts.pop();
        parts.reduce((obj,k) => obj[k],this)[key] = value;
      }
    }
  };
  actors.set(actor.uuid, actor);
  return actor;
}

let source, victim, attack;
const hp = () => victim.system.resources.health.value;
const ammo = () => source.system.customResources[0].value;
beforeEach(() => {
  actors.clear(); messages.clear(); waits.clear(); manual.length = faces.length = 0;
  game.user.isGM = true;
  game.dice3d = {...api};
  game.modules.set("dice-so-nice",{active:true});
  source = makeActor("attacker");
  victim = makeActor("target");
  attack = {parameterId:"agi", isAttack:true, damageFormula:"1d4",
    targets:[{actor:victim, name:victim.name, defense:5}]};
});

async function until(condition) {
  for (let i=0; i<40 && !condition(); i++) await tick();
  assert.ok(condition(), "expected roll stage was never reached");
}

test("critical attack, cross-effects and resource accounting wait for the full native throw", async () => {
  source.system.features.push({effects:[{target:"onHit.targetStress",value:2}]});
  victim.system.features.push({effects:[{target:"onBeingHit.targetHp",value:-1}]});
  faces.push([6,6],[4],[3]);
  const result = executeRoll(source, {...attack, resourceId:"ammo",resourceCost:2,
    crit:{enabled:true,mode:"addDamage",damage:"1d6"}});
  await until(() => waits.has("m0"));
  const card = messages.get("m0");
  assert.deepEqual(card.rolls.map(r=>r.options.rollOrder), [1,2,3]);
  assert.equal(card.flags.yaus, undefined);
  assert.equal(card.content,"YAUS.Chat.RollingAttack");
  assert.equal(ammo(),6);
  assert.equal(victim.writes.length,0);
  assert.equal(source.system.resources.health.value,20);
  waits.get("m0").resolve(true);
  const {message} = await result;
  assert.equal(message,card);
  assert.equal(hp(),13);
  assert.equal(victim.system.resources.stress.value,2);
  assert.equal(source.system.resources.health.value,19);
  assert.equal(ammo(),6);
  assert.equal(card.flags.yaus.roll.application.changes.length,4);
  assert.equal(card.edits.length,1);
  assert.ok(!("rolls" in card.edits[0]));
  assert.equal(messages.size,1);
  assert.equal(manual.length,0);
});

test("on-hit effects without damage dice still wait, misses cause no writes", async () => {
  source.system.features.push({effects:[{category:"onHit",target:"event.targetHp",value:-2}]});
  faces.push([4,3],[1,1]);
  for (const id of ["m0","m1"]) {
    const promise = executeRoll(source,{...attack,damageFormula:""});
    await until(()=>waits.has(id));
    assert.equal(hp(),id==="m0"?20:18);
    waits.get(id).resolve(true);
    await promise;
    assert.equal(hp(),18);
  }
  assert.equal(victim.writes.length,1);
});

test("independent attack completions cannot release each other or lose a simultaneous hit",async()=>{
  for (let n=0;n<3;n++) faces.push([4,3]);
  faces.push([1],[2],[3]);
  const results = [0,1,2].map(()=>executeRoll(source,attack));
  await until(()=>waits.size===3);
  waits.get("m1").resolve(true);
  await results[1];
  assert.equal(hp(),18);
  waits.get("m0").resolve(true);
  waits.get("m2").resolve(true);
  await Promise.all(results);
  assert.equal(hp(),14);
  assert.equal(victim.writes.length,3);
});

test("only the GM can apply an unowned hit and retries cannot apply it twice",async()=>{
  game.user.isGM = false;
  victim.isOwner = false;
  faces.push([4,3],[4]);
  const result = executeRoll(source,attack);
  await until(()=>waits.size);
  assert.equal(messages.get("m0").flags.yaus,undefined);
  waits.get("m0").resolve(true);
  const {message} = await result;
  assert.equal(hp(),20);
  assert.equal(message.content,"apply");
  await assert.rejects(applyPendingDamage(message),{code:"gmOnly"});
  game.user.isGM = true;
  assert.equal((await applyPendingDamage(message)).applied,1);
  assert.equal((await applyPendingDamage(message)).applied,0);
  assert.equal(hp(),16);
});

function relinkedToken(t) {
  const token = { id:"t", uuid:"Scene.s.Token.t", parent:{id:"s"}, actor:victim };
  const uuid = token.uuid + "." + victim.uuid;
  // FVTT 14 can still resolve the old synthetic UUID to the prototype.
  actors.set(uuid, victim);
  actors.set(token.uuid, token);
  game.scenes = new Map([["s",{tokens:new Map([["t",token]])}]]);
  t.after(() => { delete game.scenes; });
  return { token, uuid };
}

test("pending hits never follow a relinked token through any of the three lookups", async t => {
  const {token,uuid} = relinkedToken(t);
  const entry = {actorUuid:uuid,tokenUuid:token.uuid,sceneId:"s",tokenId:"t",hp:-3,stress:2};
  const message = await ChatMessage.create({flags:{yaus:{roll:{pendingDamage:[entry]}}}});
  const result = await applyPendingDamage(message);
  assert.equal(result.applied,0);
  assert.deepEqual(result.pending,[entry]);
  assert.equal(victim.writes.length,0);
  // A fallback to the scene is still valid when the exact original actor returns.
  const original = makeActor("isolated");
  original.uuid = uuid;
  token.actor = original;
  actors.delete(uuid);
  actors.delete(token.uuid);
  assert.equal((await applyPendingDamage(message)).applied,1);
  assert.equal(original.system.resources.health.value,17);
  assert.equal(original.system.resources.stress.value,2);
  assert.equal(victim.writes.length,0);
});

test("legacy token-only pending damage still resolves", async t => {
  const {token} = relinkedToken(t);
  const pendingDamage = [{tokenUuid:token.uuid,hp:-1}];
  const message = await ChatMessage.create({flags:{yaus:{roll:{pendingDamage}}}});
  assert.equal((await applyPendingDamage(message)).applied,1);
  assert.equal(hp(),19);
});

test("hydration and rollback reject a different actor returned for the requested UUID", async t => {
  const {uuid} = relinkedToken(t);
  victim.system.resources.health.value=10;
  await revertApplicationChanges([{uuid,kind:"health",before:14,after:10}]);
  const result = await buildAttackTargets(
    [{actorUuid:uuid,defense:2},{actorUuid:uuid,actor:victim,defense:2}],
    {total:4}, {total:8,rangeModifier:0}
  );
  assert.deepEqual(result.map(r=>r.actorUuid),[uuid,uuid]);
  assert.ok(result.every(r=>!r.damageApplied));
  assert.equal(victim.writes.length,0);
});

test("relinking blocks player and GM rerolls before a Fate cost, rollback or lock",async t=>{
  const {uuid} = relinkedToken(t);
  for (const data of [
    {targets:[{actorUuid:uuid}]},
    {pendingDamage:[{actorUuid:uuid}]},
    {application:{changes:[{uuid,kind:"health",before:20,after:16}]}}
  ]) {
    const roll = {actorUuid:source.uuid,parameterId:"agi",...data};
    const message = await ChatMessage.create({flags:{yaus:{roll}}});
    for (const isGM of [false,true]) {
      game.user.isGM = isGM;
      assert.equal(await canRerollMessage(message,source),false);
      await assert.rejects(rerollRollMessage(message,source),{code:"unknownRoll"});
    }
    assert.equal(message.edits.length,0);
  }
  assert.equal(source.writes.length+victim.writes.length,0);
});

test("reroll pays once, reverses the prior hit, then waits for both new groups",async()=>{
  faces.push([3,5],[2],[5,4],[4]);
  const result = executeRoll(source,attack);
  await until(()=>waits.size);
  waits.get("m0").resolve(true);
  const {message} = await result;
  assert.equal(hp(),18);
  const next = rerollRollMessage(message,source,{dice:"second",rerollDamage:true});
  await until(()=>manual.length===1);
  assert.equal(hp(),20);
  assert.equal(manual[0].id,message.id);
  assert.deepEqual(manual[0].roll.dice[0].results.map(r=>r.hidden),[true,false]);
  manual[0].gate.resolve(true);
  await until(()=>manual.length===2);
  assert.equal(hp(),20);
  manual[1].gate.resolve(true);
  await next;
  assert.equal(hp(),16);
  assert.equal(source.system.resources.fate.value,3);
  assert.equal(messages.size,1);
});

test("module off, hook disabled, ordinary checks and untargeted attacks keep the single-create path",async()=>{
  faces.push([4,3],[3],[3,4],[1],[2,4],[5,4],[2]);
  game.modules.get("dice-so-nice").active=false;
  await executeRoll(source,attack);
  game.modules.get("dice-so-nice").active=true;
  game.dice3d.messageHookDisabled=true;
  await executeRoll(source,attack);
  game.dice3d.messageHookDisabled=false;
  await executeRoll(source,{parameterId:"agi"});
  await executeRoll(source,{...attack,targets:[]});
  assert.equal(hp(),16);
  assert.equal(waits.size,0);
  assert.equal(manual.length,0);
  for (const msg of messages.values()) assert.equal(msg.edits.length,0);
});

test("a blind attack keeps the same audience for its pending and completed cards",async t=>{
  t.mock.method(ChatMessage,"applyMode",data=>({...data,whisper:["gm"],blind:true}));
  faces.push([4,3],[2]);
  const result = executeRoll(source,attack);
  await until(()=>waits.has("m0"));
  const card = messages.get("m0");
  assert.deepEqual(card.whisper,["gm"]);
  assert.equal(card.blind,true);
  assert.equal(card.flags.yaus,undefined);
  waits.get("m0").resolve(true);
  const {message} = await result;
  assert.equal(message,card);
  assert.ok(card.edits.every(edit=>!("whisper" in edit) && !("blind" in edit)));
});

test("showForRoll-only clients play each private group once, before damage and the final card",async t=>{
  t.mock.method(ChatMessage,"applyMode",data=>({...data,whisper:["gm"],blind:true}));
  delete game.dice3d.waitFor3DAnimationByMessageID;
  faces.push([4,3],[2]);
  const result = executeRoll(source,attack);
  for (const n of [1,2]) {
    await until(()=>manual.length===n);
    assert.deepEqual(manual[n-1].whisper,["gm"]);
    assert.equal(manual[n-1].blind,true);
    assert.equal(hp(),20);
    assert.equal(messages.size,0);
    manual[n-1].gate.resolve(true);
  }
  const {message} = await result;
  assert.equal(hp(),18);
  assert.equal(message.flags["dice-so-nice"].skip,true);
  assert.deepEqual(message.whisper,["gm"]);
  assert.equal(message.blind,true);
  assert.equal(message.rolls.length,2);
});

test("deleting an attack during its throw refunds its reservation without applying a hit", async () => {
  faces.push([3,5],[2]);
  const result = executeRoll(source,{...attack,resourceId:"ammo",resourceCost:2});
  await until(()=>waits.size);
  assert.equal(ammo(),6);
  messages.delete("m0");
  waits.get("m0").resolve(true);
  await assert.rejects(result,{code:"unknownRoll"});
  assert.equal(ammo(),8);
  assert.equal(hp(),20);
});

test("two simultaneous attacks cannot both spend the last charge",async()=>{
  source.system.customResources[0].value=1;
  faces.push([5,4],[4,3],[3]);
  const run = () => executeRoll(source,{...attack,resourceId:"ammo",resourceCost:1});
  const completed = Promise.allSettled([run(),run()]);
  await until(()=>waits.size);
  waits.get("m0").resolve(true);
  const [first,second] = await completed;
  assert.equal(first.status,"fulfilled");
  assert.equal(second.reason.code,"insufficientResource");
  assert.equal(messages.size,1);
  assert.equal(ammo(),0);
  assert.equal(hp(),17);
});

test("one attack waits once for multiple targets, preserving half damage and disabled ranges", async () => {
  const other = makeActor("second"), blocked = makeActor("third");
  faces.push([3,4],[4]);
  const result = executeRoll(source,{...attack,targets:[...attack.targets,
    {actor:other,defense:10},{actor:blocked,defense:5,rangeDisabled:true}]});
  await until(()=>waits.size===1);
  assert.equal(other.writes.length+victim.writes.length+blocked.writes.length,0);
  waits.get("m0").resolve(true);
  const {message} = await result;
  assert.equal(hp(),16);
  assert.equal(other.system.resources.health.value,18);
  assert.equal(blocked.system.resources.health.value,20);
  assert.equal(message.flags.yaus.roll.targets[1].halfDamage,true);
  assert.equal(message.flags.yaus.roll.targets[2].result,"disabled");
  assert.equal(messages.size,1);
});

test("range preview uses the battlefield target's distance",()=>{
  const preview = {};
  const dialog = {
    actor:source,isAttack:true,range:{enabled:true,modifiers:{close:2,far:-4}},
    element:{querySelector:s=>s===".roll-preview-value"?preview:null},
    form:{elements:{namedItem:k=>({value:({parameterId:"agi",distance:"far"})[k]})}},
    _attackTargets:()=>[{distance:"close"}]
  };
  YausRollDialog.prototype._updatePreview.call(dialog);
  assert.match(preview.textContent,/ = 2d6 \+ 5$/);
  assert.doesNotMatch(preview.textContent,/\+ [−+]/);
  dialog._attackTargets=()=>[{distance:"far"}];
  YausRollDialog.prototype._updatePreview.call(dialog);
  assert.match(preview.textContent,/− 4 = 2d6 − 1$/);
});

test("failed animation and cancelled message creation do not duplicate or strand resources",async t=>{
  t.mock.method(console,"warn",()=>{});
  faces.push([4,3],[3],[5,4],[2]);
  const run = () => executeRoll(source,{...attack,resourceId:"ammo",resourceCost:1});
  const result = run();
  await until(()=>waits.size);
  waits.get("m0").reject(new Error("animation unavailable"));
  await result;
  t.mock.method(ChatMessage,"create",async()=>null);
  await assert.rejects(run(),{code:"unknownRoll"});
  assert.equal(ammo(),7);
  assert.equal(hp(),17);
  assert.equal(victim.writes.length,1);
});

test("a second submit cannot charge or attack again while dice are rolling",async()=>{
  const dialog = {actor:source,isAttack:true,damageFormula:"1d4",_attackTargets:()=>attack.targets,
    close:async()=>{}};
  const button = {};
  const form = {style:{visibility:""},querySelector:()=>button};
  const submit = () => YausRollDialog._onSubmit.call(dialog,{},form,
    {object:{parameterId:"agi",distance:"close",useResource:true,resourceId:"ammo",resourceCost:2}});
  faces.push([4,3],[4]);
  const first = submit();
  await until(()=>waits.size);
  assert.equal(button.disabled,true);
  assert.equal(form.style.visibility,"hidden");
  await submit();
  waits.get("m0").resolve(true);
  await first;
  assert.equal(messages.size,1);
  assert.equal(hp(),16);
  assert.equal(ammo(),6);
  assert.equal(button.disabled,false);
  assert.equal(form.style.visibility,"");
});

test("unlinked token selection survives a sibling hit and refresh, over-limit stress drops by one",async()=>{
  const npc = id => ({...victim,uuid:"Scene.s.Token."+id+".Actor.target",token:{id}});
  const a = npc("a"), b = npc("b");
  globalThis.canvas = {scene:{tokens:new Map([["a",{actor:a}],["b",{actor:b}]])}};
  game.actors = new Map([[victim.id,victim]]);
  const overlay = Object.assign(actionOverlay,{initialized:true,render:async()=>{}});
  overlay.setActor(a);
  overlay.noteActorUpdate(b);
  assert.equal(overlay.actor,a);
  overlay.refresh();
  assert.equal(overlay.actor,a);
  overlay.noteActor(b);
  assert.equal(overlay.actor,b);
  b.system.resources.stress.value=15;
  await overlay.adjustResource("stress",-1);
  assert.equal(b.system.resources.stress.value,14);
  await overlay.adjustResource("stress",1);
  assert.equal(b.system.resources.stress.value,14);
});
