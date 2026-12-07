// Life on the quay while walking about (#453, #454: the owner's picks on review/life-ideas.html, the quay first).
// The world notices you: perched gulls lift off as you come near and land again once you've gone; little shoals by the
// quay's edge scatter as you walk up; petals drift down from the pink trees as you pass under them.
// And more company: two shoppers who come and go along the land and the quay (one with fruit, one with a basket of
// bread), a sweeper at the quay's west end, two neighbours chatting, an old couple on the bench at the quay's end, and a
// fisher mending a net on the stool by the Netmender's nets.
// The second batch (#455): the day has a rhythm (by day everyone's about; at golden hour the baker and the sweeper have
// gone home, the fishing boat comes in to moor, and a lamplighter lights the green's lamps one by one; at night only
// the old couple stay out, with a lantern, and an owl sits on a lamp post); visitors of the day (two of a painter, a
// family picnicking, someone walking a dog, a pedlar with a cart and the postman, different each day); and neighbours
// from other places (the Shore's child rock-pooling, or, once the Mill is open, the furnace-keeper buying fish).
// Everything here belongs to the walking-about world: it fades as the lesson begins, and the lesson stays as agreed.
// Every route was checked against everything solid (see `check()`).
// Testing: ?visitors=painter,picnic,dogwalker,pedlar,postman,child,furnace picks today's visitors and neighbours.
import * as THREE from 'three';
import { part, bake, reduced, lerp, smooth, mistTex } from '../../core/helpers.js';
import { makePerson, makeChild } from '../../core/characters.js';
import { MILL_LOOKS } from '../mill/hill.js';
import { dayRandom } from '../../core/weather.js';

// the new people, in the eye-level style (#266); each says one line when tapped (#461, words in content/harbour.json)
export const LIFE_LOOKS = {
  shopper: { coat: 0x7fb3ad, top: 0xefe3cf, legs: 0x5a4636, hairStyle: 'bun', hair: 0x3b2f2a, hold: 'basket', skin: 0xb5845e },
  baker: { top: 0xefe3cf, apron: 0xf4f0e6, legs: 0x6d84a8, hat: 'cap', hatCol: 0xc46f63, hair: 0x2e2420, beard: 0x2e2420, hold: 'loaves', skin: 0x8d5a3c },
  sweeper: { top: 0xb7a3d6, apron: 0xb08a5e, legs: 0x4a4e5a, hat: 'beanie', hatCol: 0x7fb3ad, hairStyle: 'plait', hair: 0xb07a4a, hold: 'none' },
  chatA: { coat: 0xe8a7b4, top: 0xefe3cf, legs: 0x5a6a62, scarf: 0x9cc4b8, hat: 'sunhat', hatCol: 0xf5d36b, hairStyle: 'long', hair: 0x2e2420, hold: 'none', skin: 0xc98f6c },
  chatB: { top: 0x6d84a8, stripes: 0xefe3cf, legs: 0x4a4e5a, hat: 'cap', hatCol: 0x5a6a62, hair: 0x8a6a4e, beard: 0x8a6a4e, hold: 'none' },
  gran: { coat: 0xb7a3d6, top: 0xefe3cf, skirt: 0x5a6a62, hairStyle: 'bun', hair: 0xe4e0d8, hold: 'none' },
  grandad: { top: 0x9a7650, legs: 0x4a4e5a, hat: 'cap', hatCol: 0x6b5a4a, hair: 0xe4e0d8, beard: 0xe4e0d8, hold: 'none', skin: 0x8d5a3c },
  mender: { top: 0x4f7699, legs: 0x5a4636, hat: 'beanie', hatCol: 0xf5d36b, hair: 0x5a3c2e, beard: 0x5a3c2e, hold: 'none', skin: 0xd9a27a },
  // (#455) the lamplighter, the visitors of the day, and the furnace-keeper come to buy fish
  lamplighter: { coat: 0x3f5a4f, top: 0xefe3cf, legs: 0x3b3a40, hat: 'peaked', hatCol: 0x2f3a36, hair: 0x6b6460, beard: 0x9a948c, hold: 'none' },
  painter: { top: 0xefe3cf, apron: 0x9cc4b8, legs: 0x5a4636, hat: 'beanie', hatCol: 0xc46f63, hairStyle: 'long', hair: 0xb07a4a, hold: 'none', skin: 0xf0c8a8 },
  picnicA: { top: 0xf5d36b, legs: 0x4f7699, hair: 0x2a1f1a, beard: 0x2a1f1a, hold: 'none', skin: 0x8d5a3c },
  picnicB: { coat: 0x9cc4b8, top: 0xefe3cf, skirt: 0xb7a3d6, hairStyle: 'plait', hair: 0x2a1f1a, hold: 'none', skin: 0xa8734f },
  picnicKid: { child: true, height: 0.64, top: 0xc46f63, stripes: 0xefe3cf, legs: 0x5a6a62, hair: 0x2a1f1a, hold: 'none', skin: 0x9a6646 },
  dogwalker: { coat: 0xc9a454, top: 0xefe3cf, legs: 0x4a4e5a, scarf: 0xc46f63, hairStyle: 'bun', hair: 0x8a8580, hold: 'none' },
  pedlar: { top: 0x7f6c9e, apron: 0xd9c39a, legs: 0x5a4636, hat: 'sunhat', hatCol: 0xc46f63, hair: 0x3b2f2a, beard: 0x3b2f2a, hold: 'none', skin: 0xc98f6c },
  postman: { coat: 0x2f4a6e, top: 0xefe3cf, legs: 0x2f3a46, hat: 'peaked', hatCol: 0x2f4a6e, hair: 0x5a3c2e, hold: 'satchel' },
  furnace: { ...MILL_LOOKS.furnacekeeper, hold: 'basket' }
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const angTo = (a, b, k) => a + wrap(b - a) * k;
const V = (x, z) => new THREE.Vector2(x, z);

export function createQuayLife({ world, TOP, PH, shapes, groundAt, me, others, camera, perched, edgeSpots, pinkTrees, ring,
  getKey = () => 'morning', isOpen = () => false, childLook = 'C', rebuild = () => {}, lamps = [], nightNow = () => 0, fishingBoat = null }) {
  const mats = [];
  const own = (g) => g.traverse((o) => { if (o.isMesh || o.isSprite) { o.material = o.material.clone(); mats.push(o.material); } });
  const person = (look, x, z, ry, sit, y = TOP) => {
    const L = typeof look === 'string' ? LIFE_LOOKS[look] : look;
    const p = makePerson(sit ? { ...L, sit: true } : L, PH);
    p.g.position.set(x, y, z); p.g.rotation.y = ry; world.add(p.g); return p;
  };
  // what stands still is gone round like anything else (and keeps the camera out of it)
  const solid = (x, z, r = 0.27, h = 1.1) => [{ kind: 'c', body: true, x, z, r, y0: -20, y1: TOP + h }, { kind: 'c', x, z, r: r + 0.18, y0: -20, y1: TOP + h + 0.2, cam: true, person: true }];

  // ---------- who is about today, and at what time of day (#455) ----------
  // Every day two of the five visitors come, and most days a neighbour from another place (the same all day, different
  // tomorrow). Then the time of day decides who's out: by day everyone; at golden hour the baker, the sweeper, the
  // picnic, the pedlar, the postman and the child have gone home, and the lamplighter comes; at night only the old couple
  // stay out on their bench, with a lantern, and an owl sits on a lamp post.
  const VISITORS = ['painter', 'picnic', 'dogwalker', 'pedlar', 'postman'];
  const WHEN = {
    shopper: 'mg', baker: 'm', sweeper: 'm', chat: 'mg', couple: 'mgn', lantern: 'n', mender: 'mg', owl: 'n', lamplighter: 'g',
    painter: 'mg', picnic: 'm', dogwalker: 'mg', pedlar: 'm', postman: 'm', child: 'm', furnace: 'mg'
  };
  const REGULAR = new Set(['shopper', 'baker', 'sweeper', 'chat', 'couple', 'lantern', 'mender', 'owl', 'lamplighter']);
  function pickToday() {
    const q = new URLSearchParams(location.search).get('visitors');
    if (q !== null) return new Set(q.split(',').filter(Boolean));
    const r = dayRandom(454), pool = [...VISITORS];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const day = new Set(pool.slice(0, 2)), n = r();
    // a neighbour most days: the Shore's child, or (only once the Mill is open, so nothing is given away) the furnace-keeper
    if (n < 0.4 || (n < 0.75 && !isOpen('mill'))) day.add('child'); else if (n < 0.75) day.add('furnace');
    return day;
  }
  let today = new Set(), key = 'morning';
  const tod = () => (key === 'golden' ? 'g' : key === 'night' ? 'n' : 'm');
  const about = (id) => (REGULAR.has(id) || today.has(id)) && WHEN[id].includes(tod()) && (id !== 'furnace' || isOpen('mill'));

  // things that stand still come and go only where you can't see them (and never while you're standing on their spot)
  const statics = [];
  function addStatic(id, x, z, groups, shapeList = []) { shapeList.forEach((sh) => shapes.push(sh)); const st = { id, x, z, groups, shapes: shapeList, on: true }; statics.push(st); return st; }
  function setStatic(st, on) { st.on = on; st.groups.forEach((g) => { g.visible = on; }); st.shapes.forEach((sh) => { sh.off = !on; }); }

  // ---------- people who sit or stand still ----------
  // the old couple on the bench at the quay's end (seat top TOP + 0.325, backrest's front at z 3.46): they sit forward,
  // clear of the backrest, looking out to sea
  const SEAT = TOP + 0.325 - 0.39 * PH;
  const gran = person('gran', -20.62, 3.67, 0, true, SEAT), grandad = person('grandad', -20.18, 3.67, 0, true, SEAT);
  // the bench's own shape already keeps you off the seat; their feet reach z 4.0
  addStatic('couple', -20.4, 3.75, [gran.g, grandad.g], [{ kind: 'b', x: -20.4, z: 3.85, hx: 0.48, hz: 0.2, ry: 0, y0: -20, y1: TOP + 1.0 }]);
  // (#455) at night they have a lantern on the grass beside the bench, a soft pool of light round it (no real light:
  // lamps on the green and the land use pools of light, which keeps tablets smooth)
  const lantern = new THREE.Group(); lantern.position.set(-19.76, groundAt(-19.76, 3.74), 3.74); world.add(lantern);
  bake([part(new THREE.BoxGeometry(0.11, 0.015, 0.11), 0x3a3330, { y: 0.008 }), part(new THREE.BoxGeometry(0.11, 0.02, 0.11), 0x3a3330, { y: 0.17 }),
    part(new THREE.ConeGeometry(0.075, 0.05, 4), 0x3a3330, { y: 0.2, ry: Math.PI / 4 }), part(new THREE.TorusGeometry(0.03, 0.006, 3, 8, Math.PI), 0x3a3330, { y: 0.23 }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => part(new THREE.BoxGeometry(0.012, 0.16, 0.012), 0x3a3330, { x: a * 0.05, y: 0.09, z: b * 0.05 }))], lantern, { cast: false });
  { const flame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(2.2) })); flame.position.y = 0.09; lantern.add(flame);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffc56b, transparent: true, opacity: 0.55, depthWrite: false })); halo.position.y = 0.1; halo.scale.setScalar(0.9); lantern.add(halo);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: mistTex, color: 0xffc56b, transparent: true, opacity: 0.4, depthWrite: false })); pool.position.y = 0.012; lantern.add(pool); }
  addStatic('lantern', -19.76, 3.74, [lantern], [{ kind: 'c', x: -19.76, z: 3.74, r: 0.09, y0: -20, y1: TOP + 0.3 }]);
  // a fisher mending a net on the stool beside the Netmender's nets (stool top TOP + 0.385), facing the nets
  const MEND = new THREE.Vector3(-9.1, TOP, 0.05), MEND_RY = Math.atan2(-0.9, 0.4);
  const mender = person('mender', MEND.x, MEND.z, MEND_RY, true, TOP + 0.385 - 0.39 * PH);
  // (#457) the net lies across his lap, over his thighs and knees, and hangs down in front of his shins and boots, so
  // his legs never come through it; it's on his body, so it moves with him as he bends over it
  // it's a real net: a mesh of strings, with a cord along its top edge
  const netParts = [], NET = 0xe6dcc0, STR = 0.008;
  // the lap: strings running across and along, over his thighs (0.4 wide, from z 0.04 to 0.51)
  for (let i = 0; i <= 7; i++) netParts.push(part(new THREE.BoxGeometry(STR, STR, 0.47), NET, { x: -0.2 + i * 0.4 / 7, y: 0.548, z: 0.275 }));
  for (let j = 0; j <= 8; j++) netParts.push(part(new THREE.BoxGeometry(0.4, STR, STR), NET, { y: 0.548, z: 0.04 + j * 0.47 / 8 }));
  // hanging down in front of his shins, a little longer in the middle where it sags
  const drape = new THREE.Matrix4().makeRotationX(-0.12).setPosition(0, 0.39, 0.545);
  for (let i = 0; i <= 7; i++) { const x = -0.21 + i * 0.42 / 7, len = 0.3 + 0.04 * Math.cos(x / 0.21 * Math.PI / 2); netParts.push(part(new THREE.BoxGeometry(STR, len, STR), NET, { m: new THREE.Matrix4().multiplyMatrices(drape, new THREE.Matrix4().makeTranslation(x, 0.17 - len / 2, 0)) })); }
  for (let j = 0; j <= 5; j++) netParts.push(part(new THREE.BoxGeometry(0.42, STR, STR), NET, { m: new THREE.Matrix4().multiplyMatrices(drape, new THREE.Matrix4().makeTranslation(0, 0.17 - j * 0.3 / 5, 0)) }));
  netParts.push(part(new THREE.CylinderGeometry(0.009, 0.009, 0.44, 5), 0xc9a26b, { y: 0.552, z: 0.525, rz: Math.PI / 2 }));
  bake(netParts, mender.body, { cast: false });
  bake([...[0, 1, 2].map((i) => part(new THREE.SphereGeometry(0.035, 5, 4), i % 2 ? 0xe08a5a : 0xf0d27a, { x: -0.14 + i * 0.14, y: 0.05, z: 0.66 }))], mender.g, { cast: false });
  addStatic('mender', MEND.x, MEND.z, [mender.g], solid(MEND.x - 0.1, MEND.z + 0.05, 0.3));
  // two neighbours chatting at the back of the quay, by the boathouse end
  const chatA = person('chatA', -15.05, -1.25, Math.atan2(0.62, 0.2)), chatB = person('chatB', -14.43, -1.05, Math.atan2(-0.62, -0.2));
  addStatic('chat', -14.74, -1.15, [chatA.g, chatB.g], [...solid(-15.05, -1.25), ...solid(-14.43, -1.05)]);

  // ---------- (#455) visitors of the day who stay in one place ----------
  // the painter, at an easel near the green's right-hand shore, painting the harbour (clear of the shore's rocks, the
  // drying nets' posts and the pink tree; you can walk all round behind them)
  const painter = person('painter', -6.35, -6.6, Math.PI / 2);
  const easel = new THREE.Group(); easel.position.set(-5.97, TOP, -6.6); easel.rotation.y = -Math.PI / 2; world.add(easel);
  bake([
    ...[[-0.16, 0.08], [0.16, 0.08]].map(([x, z]) => part(new THREE.CylinderGeometry(0.014, 0.016, 1.05, 4), 0x8c6b4b, { x, y: 0.5, z, rx: -0.08, rz: x > 0 ? 0.1 : -0.1 })),
    part(new THREE.CylinderGeometry(0.014, 0.016, 1.0, 4), 0x8c6b4b, { y: 0.48, z: -0.2, rx: 0.32 }),
    part(new THREE.BoxGeometry(0.4, 0.025, 0.06), 0x8c6b4b, { y: 0.56, z: 0.12 }),
    part(new THREE.BoxGeometry(0.42, 0.34, 0.02), 0xf4f0e6, { y: 0.76, z: 0.11, rx: -0.12 }),
    // the painting: sky, the sea, a far shore and a little sail
    part(new THREE.BoxGeometry(0.38, 0.14, 0.004), 0xbfdbe0, { y: 0.83, z: 0.124, rx: -0.12 }), part(new THREE.BoxGeometry(0.38, 0.12, 0.004), 0x5aa3a8, { y: 0.7, z: 0.108, rx: -0.12 }),
    part(new THREE.BoxGeometry(0.2, 0.025, 0.004), 0x8fbb6c, { x: 0.08, y: 0.765, z: 0.118, rx: -0.12 }), part(new THREE.ConeGeometry(0.03, 0.07, 3), 0xf4eedf, { x: -0.07, y: 0.735, z: 0.118, rx: -0.12 })
  ], easel);
  addStatic('painter', -6.2, -6.6, [painter.g, easel], [...solid(-6.35, -6.6), { kind: 'c', x: -5.97, z: -6.6, r: 0.2, y0: -20, y1: TOP + 1.0 }]);
  // a family's picnic at a table in the open green, between the trees (the grown-ups sit on its benches, the child
  // stands at its end); seat tops at 0.33, so they sit just as the couple do
  const PIC = new THREE.Vector3(-9.0, TOP, -10.3);
  const table = new THREE.Group(); table.position.copy(PIC); world.add(table);
  bake([
    part(new THREE.BoxGeometry(1.1, 0.05, 0.56), 0x9a7650, { y: 0.62, n: 0.1 }), part(new THREE.BoxGeometry(1.12, 0.008, 0.58), 0xe8a7b4, { y: 0.649, n: 0.25, ns: 18 }),
    ...[-0.45, 0.45].map((x) => part(new THREE.BoxGeometry(0.06, 0.6, 0.5), 0x7a5d40, { x, y: 0.3 })),
    ...[-0.5, 0.5].map((z) => part(new THREE.BoxGeometry(1.1, 0.045, 0.24), 0x9a7650, { y: 0.31, z, n: 0.1 })),
    ...[-0.4, 0.4].flatMap((x) => [-0.5, 0.5].map((z) => part(new THREE.BoxGeometry(0.05, 0.29, 0.2), 0x7a5d40, { x, y: 0.145, z }))),
    part(new THREE.CylinderGeometry(0.11, 0.09, 0.12, 8), 0xc9a26b, { x: 0.3, y: 0.72, z: 0.05, n: 0.2, ns: 9 }),
    part(new THREE.CapsuleGeometry(0.045, 0.12, 3, 7), 0xc98f4a, { x: -0.15, y: 0.69, rz: Math.PI / 2, ry: 0.3 }),
    ...[[-0.35, 0.15], [0.05, -0.15]].map(([x, z]) => part(new THREE.CylinderGeometry(0.03, 0.025, 0.06, 7), 0xf4f0e6, { x, y: 0.685, z })),
    part(new THREE.SphereGeometry(0.035, 6, 5), 0xc46f63, { x: -0.05, y: 0.685, z: 0.15 }), part(new THREE.SphereGeometry(0.035, 6, 5), 0x8fbb6c, { x: 0.02, y: 0.685, z: 0.2 })
  ], table);
  const picA = person('picnicA', PIC.x - 0.22, PIC.z + 0.47, Math.PI, true), picB = person('picnicB', PIC.x + 0.24, PIC.z - 0.47, 0, true);
  const picKid = person('picnicKid', PIC.x + 0.72, PIC.z + 0.05, -Math.PI / 2);
  addStatic('picnic', PIC.x, PIC.z, [table, picA.g, picB.g, picKid.g], [{ kind: 'b', x: PIC.x, z: PIC.z, hx: 0.6, hz: 0.75, ry: 0, y0: -20, y1: TOP + 1.1 }, { kind: 'b', x: PIC.x, z: PIC.z, hx: 0.75, hz: 0.9, ry: 0, y0: -20, y1: TOP + 1.3, cam: true, person: true }, ...solid(PIC.x + 0.72, PIC.z + 0.05, 0.2)]);
  // a pedlar with a handcart of ribbons, pots and baskets, on the grass between the quay's end and the cottage's garden
  // (clear of the tree at (-20.7, -1.26) and the washing line; the shoppers' way in passes 1.6 in front)
  const pedlar = person('pedlar', -20.5, 0.35, Math.PI / 2);
  const cart = new THREE.Group(); cart.position.set(-19.87, TOP, 0.35); world.add(cart);
  bake([
    part(new THREE.BoxGeometry(0.5, 0.2, 0.78), 0x9a7650, { y: 0.42, n: 0.1 }), part(new THREE.BoxGeometry(0.46, 0.02, 0.74), 0x7a5d40, { y: 0.33 }),
    ...[-1, 1].map((sd) => part(new THREE.TorusGeometry(0.22, 0.03, 4, 12), 0x6b5240, { z: sd * 0.43, y: 0.24 })),
    ...[-1, 1].map((sd) => part(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6), 0x5a4636, { z: sd * 0.43, y: 0.24, rx: Math.PI / 2 })),
    ...[-1, 1].map((sd) => part(new THREE.BoxGeometry(0.45, 0.03, 0.03), 0x8c6b4b, { x: -0.4, y: 0.47, z: sd * 0.3 })),
    part(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4), 0x8c6b4b, { x: 0.2, y: 0.8, z: -0.33 }), part(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4), 0x8c6b4b, { x: 0.2, y: 0.8, z: 0.33 }),
    part(new THREE.BoxGeometry(0.42, 0.02, 0.84), 0xe8a7b4, { x: 0.08, y: 1.1, rz: 0.35, n: 0.25, ns: 14 }),
    ...[0xc46f63, 0xf5d36b, 0x9cc4b8, 0xb7a3d6].map((c, i) => part(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), c, { x: 0.05, y: 0.56, z: -0.27 + i * 0.18, rx: Math.PI / 2 })),
    part(new THREE.CylinderGeometry(0.08, 0.06, 0.12, 8), 0xc9a26b, { x: -0.1, y: 0.58, z: 0.2, n: 0.2, ns: 9 }), part(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), 0xb0745a, { x: -0.12, y: 0.57, z: -0.15 })
  ], cart);
  addStatic('pedlar', -20.2, 0.35, [pedlar.g, cart], [...solid(-20.5, 0.35), { kind: 'b', x: -19.95, z: 0.35, hx: 0.5, hz: 0.5, ry: 0, y0: -20, y1: TOP + 1.2 }]);
  // (#455) a neighbour from the Shore: the child with the bucket, rock-pooling at the far end of the land's shore
  const kidNb = makeChild(childLook || 'C', 0.77); kidNb.g.position.set(-32.6, groundAt(-32.6, 4.3), 4.3); kidNb.g.rotation.y = 0.2; world.add(kidNb.g);
  addStatic('child', -32.6, 4.3, [kidNb.g], solid(-32.6, 4.3, 0.22, 0.7));
  // (#455) at night an owl sits on the green's lamp post by the boathouse, its head turning to follow you
  const owl = new THREE.Group(); owl.position.set(-15.5, TOP + 1.375, -2.75); world.add(owl);
  const owlBody = new THREE.Group(); owl.add(owlBody); const owlHead = new THREE.Group(); owlHead.position.y = 0.15; owlBody.add(owlHead);
  bake([part(new THREE.SphereGeometry(0.085, 8, 6), 0x8a6a4e, { y: 0.075, sy: 1.2, n: 0.15, ns: 10 }), part(new THREE.SphereGeometry(0.06, 7, 5), 0xd9c39a, { y: 0.07, z: 0.045, sy: 1.2, sz: 0.6, n: 0.2, ns: 12 }),
    ...[-1, 1].map((sd) => part(new THREE.BoxGeometry(0.02, 0.012, 0.03), 0xc9a454, { x: sd * 0.03, y: 0.004, z: 0.04 }))], owlBody, { cast: false });
  const owlEyes = new THREE.Group(); owlHead.add(owlEyes);
  bake([part(new THREE.SphereGeometry(0.07, 8, 6), 0x8a6a4e, { sy: 0.9, n: 0.15, ns: 10 }), part(new THREE.CylinderGeometry(0.055, 0.055, 0.01, 10), 0xe8dcc0, { z: 0.058, rx: Math.PI / 2, sx: 1.25 }),
    ...[-1, 1].map((sd) => part(new THREE.ConeGeometry(0.018, 0.05, 4), 0x6b5240, { x: sd * 0.045, y: 0.065, rz: -sd * 0.3 })),
    part(new THREE.ConeGeometry(0.01, 0.025, 4), 0xc9a454, { y: -0.01, z: 0.07, rx: Math.PI / 2 + 0.4 })], owlHead, { cast: false });
  bake([...[-1, 1].map((sd) => part(new THREE.SphereGeometry(0.016, 6, 5), 0xf5d36b, { x: sd * 0.025, y: 0.008, z: 0.062 })), ...[-1, 1].map((sd) => part(new THREE.SphereGeometry(0.009, 5, 4), 0x1d1a18, { x: sd * 0.025, y: 0.008, z: 0.075 }))], owlEyes, { cast: false });
  addStatic('owl', -15.5, -2.75, [owl]);
  const owlState = { yaw: 0, blink: 0, next: 3, hop: -1, near: false };

  const STILL = [
    // (look: how far they turn your way as you pass; the couple on the bench keep looking out to sea; the picnic family
    // and the painter are busy)
    { p: gran, id: 'couple', rest: 0, nod: 0.7, look: 0 }, { p: grandad, id: 'couple', rest: 0, nod: 1.9, look: 0 }, { p: mender, id: 'mender', rest: MEND_RY, mend: true, look: 0.35 },
    { p: chatA, id: 'chat', rest: chatA.g.rotation.y, nod: 0, talk: 0, look: 0.5 }, { p: chatB, id: 'chat', rest: chatB.g.rotation.y, nod: 2.2, talk: 1, look: 0.5 },
    { p: painter, id: 'painter', rest: Math.PI / 2, paint: true, look: 0.25 }, { p: picA, id: 'picnic', rest: Math.PI, talk: 0, look: 0 }, { p: picB, id: 'picnic', rest: 0, talk: 1, look: 0 },
    { p: picKid, id: 'picnic', rest: -Math.PI / 2, hop: true, look: 0.6 }, { p: pedlar, id: 'pedlar', rest: Math.PI / 2, nod: 0.4, look: 0.7 },
    { p: { g: kidNb.g, body: kidNb.body || kidNb.g }, id: 'child', rest: 0.2, look: 0.7 }
  ];
  const still = STILL.map((s) => ({ ...s, env: 0, y0: s.p.g.position.y, st: statics.find((st) => st.id === s.id) }));

  // ---------- people who walk ----------
  // Routes (checked: see check()). The quay runs from x -19 to -2, its back edge at z -2.2, its paving to z 4.55; the land
  // carries on west past the quay's end. Shoppers walk one way round a loop, so nobody ever meets anyone head on:
  // in from the far west along z 2.45 (clear of the garden fence's corner at (-23.9, 2.06)), along the quay at z 2.45
  // (past the carter at (-12.9, 1.85) and the Netmender at (-13.6, 1.0)), down to the stall's left-hand end to buy, then
  // up and back along z 3.0 (between the bench and its lamp at z 3.43 and up, and the rowing boat and pots at 3.27 and
  // up, and the garden) to the far west again, out of sight. Two of them, half a loop apart; one waits behind the other.
  // (#455) The dog walker and the furnace-keeper go round the same loop and buy at the stall too; the dog trots behind
  // along the very way its walker went.
  const FAR = -46;
  // (on the land the way in keeps to z 2.3, and the way out dips to 2.88 to pass the rowing boat's nearest corner, at
  // (-28.69, 3.15), so the two stay 0.58 apart there)
  const SHOP_IN = [V(FAR, 2.3), V(-26.0, 2.3), V(-23.0, 2.45), V(-8.1, 2.45), V(-7.55, 1.3), V(-7.35, 0.55)];
  const SHOP_OUT = [V(-7.35, 0.55), V(-6.95, 0.75), V(-6.75, 1.5), V(-6.75, 3.0), V(-26.8, 3.0), V(-28.0, 2.88), V(-30.6, 2.88), V(-31.6, 3.0), V(FAR, 3.0)];
  // (#455) the postman comes in along the way in, turns off to the cottage's garden gate (at (-22.76, 1.43), between its
  // posts at (-23.03, 1.58) and (-22.5, 1.29)), leaves the post, and goes back west along the way out. Crossing the way
  // in, he looks both ways first, and steps out only once nobody is coming along it nearby (otherwise each could wait for
  // the other for ever).
  // (On leaving the stall, buyers step east first, away from whoever is queueing behind them, for the same reason.)
  const POST_IN = [V(FAR, 2.3), V(-26.0, 2.3), V(-23.3, 2.44), V(-22.62, 2.2), V(-22.58, 1.92)];
  const POST_OUT = [V(-22.58, 1.92), V(-22.15, 2.3), V(-21.9, 3.0), V(-26.8, 3.0), V(-28.0, 2.88), V(-30.6, 2.88), V(-31.6, 3.0), V(FAR, 3.0)];
  // (#455) the lamplighter comes along the back of the land (behind the cottage, whose nearest corner is at
  // (-23.68, -2.31)), onto the green just in front of its three lamp posts (z -2.75; the stroller keeps to -3.35), lights
  // them one by one from the boathouse end, and goes back the way he came
  const LAMP_X = [-15.5, -11.0, -6.0];
  const LAMP_IN = [V(FAR + 4, -3.1), V(-22.2, -3.1), V(-20.6, -2.45), V(-6.3, -2.45)];
  // the sweeper sweeps up and down the west end of the quay
  const SWEEP = [V(-18.45, -0.95), V(-16.85, -0.95)];
  const legOf = (pts) => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, cum, L: cum[cum.length - 1] }; };
  const pointAt = (leg, s) => { const { pts, cum } = leg; s = Math.max(0, Math.min(leg.L, s)); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return pts[i - 1].clone().lerp(pts[i], k); };
  // each walker keeps its own copy of its routes (a shopper leaving while you watch strolls on further west)
  const copy = (pts) => legOf(pts.map((p) => p.clone()));
  const legsFor = () => ({ in: copy(SHOP_IN), out: copy(SHOP_OUT), sweepA: copy(SWEEP), sweepB: copy([...SWEEP].reverse()), postIn: copy(POST_IN), postOut: copy(POST_OUT), lampIn: copy(LAMP_IN), lampOut: copy([...LAMP_IN].reverse()) });
  // where along the lamplighter's way each lamp is lit (he stops just in front of its post, the last a step short of it)
  const lampLeg = legOf(LAMP_IN), LAMP_S = LAMP_X.map((x) => { let best = 0, bd = 1e9; for (let s = 0; s <= lampLeg.L; s += 0.02) { const d = Math.abs(pointAt(lampLeg, s).x - x); if (d < bd) { bd = d; best = s; } } return best; });

  const broom = (g) => {
    const b = new THREE.Group(); b.position.set(0.25, 0.5, 0.1); g.add(b);
    // (#457) the handle runs from above his hand down and forwards into the brush's block (it used to run backwards,
    // leaving the brush lying on its own on the ground)
    bake([part(new THREE.CylinderGeometry(0.014, 0.014, 0.84, 5).translate(0, -0.1, 0).rotateX(-0.62), 0x8c6b4b, {}),
      part(new THREE.BoxGeometry(0.26, 0.05, 0.07), 0x6b5240, { y: -0.44, z: 0.32 }), part(new THREE.BoxGeometry(0.28, 0.07, 0.08), 0xd9c39a, { y: -0.48, z: 0.33, n: 0.2, ns: 14 })], b);
    return b;
  };
  // the lamplighter's long pole, with a little flame at its tip; he raises it to each lamp
  const lampPole = (g) => {
    const b = new THREE.Group(); b.position.set(0.22, 0.47, 0.06); g.add(b);
    bake([part(new THREE.CylinderGeometry(0.011, 0.013, 0.95, 5).translate(0, 0.42, 0), 0x6b5240, {}), part(new THREE.CylinderGeometry(0.02, 0.016, 0.06, 6), 0xc9a454, { y: 0.9 })], b);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc56b).multiplyScalar(2.2) })); tip.position.y = 0.95; b.add(tip);
    b.rotation.x = 0.55; return b;
  };
  // the dog: low-poly, sandy, with a wagging tail; it trots behind its walker and sits while they buy
  const makeDog = () => {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    bake([part(new THREE.BoxGeometry(0.13, 0.12, 0.3), 0xc9a26b, { y: 0.2, n: 0.15, ns: 10 }), part(new THREE.BoxGeometry(0.11, 0.11, 0.12), 0xc9a26b, { y: 0.29, z: 0.2, n: 0.15, ns: 10 }),
      part(new THREE.BoxGeometry(0.07, 0.06, 0.08), 0xd9bf8e, { y: 0.27, z: 0.29 }), part(new THREE.BoxGeometry(0.03, 0.025, 0.02), 0x2a2420, { y: 0.29, z: 0.335 }),
      ...[-1, 1].map((sd) => part(new THREE.BoxGeometry(0.03, 0.07, 0.05), 0x8a6a4e, { x: sd * 0.05, y: 0.34, z: 0.19, rz: sd * 0.3 })),
      ...[-1, 1].map((sd) => part(new THREE.SphereGeometry(0.012, 5, 4), 0x2a2420, { x: sd * 0.03, y: 0.315, z: 0.262 })),
      part(new THREE.TorusGeometry(0.05, 0.012, 3, 10), 0xc46f63, { y: 0.27, z: 0.14, rx: Math.PI / 2 + 0.3 })], body, { cast: true });
    const legs = [[-0.045, -0.1], [0.045, -0.1], [-0.045, 0.1], [0.045, 0.1]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, 0.16, z); body.add(l); bake([part(new THREE.BoxGeometry(0.035, 0.16, 0.035), 0xc9a26b, { y: -0.08 })], l, { cast: false }); return l; });
    const tail = new THREE.Group(); tail.position.set(0, 0.24, -0.15); body.add(tail); bake([part(new THREE.CylinderGeometry(0.012, 0.018, 0.13, 4).translate(0, 0.06, 0), 0xc9a26b, {})], tail, { cast: false }); tail.rotation.x = -0.7;
    world.add(g); return { g, body, legs, tail, trail: [], sit: 0, spd: 0, amp: 0, ph: 0 };
  };
  const walkers = [
    { id: 'shopper', p: person('shopper', FAR, 2.45, -Math.PI / 2), leg: 'in', s: 0, pause: 0, r: 0.24, buy: true },
    { id: 'baker', p: person('baker', FAR, 2.45, -Math.PI / 2), leg: 'away', s: 0, pause: 0, r: 0.24, buy: true },
    { id: 'sweeper', p: person('sweeper', SWEEP[0].x, SWEEP[0].y, Math.PI / 2), leg: 'sweepA', s: 0, pause: 0, r: 0.24, sweep: true },
    { id: 'dogwalker', p: person('dogwalker', FAR, 2.45, -Math.PI / 2), leg: 'away', s: 0, pause: 0, r: 0.24, buy: true },
    { id: 'furnace', p: person('furnace', FAR, 2.45, -Math.PI / 2), leg: 'away', s: 0, pause: 0, r: 0.24, buy: true },
    { id: 'postman', p: person('postman', FAR, 2.45, -Math.PI / 2), leg: 'away', s: 0, pause: 0, r: 0.24, post: true },
    { id: 'lamplighter', p: person('lamplighter', FAR, -3.1, Math.PI / 2), leg: 'off', s: 0, pause: 0, r: 0.24, lamp: true }
  ];
  const W = Object.fromEntries(walkers.map((w) => [w.id, w]));
  W.sweeper.broom = broom(W.sweeper.p.g);
  W.lamplighter.pole = lampPole(W.lamplighter.p.g);
  const dog = makeDog(); W.dogwalker.dog = dog;
  walkers.forEach((w) => { w.yaw = w.p.g.rotation.y; w.waited = 0; w.phase = 0; w.legs = legsFor(); });
  const SPEED = 0.55;
  [gran, grandad, mender, chatA, chatB, painter, picA, picB, picKid, pedlar].forEach((p) => own(p.g));
  [lantern, easel, table, cart, kidNb.g, owl, dog.g, ...walkers.map((w) => w.p.g)].forEach((g) => own(g));

  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), _v = new THREE.Vector3();
  const seen = (x, z) => { pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm); return frustum.containsPoint(_v.set(x, TOP + 0.6, z)) && camera.position.distanceTo(_v) < 34; };

  function place(w) {
    const leg = w.legs[w.leg], p = pointAt(leg, w.s), q = pointAt(leg, w.s + 0.05);
    w.p.g.position.set(p.x, groundAt(p.x, p.y), p.y);
    if (q.distanceToSquared(p) > 1e-6) w.yaw = Math.atan2(q.x - p.x, q.y - p.y);
    w.p.g.rotation.y = w.yaw;
    if (w.dog) { w.dog.trail = [[p.x, p.y]]; w.dog.g.position.set(p.x, groundAt(p.x, p.y), p.y); w.dog.g.visible = w.p.g.visible; }
  }
  const hideWalker = (w, leg = 'away', pause = 1) => { w.leg = leg; w.pause = pause; w.p.g.visible = false; if (w.dog) w.dog.g.visible = false; };

  // ---------- (#455) the green's lamps, lit one by one by the lamplighter at golden hour ----------
  // (at night they're lit as always; by day they rest). Each lamp's light is the post's own, found by where it stands;
  // a soft warm halo shows round each lit head.
  const greenLamps = LAMP_X.map((x) => {
    const l = lamps.reduce((b, q) => (!b || Math.hypot(q.position.x - x, q.position.z + 2.75) < Math.hypot(b.position.x - x, b.position.z + 2.75) ? q : b), null);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xffc56b, transparent: true, opacity: 0, depthWrite: false })); halo.position.set(x, TOP + 1.2, -2.75); halo.scale.setScalar(1.1); world.add(halo);
    return { x, l, halo, lit: 0, k: 0 };
  });
  const lampBase = () => greenLamps.forEach((g) => { if (g.l) g.l.intensity = g.l.userData.power * (0.15 + nightNow()); });
  let lampsDone = false, lastKey = null;
  // (#461) the one you're talking to (or walking up to) stops and turns to you; walking people carry on afterwards
  let talkId = null, holdId = null, holdT = 0;
  const heldNow = (id) => id === talkId || (id === holdId && holdT > 0);

  // a fresh start each time you step onto the quay: the shopper is on her way in, the others out of sight, coming soon
  function start() {
    key = getKey(); lastKey = key; today = pickToday();
    walkers.forEach((w) => { w.legs = legsFor(); w.waited = 0; w.pause = 0; w.p.body.rotation.x = 0; });
    const { shopper: sh, sweeper: sw, lamplighter: ll } = W;
    if (about('shopper')) { sh.leg = 'in'; sh.s = sh.legs.in.cum[1] - 6.5; sh.p.g.visible = true; place(sh); } else hideWalker(sh, 'away', 5);
    hideWalker(W.baker, 'away', 9); hideWalker(W.dogwalker, 'away', 4); hideWalker(W.furnace, 'away', 22); hideWalker(W.postman, 'away', 14);
    if (about('sweeper')) { sw.leg = 'sweepA'; sw.s = 0.6; sw.p.g.visible = true; place(sw); } else hideWalker(sw, 'off');
    // at golden hour the green's lamps wait for the lamplighter; he sets off soon after you arrive
    lampsDone = key !== 'golden'; greenLamps.forEach((g) => { g.lit = key === 'golden' ? 0 : 1; g.k = g.lit; });
    hideWalker(ll, 'off', 3);
    statics.forEach((st) => setStatic(st, about(st.id))); rebuild();
    still.forEach((s) => { s.env = 0; s.p.g.rotation.y = s.rest; s.p.body.rotation.set(0, 0, 0); s.p.g.position.y = s.y0; });
    owlState.yaw = 0; owlState.hop = -1;
    boatHome(true);
    gulls.forEach((g) => home(g)); fishSpots.forEach((f) => { f.st = 'idle'; f.k = 1; });
    petals.forEach((pt) => { pt.t = -1; }); trees.forEach((tr) => { tr.cool = 0; });
  }

  // others in the way: the visitor's walker, the stroller, the cat when it moves, the dog, and each other
  function blocked(w, nx, nz) {
    const cx = w.p.g.position.x, cz = w.p.g.position.z;
    // (two walking people allow each other 0.44 between their middles: less than the 0.55 between the shoppers' two lanes,
    // so they pass each other freely and only wait when one catches up with the other)
    // (and should two walkers ever both be kept waiting by each other a long while, the one first in the list goes on)
    const i = walkers.indexOf(w);
    const all = [...others().map((o) => ({ ...o, gap: o.r + w.r + 0.08 })), ...walkers.filter((o, j) => o !== w && o.p.g.visible && !(w.waited > 8 && o.waited > 8 && j > i)).map((o) => ({ x: o.p.g.position.x, z: o.p.g.position.z, gap: 0.44 })),
      // (#459) the dog too, unless it has kept someone waiting a long while (sitting by its walker in a crowd at the stall)
      ...(dog.g.visible && w.dog !== dog && w.waited < 6 ? [{ x: dog.g.position.x, z: dog.g.position.z, gap: 0.36 }] : [])];
    // only a step that takes you closer to someone too near is held back (so nobody ever waits for ever)
    return all.some((o) => { const d2 = (nx - o.x) ** 2 + (nz - o.z) ** 2; return d2 < o.gap ** 2 && d2 < (cx - o.x) ** 2 + (cz - o.z) ** 2; });
  }
  function stepWalker(w, t, dt) {
    const g = w.p.g;
    if (w.leg === 'off') {   // not out at this time of day (the sweeper, the lamplighter)
      if (w.sweep && about('sweeper') && !seen(SWEEP[0].x, SWEEP[0].y) && !seen(SWEEP[1].x, SWEEP[1].y)) { w.leg = 'sweepA'; w.s = 0; g.visible = true; place(w); }
      if (w.lamp && key === 'golden' && !lampsDone && (w.pause -= dt) <= 0) { const p = w.legs.lampIn.pts[0]; if (!seen(p.x, p.y)) { w.leg = 'lampIn'; w.s = 0; w.lit = 0; g.visible = true; place(w); } else w.pause = 1; }
      return;
    }
    if (w.leg === 'away') {   // out of sight to the west; back when nobody can see the spot where they appear
      if ((w.pause -= dt) > 0) return;
      if (!about(w.id)) { w.pause = 3; return; }   // gone home for the day (or not today's visitor)
      const legIn = w.post ? w.legs.postIn : w.legs.in, p = legIn.pts[0];
      if (seen(p.x, p.y) || walkers.some((o) => o !== w && o.p.g.visible && Math.hypot(o.p.g.position.x - p.x, o.p.g.position.z - p.y) < 3)) { w.pause = 1; return; }
      w.leg = w.post ? 'postIn' : 'in'; w.s = 0; g.visible = true; place(w); return;
    }
    // (#461) stopped to talk: they stand and turn to face you (the lamplighter finishes lighting a lamp first)
    if (heldNow(w.id) && !(w.lamp && w.pause > 0)) {
      const m = me(); w.yaw = angTo(w.yaw, Math.atan2(m.x - g.position.x, m.z - g.position.z), Math.min(1, dt * 2.5)); g.rotation.y = w.yaw;
      w.p.body.rotation.x = 0; g.position.y = groundAt(g.position.x, g.position.z); return;
    }
    // the sweeper goes home once the day is done, as soon as nobody's watching
    if (w.sweep && !about('sweeper') && !seen(g.position.x, g.position.z)) { hideWalker(w, 'off'); return; }
    if (w.pause > 0) {
      w.pause -= dt;
      if (w.sweep) { w.broom.rotation.y = Math.sin(t * (reduced ? 2.4 : 4)) * 0.4; return; }
      if (w.lamp) {   // reaching up to the lamp with his pole, and down again
        const k = 1 - Math.max(0, w.pause) / 3.2, up = Math.sin(Math.min(1, k) * Math.PI);
        w.yaw = angTo(w.yaw, Math.PI, Math.min(1, dt * 3)); g.rotation.y = w.yaw;
        w.pole.rotation.x = lerp(0.55, -0.05, smooth(Math.min(1, up * 1.6)));
        if (k > 0.5 && greenLamps[w.lit].lit === 0) greenLamps[w.lit].lit = 1;
        if (w.pause <= 0) { w.lit++; w.pole.rotation.x = 0.55; if (w.lit >= LAMP_X.length) { w.leg = 'lampOut'; w.s = 0; } }
        return;
      }
      // buying (facing the stall) or leaving the post at the gate: a little nod now and then, then on their way
      w.yaw = angTo(w.yaw, w.post ? Math.atan2(-0.55, -0.18) : Math.PI, Math.min(1, dt * 3)); g.rotation.y = w.yaw;
      w.p.body.rotation.x = Math.max(0, Math.sin(t * 1.6)) * 0.05;
      if (w.pause <= 0 && w.post && walkers.some((o) => o !== w && o.p.g.visible && o.leg === 'in' && o.p.g.position.x > -26.5 && o.p.g.position.x < -21.3)) { w.pause = 0.3; return; }
      if (w.pause <= 0) { w.p.body.rotation.x = 0; w.leg = w.post ? 'postOut' : 'out'; w.s = 0; }
      return;
    }
    const leg = w.legs[w.leg], v = SPEED * (reduced ? 0.6 : 1);
    let ns = Math.min(leg.L, w.s + v * dt);
    // the lamplighter stops at each lamp in turn
    const stopAt = w.leg === 'lampIn' && w.lit < LAMP_S.length ? LAMP_S[w.lit] : null;
    if (stopAt !== null && ns >= stopAt) ns = stopAt;
    const np = pointAt(leg, ns);
    if (blocked(w, np.x, np.y)) {
      w.waited += dt;
      // the sweeper, kept waiting by you, turns round and sweeps the other way (as the stroller does)
      if (w.sweep && w.waited > 3) { const L = leg.L; w.leg = w.leg === 'sweepA' ? 'sweepB' : 'sweepA'; w.s = L - w.s; w.waited = 0; }
      g.position.y = groundAt(g.position.x, g.position.z);
      return;
    }
    w.waited = 0; w.s = ns; w.phase += v * dt;
    const q = pointAt(leg, Math.min(leg.L, ns + 0.12));
    if (q.distanceToSquared(np) > 1e-6) w.yaw = angTo(w.yaw, Math.atan2(q.x - np.x, q.y - np.y), Math.min(1, dt * 5));   // turns smoothly, facing the way they go
    g.rotation.y = w.yaw;
    g.position.set(np.x, groundAt(np.x, np.y) + (reduced ? 0 : Math.abs(Math.sin(w.phase * 7)) * 0.03), np.y);
    if (w.sweep) w.broom.rotation.y = Math.sin(t * (reduced ? 2.4 : 4)) * 0.4;
    if (stopAt !== null && ns >= stopAt) { w.pause = 3.2; return; }
    if (ns >= leg.L) {
      if (w.leg === 'in') w.pause = 6 + Math.random() * 3;
      else if (w.leg === 'postIn') w.pause = 4 + Math.random() * 2;
      else if (w.leg === 'out' || w.leg === 'postOut' || w.leg === 'lampOut') {
        // gone west out of sight; if you're watching, they keep strolling on until you aren't (or they're far off)
        if (seen(np.x, np.y) && np.x > -64) { const pts = leg.pts; pts[pts.length - 1].x -= 2; w.legs[w.leg] = legOf(pts); return; }
        if (w.lamp) lampsDone = true;
        w.legs = legsFor();
        hideWalker(w, w.lamp ? 'off' : 'away', w.post ? 120 + Math.random() * 60 : 14 + Math.random() * 14);
      } else { w.leg = w.leg === 'sweepA' ? 'sweepB' : 'sweepA'; w.s = 0; w.pause = 1.8 + Math.random() * 1.5; }
    }
  }
  // the dog follows the way its walker went, half a metre behind, and sits while they buy
  function stepDog(t, dt) {
    const w = W.dogwalker, d = dog;
    d.g.visible = w.p.g.visible; if (!d.g.visible) return;
    const hx = w.p.g.position.x, hz = w.p.g.position.z, last = d.trail[d.trail.length - 1];
    if (!last || Math.hypot(hx - last[0], hz - last[1]) > 0.04) d.trail.push([hx, hz]);
    // the point half a metre back along the trail
    // (#459) measured back from where its walker is right now, not from the last saved point: that made it stand still,
    // then jump to catch up, over and over
    const pts = [...d.trail, [hx, hz]];
    let left = 0.5, i = pts.length - 1, at = [hx, hz];
    while (i > 0 && left > 0) { const [ax, az] = pts[i], [bx, bz] = pts[i - 1], seg = Math.hypot(ax - bx, az - bz); if (seg >= left) { const k = left / seg; at = [ax + (bx - ax) * k, az + (bz - az) * k]; left = 0; break; } left -= seg; at = [bx, bz]; i--; }
    if (i > 2) d.trail.splice(0, i - 2);
    const moved = Math.hypot(at[0] - d.g.position.x, at[1] - d.g.position.z);
    if (moved > 1e-4) d.g.rotation.y = angTo(d.g.rotation.y, Math.atan2(at[0] - d.g.position.x, at[1] - d.g.position.z), Math.min(1, dt * 6));
    d.g.position.set(at[0], groundAt(at[0], at[1]), at[1]);
    // (#459) its pace is eased, and its legs step in time with the ground it covers, so it never twitches between walking
    // and standing from one moment to the next
    d.spd += (moved / Math.max(dt, 1e-3) - d.spd) * Math.min(1, dt * 3);
    d.amp += ((d.spd > 0.12 ? 1 : 0) - d.amp) * Math.min(1, dt * 3.5);
    d.ph += moved * 20;
    d.sit += ((d.spd < 0.04 ? 1 : 0) - d.sit) * Math.min(1, dt * 2);
    const sp = reduced ? 0.5 : 1, going = d.amp > 0.5;
    d.legs.forEach((l, k) => { l.rotation.x = Math.sin(d.ph + (k % 2 ? Math.PI : 0) + (k > 1 ? Math.PI / 2 : 0)) * 0.5 * d.amp; });
    d.body.rotation.x = -0.35 * d.sit; d.body.position.y = -0.03 * d.sit;
    d.tail.rotation.z = Math.sin(t * (going ? 10 : 6) * sp) * 0.5;
  }

  // ---------- (#455) the fishing boat comes home at golden hour ----------
  // By day it lies at anchor out at sea, the fisher aboard; from golden hour it's moored along the quay's edge, between the
  // two moored boats (x -10.3, z 5.4: since #474 the boat is 1.3 times the size, about 1.0 clear of the yellow boat's bow, 0.36 of the little shoal at x -12 and 0.3 of the quay wall), the fisher
  // aboard unloading; at night the fisher has gone home. It moves only when you can see neither spot.
  function boatHome(now) {
    if (!fishingBoat) return;
    const { boat, aboard, away, homeAt } = fishingBoat, want = key === 'morning' ? away : homeAt, at = boat.position;
    if (Math.hypot(at.x - want[0], at.z - want[1]) > 0.01 && (now || (!seen(at.x, at.z) && !seen(want[0], want[1])))) { at.x = want[0]; at.z = want[1]; boat.rotation.y = want[2]; }
    const crew = key !== 'night';
    if (aboard.visible !== crew && (now || !seen(at.x, at.z))) aboard.visible = crew;
  }

  // ---------- (#455) the rhythm of the day: who's out changes only where you can't see ----------
  let tick = 0;
  function rhythm(dt, w) {
    key = getKey();
    if (key !== lastKey) {
      // golden hour has come while you're here: the lamps wait for the lamplighter
      if (key === 'golden' && lastKey === 'morning') { lampsDone = false; greenLamps.forEach((g) => { g.lit = 0; }); W.lamplighter.pause = 4; }
      if (key !== 'golden') greenLamps.forEach((g) => { g.lit = 1; });
      lastKey = key;
    }
    if ((tick -= dt) > 0) return; tick = 0.5;
    let changed = false;
    statics.forEach((st) => { const want = about(st.id); if (want !== st.on && !seen(st.x, st.z) && Math.hypot(w.x - st.x, w.z - st.z) > 2.2) { setStatic(st, want); changed = true; } });
    if (changed) rebuild();
    boatHome(false);
  }
  function stepLamps(dt) {
    greenLamps.forEach((g) => {
      g.k += (g.lit - g.k) * Math.min(1, dt * 1.5);
      const golden = key === 'golden';
      g.halo.material.opacity += ((golden ? 0.5 * g.k : 0) - g.halo.material.opacity) * Math.min(1, dt * 2);
      g.halo.visible = g.halo.material.opacity > 0.01;
      if (g.l) g.l.intensity = g.l.userData.power * (golden ? 0.15 + 0.75 * g.k : 0.15 + nightNow());
    });
  }
  // the owl turns its head to follow you, blinks now and then, and gives a little shuffle when you come close
  function stepOwl(t, dt, w) {
    if (!owl.visible) return;
    const dx = w.x - owl.position.x, dz = w.z - owl.position.z, d = Math.hypot(dx, dz), sp = reduced ? 0.5 : 1;
    const goal = d < 8 ? Math.max(-2.2, Math.min(2.2, Math.atan2(dx, dz))) : 0;
    owlState.yaw = angTo(owlState.yaw, goal, Math.min(1, dt * 1.6 * sp)); owlHead.rotation.y = owlState.yaw;
    if ((owlState.next -= dt) <= 0) { owlState.blink = 0.18; owlState.next = 2.5 + Math.random() * 4; }
    owlState.blink = Math.max(0, owlState.blink - dt); owlEyes.scale.y = owlState.blink > 0 ? 0.1 : 1;
    if (d < 1.8 && !owlState.near) { owlState.near = true; owlState.hop = 0; } else if (d > 2.6) owlState.near = false;
    if (owlState.hop >= 0) { owlState.hop += dt * sp; const k = owlState.hop / 0.9; owlBody.position.y = reduced ? 0 : Math.abs(Math.sin(k * Math.PI * 2)) * 0.03; owlHead.rotation.z = Math.sin(k * Math.PI * 2) * 0.35; if (k >= 1) { owlState.hop = -1; owlBody.position.y = 0; owlHead.rotation.z = 0; } }
  }

  // ---------- the perched gulls lift off as you come near, wheel over the water and land again once you've gone ----------
  // From each perch they rise straight up first (clear of the market roof, the lamp post and the bollard), then fly out
  // to circle over the harbour's open water at 4.4 and up (above the wheeling gulls, which keep below 3.8), a quarter
  // of a turn apart and at their own heights, so they never meet. Back the same way.
  const CIRC = new THREE.Vector3(1.2, 0, 2.0), CR = 1.3;
  const gulls = perched.map((g, i) => {
    const wings = new THREE.Group(); g.add(wings); wings.visible = false;
    const half = (sd) => { const h = new THREE.Group(); wings.add(h); bake([part(new THREE.BoxGeometry(0.11, 0.012, 0.2), 0xe8ebe6, { x: -0.02, z: sd * 0.1 }), part(new THREE.BoxGeometry(0.06, 0.012, 0.06), 0x9aa3a8, { x: -0.04, z: sd * 0.21 })], h, { cast: false }); return h; };
    // the gull on the bollard sits right beside the lamp post, so it rises out over the water, away from it
    const rise = i === 0 ? new THREE.Vector3(0.6, 0.6, 0.3) : new THREE.Vector3(0, 0.8, 0);
    return { g, i, wings, L: half(1), R: half(-1), home: g.position.clone(), up: g.position.clone().add(rise), ry: g.rotation.y, st: 'sit', t: 0, cool: 0, from: new THREE.Vector3() };
  });
  function home(gl) { gl.st = 'sit'; gl.t = 0; gl.g.position.copy(gl.home); gl.g.rotation.set(0, gl.ry, 0); gl.wings.visible = false; }
  const circPt = (gl, t) => { const a = t * 0.55 + gl.i * Math.PI / 2; return new THREE.Vector3(CIRC.x + Math.cos(a) * CR, 4.4 + gl.i * 0.3, CIRC.z + Math.sin(a) * CR); };
  function stepGull(gl, t, dt, w) {
    const g = gl.g, sp = reduced ? 0.55 : 1, d = Math.hypot(w.x - gl.home.x, w.z - gl.home.z);
    const flap = (fast) => { const a = Math.sin(t * (fast ? 16 : 7) * sp) * (fast ? 0.7 : 0.35); gl.L.rotation.x = -a; gl.R.rotation.x = a; };
    const face = (from, to) => { const dx = to.x - from.x, dz = to.z - from.z; if (Math.hypot(dx, dz) > 1e-4) g.rotation.y = angTo(g.rotation.y, Math.atan2(-dz, dx), Math.min(1, dt * 6)); };
    gl.cool -= dt;
    // (higher perches notice you from a little further off: 1.9 by the bollard, 2.6 on the market roof)
    if (gl.st === 'sit') { if (d < 1.8 + 0.4 * (gl.home.y - TOP) && gl.cool <= 0) { gl.st = 'up'; gl.t = 0; gl.wings.visible = true; } return; }
    gl.t += dt * sp;
    const up = gl.up;
    if (gl.st === 'up') {   // straight up, wings beating
      g.position.lerpVectors(gl.home, up, smooth(Math.min(1, gl.t / 0.9))); flap(true);
      if (gl.t >= 0.9) { gl.st = 'out'; gl.t = 0; gl.from.copy(g.position); }
    } else if (gl.st === 'out') {   // out over the water to its circle
      const k = smooth(Math.min(1, gl.t / 2.6)), to = circPt(gl, t), was = g.position.clone();
      g.position.lerpVectors(gl.from, to, k); g.position.y += Math.sin(k * Math.PI) * 0.4; face(was, g.position); flap(true);
      if (gl.t >= 2.6) { gl.st = 'circle'; gl.t = 0; }
    } else if (gl.st === 'circle') {   // wheeling, gliding now and then, until you've moved off
      const was = g.position.clone(); g.position.copy(circPt(gl, t)); face(was, g.position); g.rotation.z = -0.25;
      if (Math.sin(t * 0.9 + gl.i) > 0.2) flap(false); else { gl.L.rotation.x = -0.1; gl.R.rotation.x = 0.1; }
      if (gl.t > 6 && d > 4) { gl.st = 'back'; gl.t = 0; gl.from.copy(g.position); g.rotation.z = 0; }
    } else if (gl.st === 'back') {   // glides back above its perch
      const k = smooth(Math.min(1, gl.t / 3)), was = g.position.clone();
      g.position.lerpVectors(gl.from, up, k); g.position.y += Math.sin(k * Math.PI) * 0.3; face(was, g.position); flap(false);
      if (gl.t >= 3) { gl.st = 'down'; gl.t = 0; }
    } else if (gl.st === 'down') {   // and drops gently onto it, settling the way it sat
      g.position.lerpVectors(up, gl.home, smooth(Math.min(1, gl.t / 1.1))); flap(true); g.rotation.y = angTo(g.rotation.y, gl.ry, Math.min(1, dt * 4));
      if (gl.t >= 1.1) { home(gl); gl.cool = 2; }
    }
  }

  // ---------- little shoals by the quay's edge, scattering as you walk up ----------
  const fishMat = new THREE.MeshLambertMaterial({ color: 0x355f68, transparent: true, opacity: 0.75, depthWrite: false });
  const fishG = (() => { const g = new THREE.SphereGeometry(0.05, 6, 4); g.scale(1.8, 0.4, 0.7); const t = new THREE.ConeGeometry(0.035, 0.06, 3); t.rotateZ(-Math.PI / 2); t.scale(1, 0.4, 1); t.translate(-0.11, 0, 0); return [g, t]; })();
  const fishSpots = edgeSpots.map(([x, z, y], j) => {
    const fish = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Group(); fishG.forEach((geo) => m.add(new THREE.Mesh(geo, fishMat))); world.add(m); return { m, a: i / 6 * Math.PI * 2 + j, r: 0.18 + (i % 3) * 0.09, dir: new THREE.Vector3() }; });
    return { x, z, y, fish, st: 'idle', t: 0, k: 1 };
  });
  function stepFish(f, t, dt, w) {
    const d = Math.hypot(w.x - f.x, w.z - f.z), sp = reduced ? 0.5 : 1;
    if (f.st === 'idle' && d < 1.8) {   // away they dart, out from the quay, sinking out of sight
      f.st = 'dart'; f.t = 0; ring(f.x, f.z, 0.7);
      f.fish.forEach((q) => { q.dir.set(q.m.position.x - w.x, 0, q.m.position.z - w.z).normalize(); });
    }
    if (f.st === 'dart') { f.t += dt; if (f.t > 1.2) { f.st = 'gone'; f.t = 0; } }
    if (f.st === 'gone') { f.t = d > 3.5 ? f.t + dt : 0; if (f.t > 5) { f.st = 'idle'; f.k = 0; } }   // back once you've moved off
    if (f.st === 'idle') f.k = Math.min(1, f.k + dt / 2.5);
    f.fish.forEach((q, i) => {
      if (f.st === 'idle') {
        const a = q.a + t * 0.35 * sp;
        q.m.position.set(f.x + Math.cos(a) * q.r, f.y, f.z + Math.sin(a) * q.r * 0.7); q.m.rotation.y = -a - Math.PI / 2 + Math.sin(t * 3 + i) * 0.15;
        q.m.scale.setScalar(smooth(f.k));
      } else if (f.st === 'dart') {
        const k = Math.min(1, f.t / (reduced ? 1.2 : 0.7));
        q.m.position.addScaledVector(q.dir, dt * 2.2 * (1 - k) * sp); q.m.rotation.y = Math.atan2(-q.dir.z, q.dir.x);
        q.m.scale.setScalar(Math.max(0.001, 1 - smooth(Math.min(1, f.t / 1.2))));
      } else q.m.scale.setScalar(0.001);
    });
  }

  // ---------- petals drift down from the pink trees as you pass under them ----------
  // (#457) each petal is a petal, not a little square: a rounded oval, a touch narrower at its base, gently cupped so it
  // catches the light as it turns
  const petalGeo = (() => {
    const g = new THREE.CircleGeometry(0.036, 9); g.scale(1.3, 1, 1); const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), d = Math.hypot(x / 1.3, y) / 0.036;
      a.setY(i, y * (0.75 + 0.25 * Math.min(1, (x / 0.047 + 1) / 1.4))); a.setZ(i, 0.011 * d * d); }
    g.computeVertexNormals(); return g;
  })();
  const petalMesh = new THREE.InstancedMesh(petalGeo, new THREE.MeshLambertMaterial({ color: 0xf3b8c4, side: THREE.DoubleSide, flatShading: true }), 48);
  petalMesh.frustumCulled = false; petalMesh.castShadow = false; world.add(petalMesh);
  const petals = Array.from({ length: 48 }, () => ({ t: -1, from: new THREE.Vector3(), gy: 0, spin: 0, sway: 0 }));
  const trees = pinkTrees.map(([x, z, cy, r]) => ({ x, z, cy, r, cool: 0 }));
  const dummy = new THREE.Object3D();
  dummy.scale.setScalar(0.0001); dummy.updateMatrix(); for (let i = 0; i < 48; i++) petalMesh.setMatrixAt(i, dummy.matrix);
  function shed(tr, n) {
    for (let k = 0; k < n; k++) {
      const pt = petals.find((q) => q.t < 0); if (!pt) return;
      // (the trees on the green are no taller than you, so the petals start from the crown's upper half, just outside
      // it, and drift down beside it where they can be seen, not inside the leaves)
      const a = Math.random() * Math.PI * 2, rr = tr.r * (1.05 + Math.random() * 0.3);
      pt.t = Math.random() * 0.8; pt.from.set(tr.x + Math.cos(a) * rr, tr.cy + tr.r * (0.1 + Math.random() * 0.4), tr.z + Math.sin(a) * rr);
      pt.gy = groundAt(pt.from.x, pt.from.z) + 0.012; pt.spin = Math.random() * 6; pt.sway = Math.random() * 6;
    }
  }
  function stepPetals(dt, w) {
    trees.forEach((tr) => { tr.cool -= dt; if (tr.cool <= 0 && Math.hypot(w.x - tr.x, w.z - tr.z) < tr.r + 0.9) { shed(tr, tr.cool < -4 ? 12 : 4); tr.cool = 2.5; } });
    const sp = reduced ? 0.5 : 1;
    petals.forEach((pt, i) => {
      if (pt.t < 0) { dummy.scale.setScalar(0.0001); dummy.updateMatrix(); petalMesh.setMatrixAt(i, dummy.matrix); return; }
      pt.t += dt * sp; const fallT = (pt.from.y - pt.gy) / 0.22, T = pt.t;
      if (T < fallT) {   // drifting down, swaying and turning
        dummy.position.set(pt.from.x + Math.sin(T * 1.7 + pt.sway) * 0.18, pt.from.y - T * 0.22, pt.from.z + Math.cos(T * 1.3 + pt.sway) * 0.14);
        dummy.rotation.set(Math.sin(T * 2.5 + pt.spin) * 1.2, T * 1.5 + pt.spin, Math.cos(T * 2 + pt.spin) * 0.8); dummy.scale.setScalar(1);
      } else {   // lying on the grass a moment, then gone
        dummy.position.y = pt.gy; dummy.rotation.set(-Math.PI / 2, 0, pt.spin);
        const k = (T - fallT) / 3; dummy.scale.setScalar(Math.max(0.0001, 1 - smooth(Math.min(1, Math.max(0, k - 0.4) / 0.6))));
        if (k >= 1) pt.t = -1;
      }
      dummy.updateMatrix(); petalMesh.setMatrixAt(i, dummy.matrix);
    });
    petalMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- the still people: small movements of their own, and a look your way as you pass ----------
  function stepStill(t, dt, w) {
    const sp = reduced ? 0.5 : 1;
    still.forEach((s, i) => {
      if (s.st && !s.st.on) return;
      const g = s.p.g, d = Math.hypot(w.x - g.position.x, w.z - g.position.z);
      const talk = heldNow(s.id), goal = talk ? 1 : d < 2.6 ? s.look * smooth((2.6 - d) / 1.2) : 0;
      s.env += (goal - s.env) * Math.min(1, dt * (goal > s.env ? 2.2 : 1.2));
      // (#460) they turn your way only so far (a little over half a right angle), so with you behind them they never
      // swing from one side to the other as you move; the seated net mender barely looks up from his work
      let off = Math.atan2(w.x - g.position.x, w.z - g.position.z) - s.rest; off = Math.atan2(Math.sin(off), Math.cos(off));
      // (#461) talked to, they turn to face you (the net mender turns round on his stool); those on a bench or at the
      // picnic table turn only a little, staying in their seats
      const reach = talk ? (s.id === 'couple' || (s.id === 'picnic' && !s.hop) ? 0.4 : 2.8) : s.mend ? 0.35 : 1.0, want = Math.max(-reach, Math.min(reach, off)) * s.env;
      s.turn = (s.turn || 0) + (want - (s.turn || 0)) * Math.min(1, dt * 1.6);   // eased, so passing behind them never snaps
      const face = s.rest + s.turn;
      // (the child turns but their bucket stays put on the sand, as on the Shore, #233)
      if (s.id === 'child') s.p.body.rotation.y = face - s.rest; else g.rotation.y = face;
      if (s.mend) {   // bent over the net, pulling a knot tight every few seconds
        const k = (t * sp) % 3.4; s.p.body.rotation.x = 0.05 + (k < 1.2 ? (1 - Math.cos(k / 1.2 * Math.PI * 2)) * 0.02 : 0);   // a slow, small tug (#460)
      } else if (s.paint) {   // a dab at the canvas now and then, then a step back to look
        const k = (t * sp) % 4.2; s.p.body.rotation.x = k < 0.6 ? Math.sin(k / 0.6 * Math.PI) * 0.07 : k > 2.6 && k < 3.6 ? -Math.sin((k - 2.6) * Math.PI) * 0.04 : 0;
      } else if (s.hop) {   // the picnic's child: a happy hop now and then
        const k = (t * sp + i) % 5.5; g.position.y = s.y0 + (k < 0.6 && !reduced ? Math.abs(Math.sin(k / 0.6 * Math.PI * 2)) * 0.05 : 0);
      } else if (s.talk !== undefined) {   // they take turns: one talks (a nod or two), the other listens; now and then a laugh
        const turn = Math.floor(t * sp / 4) % 2 === s.talk, laugh = Math.sin(t * sp * 0.31 + i) > 0.985;
        s.p.body.rotation.x = turn ? Math.max(0, Math.sin(t * sp * 2.4)) * 0.05 : 0;
        g.position.y = s.y0 + (laugh && !reduced ? Math.abs(Math.sin(t * 14)) * 0.025 : 0);
      } else if (s.id === 'couple') {   // the couple: now and then one leans to the other
        s.p.body.rotation.z = Math.max(0, Math.sin(t * sp * 0.25 + s.nod)) ** 6 * (s.p === gran ? -0.06 : 0.06);
      } else if (s.nod !== undefined) {   // the pedlar: a nod now and then to whoever passes
        s.p.body.rotation.x = Math.max(0, Math.sin(t * sp * 0.5 + s.nod)) ** 8 * 0.08;
      }
    });
  }

  function update(t, dt) {
    const w = me(); if (holdT > 0) holdT -= dt;
    rhythm(dt, w);
    walkers.forEach((wk) => stepWalker(wk, t, dt));
    stepDog(t, dt);
    gulls.forEach((gl) => stepGull(gl, t, dt, w));
    fishSpots.forEach((f) => stepFish(f, t, dt, w));
    stepPetals(dt, w);
    stepStill(t, dt, w);
    stepLamps(dt);
    stepOwl(t, dt, w);
  }
  // back to the lesson: the gulls home, the lamps as the light has them
  function stop() { gulls.forEach((g) => home(g)); greenLamps.forEach((g) => { g.halo.material.opacity = 0; g.halo.visible = false; }); lampBase(); }
  // follow the walking world's fade as the lesson begins
  function fade(transparent, opacity) {
    mats.forEach((m) => { if (m.transparent !== transparent && !m.isSpriteMaterial && !m.map) { m.transparent = transparent; m.needsUpdate = true; } if (m.userData.op0 === undefined) m.userData.op0 = m.opacity; m.opacity = m.userData.op0 * opacity; });
  }

  // ---------- checking every route against everything solid, on paper (#454) ----------
  // For each route, the closest it comes to anything that stands on the ground (minus that thing's size), sampled every
  // 5 cm. A person's body is about 0.2 across from the middle, so anything above 0.2 is clear.
  function clearOf(x, z, s) {
    if (s.kind === 'c') return Math.hypot(x - s.x, z - s.z) - s.r;
    if (s.kind === 'b') { const c = Math.cos(s.ry || 0), sn = Math.sin(s.ry || 0), dx = x - s.x, dz = z - s.z, lx = Math.abs(dx * c - dz * sn) - s.hx, lz = Math.abs(dx * sn + dz * c) - s.hz; return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0); }
    const vx = s.bx - s.ax, vz = s.bz - s.az, L2 = vx * vx + vz * vz, k = Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / (L2 || 1)));
    return Math.hypot(x - s.ax - vx * k, z - s.az - vz * k) - s.r;
  }
  function check() {
    const feet = shapes.filter((s) => !s.cam && !s.off), out = {};
    const routes = { shopIn: SHOP_IN, shopOut: SHOP_OUT, sweep: SWEEP, postIn: POST_IN, postOut: POST_OUT, lamp: LAMP_IN, ...Object.fromEntries(edgeSpots.map((s, i) => [`fish${i}`, [V(s[0], s[1]), V(s[0] + 0.01, s[1])]])) };
    Object.entries(routes).forEach(([id, pts]) => {
      let worst = { d: 1e9 };
      const leg = legOf(pts);
      for (let s = 0; s <= leg.L; s += 0.05) { const p = pointAt(leg, s); feet.forEach((sh, j) => { const d = clearOf(p.x, p.y, sh); if (d < worst.d) worst = { d: +d.toFixed(3), at: [+p.x.toFixed(2), +p.y.toFixed(2)], what: [sh.kind, +(sh.x ?? sh.ax).toFixed(2), +(sh.z ?? sh.az).toFixed(2)], j }; }); }
      out[id] = worst;
    });
    // the two shoppers' lanes are 0.55 apart, so they pass each other with room to spare
    let lane = 9; for (let s = 0, a = legOf(SHOP_IN); s <= a.L; s += 0.1) { const p = pointAt(a, s); if (p.x < -8.2) for (let u = 0, b = legOf(SHOP_OUT); u <= b.L; u += 0.1) { const q = pointAt(b, u); if (q.x < -7) lane = Math.min(lane, p.distanceTo(q)); } }
    out.lanes = +lane.toFixed(2);
    // (#455) everyone and everything that stands still: how close each comes to anything solid that isn't its own
    out.still = {};
    statics.forEach((st) => {
      let worst = { d: 1e9 };
      st.shapes.filter((sh) => !sh.cam).forEach((mine) => feet.forEach((sh) => { if (st.shapes.includes(sh)) return; const d = Math.min(...[[mine.x, mine.z]].map(([x, z]) => clearOf(x, z, sh) - (mine.kind === 'c' ? mine.r : Math.max(mine.hx, mine.hz)))); if (d < worst.d) worst = { d: +d.toFixed(3), what: [sh.kind, +(sh.x ?? sh.ax).toFixed(2), +(sh.z ?? sh.az).toFixed(2)] }; }));
      out.still[st.id] = worst;
    });
    // and every walker's route against the things that stand still (the routes above already include them)
    return out;
  }

  // (#461) everyone new who can be talked to: what to tap (a whole group can share one id), and whether they're out now
  const talkers = [
    ...walkers.map((w) => ({ id: w.id, gs: [w.p.g] })),
    { id: 'chat', gs: [chatA.g, chatB.g] }, { id: 'couple', gs: [gran.g, grandad.g] }, { id: 'mender', gs: [mender.g] },
    { id: 'painter', gs: [painter.g] }, { id: 'picnic', gs: [picB.g, picA.g, picKid.g] }, { id: 'pedlar', gs: [pedlar.g] },
    { id: 'child', gs: [kidNb.g], child: true }
  ];
  function present(id) {
    if (W[id]) return W[id].p.g.visible && W[id].leg !== 'away' && W[id].leg !== 'off';
    const st = statics.find((x) => x.id === id); return !!st && st.on;
  }
  return {
    update, start, stop, fade, check, talkers, present,
    // walking up to someone holds them where they are for a while; talking to them holds them until goodbye
    hold(id) { holdId = id; holdT = 10; },
    talk(id) { talkId = id || null; if (!id) holdT = 0; },
    // the walker goes round whoever is walking
    movers: () => [...walkers.filter((w) => w.p.g.visible && w.leg !== 'away' && w.leg !== 'off').map((w) => ({ x: w.p.g.position.x, z: w.p.g.position.z, r: 0.26 })), ...(dog.g.visible ? [{ x: dog.g.position.x, z: dog.g.position.z, r: 0.18 }] : [])],
    // for checking: how far a spot is from anything solid (leaving out what stands there today)
    clearAt: (x, z) => shapes.filter((sh) => !sh.cam && !sh.off).reduce((m, sh) => { const d = clearOf(x, z, sh); return d < m.d ? { d: +d.toFixed(3), what: [sh.kind, +(sh.x ?? sh.ax).toFixed(2), +(sh.z ?? sh.az).toFixed(2), sh.r ?? sh.hx] } : m; }, { d: 1e9 }),
    gulls, walkers, fishSpots, petals, trees, statics, greenLamps, dog, owl, W,
    get today() { return [...today]; }, about, get key() { return key; }
  };
}
