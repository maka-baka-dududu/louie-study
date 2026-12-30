import assert from "node:assert/strict";
import {blocked, nearChiefChair, roomAt, viewpoints} from "./plan.mjs";

assert.equal(nearChiefChair(...viewpoints.ceo), false);
assert.equal(nearChiefChair(...viewpoints.desk), true);
assert.equal(nearChiefChair(4.15, -4.1), false);
assert.equal(nearChiefChair(4.82, -5.08), true);
assert.deepEqual([3.1, 3.45, 3.1].map(x => nearChiefChair(x, -5.19)), [false, true, false]);

const seats = new Map();
for (const [i,x] of [-5.1,-1.95,1.95,5.1,-5.1,-1.95,1.95].entries()) {
  seats.set(i,{root:{position:{x,z:i<4?.8:4.16},scale:{x:1}}});
}
function clearSegment(from,to) {
  const distance=Math.hypot(to[0]-from[0],to[1]-from[1]);
  const steps=Math.ceil(distance/.02);
  for(let i=0;i<=steps;i++) {
    const x=from[0]+(to[0]-from[0])*i/steps;
    const z=from[1]+(to[1]-from[1])*i/steps;
    assert.ok(!blocked(x,z,seats),`blocked at ${x}, ${z}`);
  }
}
for(const [name,[x,z]] of Object.entries(viewpoints)) {
  assert.equal(blocked(x,z,seats),false,name);
  assert.equal(roomAt(x,z),name === "desk" ? "ceo" : name);
}
for(const side of [-1,1]) {
  const room=side===1?"ceo":"meeting";
  const route=[viewpoints.office,[0,-1.25],[2.2*side,-1.25],[2.2*side,-2.52],viewpoints[room]];
  for(let i=1;i<route.length;i++) {
    clearSegment(route[i-1],route[i]);
    clearSegment(route[i],route[i-1]);
  }
  clearSegment([2.2*side,-2.52],[2.2*side,-5.25]);
  assert.ok(blocked(4*side,-2,seats),"closed glass");
  assert.ok(blocked(4*side,-4,seats),"desk or conference table");
}
clearSegment([2.2,-5.19],viewpoints.desk);
assert.ok(blocked(0,-2,seats),"lobby wall");
assert.ok(blocked(0,-4,seats),"partition");
assert.ok(blocked(-1.95,.8,seats),"workstation");
console.log("Office, boardroom and executive suite walk tests: PASS");
