import assert from "node:assert/strict";
import test from "node:test";
import {syncLinkedQuantities} from "../scripts/rules/linked-resources.mjs";

for (const [equipmentChanged, resourcesChanged, expected] of [
  [true, false, 7], [false, true, 2], [true, true, 2]
]) {
  test(`linked ammo, equipment changed ${equipmentChanged}, resource changed ${resourcesChanged}`, () => {
    const equipment = [{id:"arrows",quantity:7}];
    const resources = [{id:"ammo",linkedItemId:"arrows",value:2}];
    const synced = syncLinkedQuantities({equipment,resources,equipmentChanged,resourcesChanged});
    assert.equal(synced.equipment[0].quantity, expected);
    assert.equal(synced.resources[0].value, expected);
    assert.equal(equipment[0].quantity,7);
    assert.equal(resources[0].value,2);
  });
}

test("deleting an item clears its link without losing the resource", () => {
  const {resources} = syncLinkedQuantities({
    equipment: [], resources:[{id:"ammo",linkedItemId:"arrows",value:2}], equipmentChanged:true
  });
  assert.deepEqual(resources,[{id:"ammo",linkedItemId:"",value:2}]);
});
