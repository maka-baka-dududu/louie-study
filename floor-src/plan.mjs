/** All measurements in metres, in the same X/Z coordinates as build.py. */
export const viewpoints = {
  office: [0, 8.08, 0, -.095],
  ceo: [1.18, -2.44, -.72, -.11],
  meeting: [-1.12, -2.57, 1.10, -.13],
  desk: [3.53, -5.19, Math.PI + .39, -.285],
};

export const chiefChair = { x: 4.15, z: -5.01 };

export function nearChiefChair(x, z) {
  // Only the chair side of the desk is accessible.
  return z <= -4.6 && Math.hypot(x - chiefChair.x, z - chiefChair.z) <= 1;
}

export function roomAt(x, z) {
  return z >= -2 ? 'office' : x > 0 ? 'ceo' : 'meeting';
}

// Individual footprints leave room between furniture instead of blocking
// rectangular areas of the rooms. Round the corners by the walker's radius.
const fixtures = [
  [0, -1.79, 2.16, .54], [0, -4.25, .38, 4.5],
  [.313, -4.22, .445, 3.99], [3.6, -6.015, 5.14, .78],
  [4.152, -4.032, 2.63, .965], [4.15, -5.02, .74, .72],
  [7.22, -4, 1.06, 3.12], [6.15, -4, .89, .89],
  [-4.777, -4.17, 3.43, 1.243], [-7.29, -4.19, .32, 2.607],
];
for (const side of [-1,1]) {
  fixtures.push([side * 5.62, -2, 4.75, .26], [side * 5.88, 8.45, 4, .6]);
  for (const x of [-5.85, -4.79, -3.73]) fixtures.push([x, -4.17 + side * 1.013, .64, .7]);
  for (const z of [.26, 3.33, 6.43]) fixtures.push([side * 7.46, z, .64, 1.97]);
  for (const z of [-5.73, -1.3, 7.49]) fixtures.push([side * (z > 7 ? 6.69 : 7.38), z, .58, .58]);
}

export function blocked(x, z, seats) {
  if (Math.abs(x) > 7.37 || z < -5.87 || z > 8.28) return true;
  const near = (cx,cz,w,d) => {
    const dx = Math.max(Math.abs(cx-x) - w/2, 0);
    const dz = Math.max(Math.abs(cz-z) - d/2, 0);
    return dx*dx + dz*dz < .21 ** 2;
  };
  // The clear door span runs from the inner post to the parked glass leaf.
  if (near(0,-2,2.42,.265)) return true;
  for (const box of fixtures) if (near(...box)) return true;
  if (seats.size < 8 && near(5.38,3.79,2.01,.8)) return true;
  for (const {root} of seats.values()) {
    const p = root.position;
    if (near(p.x,p.z - .144,2.17 * root.scale.x,.98) || near(p.x,p.z + .55,.65,.72)) return true;
  }
  return false;
}
