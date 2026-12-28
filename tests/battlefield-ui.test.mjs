import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { BATTLEFIELD_FIELDS } from "../scripts/config.mjs";
import { defaultBattlefieldState } from "../scripts/helpers/battlefield.mjs";
import { userTargets } from "../scripts/helpers/targets.mjs";

globalThis.window = globalThis.document = {addEventListener() {}};
globalThis.foundry = {applications:{
  api:{ApplicationV2:class {}, HandlebarsApplicationMixin: base => base},
  handlebars:{renderTemplate() {}}
}};
const { battlefieldOverlay: panel, handleTokenBarsQuery } = await import("../scripts/apps/battlefield-overlay.mjs");
const { YausRollDialog } = await import("../scripts/apps/roll-dialog.mjs");
const { actionOverlay } = await import("../scripts/apps/action-overlay.mjs");
const reserve = BATTLEFIELD_FIELDS.find(field => field.id === "notInBattle");

let state, tokens, scene;
beforeEach(() => {
  state = defaultBattlefieldState();
  state.active = true;
  tokens = new Map();
  const documents = new Map();
  documents.find = fn => [...documents.values()].find(fn);
  scene = {
    id:"test", tokens:documents, getFlag:()=>state,
    setFlag:async (_scope,_key,value)=>{ state=value; },
    async createEmbeddedDocuments(type, [data]) {
      assert.equal(type,"Token");
      const doc = {...data,id:"new"+documents.size};
      documents.set(doc.id,doc);
      return [doc];
    }
  };
  globalThis.canvas = {
    scene, ready:true, tokens,
    canvasCoordinatesFromClient: ({x,y})=>({x,y})
  };
  globalThis.game = {
    user:{isGM:false,targets:new Set()},
    i18n:{localize:k=>k}
  };
  globalThis.ui = {controls:{tool:{name:"select"}}};
});

function makeToken(id, {owned=false,hidden=false,secret=false}={}) {
  const actor = {id:"common",uuid:"Scene.test.Token."+id+".Actor.common",
    type:"unnamedNpc",isOwner:owned,system:{derived:{defense:10}}};
  const document = {id,name:id,actor,actorId:actor.id,actorLink:false,hidden,isSecret:secret};
  const token = {
    id,name:id,actor,document,isTargeted:false,controlled:false,
    setTarget(value,{releaseOthers}) {
      if (releaseOthers) game.user.targets.clear();
      this.isTargeted=value;
      if (value) game.user.targets.add(this);
      else game.user.targets.delete(this);
    }
  };
  document.object=token;
  tokens.set(id,token);
  scene.tokens.set(id,document);
  state.slots.notInBattle.push(id);
  return token;
}

function clickToken(token,shiftKey=false) {
  const chip = {dataset:{tokenId:token.id}};
  return panel._onClick({target:{closest:s=>s==="[data-battlefield-token]"?chip:null},
    shiftKey,preventDefault(){}});
}

test("clicking an unowned opponent preserves control, while Shift targets each unlinked sibling",async()=>{
  const owned = makeToken("own",{owned:true});
  const a = makeToken("a"), b = makeToken("b");
  owned.controlled=true;
  tokens.activate=()=>assert.fail("must not switch controls");
  a.control=()=>assert.fail("would release owned tokens");
  await clickToken(a);
  assert.equal(owned.controlled,true);
  ui.controls.tool.name="target";
  await clickToken(a);
  await clickToken(b,true);
  assert.deepEqual(userTargets().map(t=>t.actor.uuid),[a.actor.uuid,b.actor.uuid]);
  await clickToken(a,true);
  assert.deepEqual(userTargets().map(t=>t.tokenId),["b"]);
});

test("reselecting a controlled chip refreshes its action overlay without duplicating a new control hook",async t=>{
  const token = makeToken("own",{owned:true});
  tokens.activate=({tool})=>assert.equal(tool,"select");
  token.control=({releaseOthers})=>{
    assert.ok(releaseOthers);
    token.controlled=true;
    return true;
  };
  const note=t.mock.method(actionOverlay,"noteToken",()=>{});
  await clickToken(token);
  assert.equal(note.mock.callCount(),0);
  await clickToken(token);
  assert.equal(note.mock.callCount(),1);
  assert.equal(note.mock.calls[0].arguments[0],token);
  assert.equal(note.mock.calls[0].arguments[1],true);
});

test("players lose hidden and secret rows and stale targets, GMs retain access",async()=>{
  const a = makeToken("a"), b = makeToken("b");
  const c = makeToken("c");
  ui.controls.tool.name="target";
  for(const token of [a,b,c]) await clickToken(token,true);
  assert.equal(userTargets().length,3);
  a.document.hidden=true;
  b.document.isSecret=true;
  // An observer of a SECRET disposition receives isSecret=false from Foundry.
  c.document.isSecret=false;
  const rows=()=>panel._buildField(scene,state,reserve);
  assert.equal(rows().count,1);
  assert.equal(rows().rows[0].slots[0].token.name,"c");
  assert.deepEqual(userTargets().map(t=>t.tokenId),["c"]);
  for(const token of [a,b]) {
    token.setTarget=()=>assert.fail("a stale card cannot reacquire its target");
    await clickToken(token);
  }
  game.user.isGM=true;
  assert.equal(rows().count,3);
  assert.equal(userTargets().length,3);
});

test("Bar Brawl waits only for the matching new token on a GM request",async t=>{
  const token=makeToken("new");
  const data={sceneId:scene.id,tokenId:"new"};
  const gm={user:{isGM:true}};
  assert.equal(await handleTokenBarsQuery(data,{user:game.user}),false);
  assert.equal(await handleTokenBarsQuery({...data,sceneId:"elsewhere"},gm),false);
  let draw;
  globalThis.Hooks={
    on(name,fn){assert.equal(name,"drawToken");draw=fn;return 12;},
    off(name,id){assert.equal(name,"drawToken");assert.equal(id,12);draw=null;}
  };
  t.after(()=>delete globalThis.Hooks);
  const ready=handleTokenBarsQuery(data,gm);
  draw(makeToken("other"));
  assert.ok(draw);
  token.bars={children:[]};
  draw(token);
  assert.equal(await ready,true);
  assert.equal(draw,null);
  assert.equal(await handleTokenBarsQuery(data,gm),true);
  assert.equal(draw,null);
});

test("hidden or revoked attackers close before a player can submit a stale roll",async t=>{
  const token=makeToken("acting",{owned:true});
  const close=t.mock.fn();
  const app=Object.assign(Object.create(YausRollDialog.prototype),{
    actor:token.actor,rendered:true,close
  });
  token.actor.token=token.document;
  foundry.applications.instances=new Map([["roll",app]]);
  t.after(()=>delete foundry.applications.instances);
  YausRollDialog.refreshTargets();
  assert.equal(close.mock.callCount(),0);
  token.document.hidden=true;
  YausRollDialog.refreshTargets();
  assert.equal(close.mock.callCount(),1);
  token.document.hidden=false;
  token.actor.isOwner=false;
  await YausRollDialog._onSubmit.call(app,null,{},null);
  assert.equal(close.mock.callCount(),2);
});

for (const linked of [true,false]) {
  test("sidebar drops "+(linked?"reuse a linked token":"create independent unlinked tokens"),async t=>{
    game.user.isGM=true;
    const original=makeToken("existing");
    const prototype = {
      id:"common",documentName:"Actor",prototypeToken:{actorLink:linked},
      getTokenDocument:async coords=>({toObject:()=>({...coords,actorId:"common",actorLink:linked})})
    };
    globalThis.fromUuid=async()=>prototype;
    t.mock.method(panel,"refresh",async()=>{});
    for (const x of [100,200]) {
      await panel._addActorToField("notInBattle","Actor.common",{clientX:x,clientY:120});
    }
    assert.equal(scene.tokens.get("existing"),original.document);
    assert.deepEqual(state.slots.notInBattle,linked?["existing","new1"]:["existing","new1","new2"]);
    assert.deepEqual([...scene.tokens.values()].slice(1).map(token=>token.x),linked?[100]:[100,200]);
  });
}
