import {beforeEach, test} from "node:test";
import assert from "node:assert/strict";
import {setImmediate as tick} from "node:timers/promises";
import {
  DICE_WAIT_QUERY, handleDiceWaitQuery, waitForDiceViewers
} from "../scripts/services/dice-so-nice.mjs";

const calls = [];
function user(id, extra = {}) {
  return {id, viewedScene:"test", active:true,
    async query(...args) { calls.push([id,...args]); }, ...extra};
}
const roller = user("roller",{hasPermission:key=>key==="QUERY_USER"});
let message;
beforeEach(()=>{
  calls.length=0;
  message = {id:"test-roll",author:roller,isContentVisible:true};
  globalThis.document = {hidden:false};
  globalThis.game = {
    user:roller,
    users:[roller,user("a"),user("b"),user("other",{viewedScene:"other"}),user("offline",{active:false})],
    messages:new Map([[message.id,message]]),
    dice3d:{async waitFor3DAnimationByMessageID(id){calls.push(id);}}
  };
});

test("one request per other active viewer, only the message id, bounded wait",async()=>{
  await waitForDiceViewers(message);
  assert.deepEqual(calls,["a","b"].map(id=>[id,DICE_WAIT_QUERY,{messageId:message.id},{timeout:8000}]));
});
test("private throws exclude non-recipients and a failed viewer does not fail the hit",async()=>{
  game.users[1].query=async()=>{calls.push("a");throw new Error("offline")};
  await waitForDiceViewers({...message,whisper:[{id:"a"}]});
  assert.deepEqual(calls,["a"]);
});
test("no query permission means no attempted requests",async()=>{
  game.user={...roller,hasPermission:()=>false};
  await waitForDiceViewers(message);
  assert.deepEqual(calls,[]);
});
const acknowledge = (user=roller)=>handleDiceWaitQuery({messageId:message.id},{user});
test("hidden tabs, unseen messages and unrelated users do not wait",async()=>{
  await acknowledge(game.users[1]);
  document.hidden=true;
  await acknowledge();
  document.hidden=false;
  message.isContentVisible=false;
  await acknowledge();
  assert.deepEqual(calls,[]);
  message.isContentVisible=true;
  await acknowledge();
  assert.deepEqual(calls,[message.id]);
});
test("a GM reroll waits for the viewer's replay queue without starting more dice",async()=>{
  message.flags={yaus:{roll:{rerollState:{status:"rolling"}}}};
  const landed=Promise.withResolvers();
  game.dice3d.queue={idle:()=>landed.promise};
  let done=false;
  const wait=acknowledge(user("gm",{isGM:true})).then(()=>{done=true});
  await tick();
  assert.equal(done,false);
  landed.resolve();
  await wait;
  assert.equal(done,true);
  assert.deepEqual(calls,[]);
});
