// ------------------------------------------------------------------ OnTime room

// OnTime: the home office set up for the conversation. The test person sits at
// a small table (the viewer at the origin, facing -Z, eyes at seated height),
// Tom sits opposite at about 1.2 m, inside the free zone in the middle of the
// view (README, "Anordnung im Sichtfeld").
//
// This part is appended to IWER's room kit by tools/emulator-room.mjs; the
// builders (createRoom, table, woodChair, mats, ...) come from the kit.
//
// Layout:
//   back wall  (-Z)  bookshelf behind Tom, a floor plant
//   left wall  (-X)  window with a roller blind (side light on Tom), desk
//   right wall (+X)  sofa under a pinboard (behind the cards)
//   front wall (+Z)  door, framed print
const room = createRoom({
  name: 'ontime_table',
  width: 3.6,
  depth: 4.2,
  z0: -2.7,
  windows: [
    { wall: 'left', at: -1.0, width: 1.4, sill: 0.85, head: 2.25, blind: 0.2 },
  ],
  doors: [{ wall: 'front', at: -0.6 }],
  sun: { azimuth: 25 },
});

// Small table between the two, a chair on each side.
const TABLE_Z = -0.62;
const TABLE_TOP = 0.74;
const talkTable = table(room.place(0, TABLE_Z), {
  width: 0.9,
  depth: 0.75,
  top: mats.oak(),
  legs: 'four',
});
woodChair(room.place(0, 0.14, Math.PI)); // the test person's chair, behind the viewer
const TOM_CHAIR_Z = -1.32;
woodChair(room.place(0, TOM_CHAIR_Z)); // Tom's chair, facing the viewer

// Two cups on the table.
for (const [x, z] of [
  [-0.24, 0.24],
  [0.25, -0.2],
] as [number, number][]) {
  cylinder(0.04, 0.034, 0.09, mats.ceramic(), [x, TABLE_TOP + 0.045, z], talkTable, 24);
}
smallPlant(group(0.34, TABLE_TOP, 0.04, 0, talkTable), { size: 0.16, seed: 4 });

// Bookshelf behind Tom, a floor plant in the corner.
bookshelf(room.against('back', -0.35, 0.34), {
  width: 1.8,
  height: 2.0,
  levels: 5,
  wood: mats.oak(),
});
plant(room.place(1.35, -2.25), { height: 1.4, seed: 2 });

// Desk under the window on the left wall.
const workDesk = desk(room.against('left', 0.45, 0.65), {
  width: 1.3,
  depth: 0.65,
  drawers: 'right',
});
{
  const top = 0.74;
  monitor(group(0, top, -0.12, 0, workDesk), { width: 0.6, height: 0.35 });
  deskLamp(group(0.45, top, -0.15, -0.4, workDesk));
}

// Sofa and pinboard on the right wall.
sofa(room.against('right', 0.35, 0.94), {
  width: 1.6,
  color: '#7d8a6a',
  pillows: ['#a65f40', '#c79e68'],
});
board(room.onWall('right', 0.35, 1.55), {
  width: 1.1,
  height: 0.75,
  kind: 'cork',
});

picture(room.onWall('front', 0.75, 1.5), {
  width: 0.6,
  height: 0.8,
  art: 'botanical',
  frame: mats.walnut(),
});
rug(room.place(0, -0.6), {
  width: 1.8,
  depth: 2.4,
  style: 'border',
  field: '#d8c9ae',
  accent: '#b5a283',
});

room.finish();

// ------------------------------------------------------------------------ Tom

// A stylized seated person, built from simple shapes. Added after finish() so
// it is not merged into the static room, because it moves a little (breathing,
// head) like someone listening. Local frame of the chair: seat centre on the
// floor at the origin, facing +Z.
function seatedPerson(
  g: THREE.Object3D,
  {
    skin = '#d6a585',
    hair = '#3b2a20',
    top = '#3e6a6e',
    trousers = '#2f3440',
    shoes = '#e9e5dd',
  } = {},
) {
  g.userData.xrGlobalMesh = false;
  const skinMat = standard({ color: skin, roughness: 0.6 });
  const hairMat = standard({ color: hair, roughness: 0.85 });
  const topMat = fabricMaterial(top, 61);
  const trouserMat = fabricMaterial(trousers, 62);
  const shoeMat = standard({ color: shoes, roughness: 0.7 });
  const eyeMat = standard({ color: '#1d1a18', roughness: 0.3 });
  const up = new THREE.Vector3(0, 1, 0);

  // A capsule from a to b (rounded ends overlap at the joints).
  const limb = (a: Vec3, b: Vec3, radius: number, material: THREE.Material, parent: THREE.Object3D) => {
    const from = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(from);
    const length = dir.length();
    const object = mesh(
      own(new THREE.CapsuleGeometry(radius, length, 6, 14)),
      material,
      [0, 0, 0],
      parent,
    );
    object.position.copy(from).addScaledVector(dir, 0.5);
    object.quaternion.setFromUnitVectors(up, dir.normalize());
    return object;
  };
  const ball = (radius: number, material: THREE.Material, p: Vec3, parent: THREE.Object3D, scale: Vec3 = [1, 1, 1]) => {
    const object = mesh(own(new THREE.SphereGeometry(radius, 24, 16)), material, p, parent);
    object.scale.set(...scale);
    return object;
  };

  // Legs: thighs forward along the seat, shins down, shoes.
  for (const s of [-1, 1]) {
    limb([0.1 * s, 0.53, 0.0], [0.11 * s, 0.55, 0.42], 0.075, trouserMat, g);
    limb([0.11 * s, 0.53, 0.44], [0.11 * s, 0.11, 0.48], 0.055, trouserMat, g);
    mesh(roundedBox(0.1, 0.08, 0.25, 0.035), shoeMat, [0.11 * s, 0.045, 0.53], g);
  }

  // Upper body: breathes around the hips.
  const body = group(0, 0.5, -0.03, 0, g);
  body.rotation.x = 0.07; // leaning slightly towards the table
  const torso = mesh(own(new THREE.CapsuleGeometry(0.15, 0.3, 8, 20)), topMat, [0, 0.29, 0], body);
  torso.scale.set(1.22, 1, 0.8);
  limb([0, 0.47, 0.01], [0, 0.6, 0.02], 0.048, skinMat, body); // neck

  // Arms resting on the table, hands loosely together.
  for (const s of [-1, 1]) {
    ball(0.062, topMat, [0.2 * s, 0.46, 0.0], body);
    limb([0.21 * s, 0.46, 0.01], [0.25 * s, 0.33, 0.37], 0.052, topMat, body);
    limb([0.25 * s, 0.33, 0.37], [0.1 * s, 0.335, 0.6], 0.045, topMat, body);
    ball(0.042, skinMat, [0.075 * s, 0.33, 0.66], body, [0.75, 0.55, 1.1]);
  }

  // Head with a pivot at the neck, so it can nod and turn.
  const head = group(0, 0.6, 0.03, 0, body);
  ball(0.11, skinMat, [0, 0.12, 0.01], head, [0.9, 1.12, 1]);
  const hairCap = mesh(
    own(new THREE.SphereGeometry(0.116, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    hairMat,
    [0, 0.135, -0.005],
    head,
  );
  hairCap.scale.set(0.93, 1.1, 1.04);
  hairCap.rotation.x = -0.35; // hairline higher at the front
  for (const s of [-1, 1]) {
    ball(0.024, skinMat, [0.098 * s, 0.115, 0.0], head, [0.5, 1, 0.8]); // ear
  }
  ball(0.019, skinMat, [0, 0.105, 0.115], head, [0.8, 1, 1.1]); // nose
  const eyes = [-1, 1].map((s) => ball(0.013, eyeMat, [0.037 * s, 0.135, 0.104], head));
  for (const s of [-1, 1]) {
    box([0.035, 0.008, 0.01], hairMat, [0.038 * s, 0.163, 0.103], head); // brow
  }

  // Idle motion: breathing, a slow look around, a blink every few seconds.
  let time = 0;
  let nextBlink = 2.5;
  onFrame((delta) => {
    time += delta;
    torso.scale.y = 1 + 0.012 * Math.sin(time * 1.7);
    head.rotation.y = 0.07 * Math.sin(time * 0.43) + 0.03 * Math.sin(time * 1.1);
    head.rotation.x = 0.03 * Math.sin(time * 0.7);
    const blinking = time > nextBlink && time < nextBlink + 0.12;
    for (const eye of eyes) eye.scale.y = blinking ? 0.15 : 1;
    if (time > nextBlink + 0.12) nextBlink = time + 2.5 + 3 * hash(Math.floor(time), 7, 3);
  });
  return g;
}

seatedPerson(room.place(0, TOM_CHAIR_Z));
