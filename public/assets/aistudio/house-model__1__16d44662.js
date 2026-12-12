/*
 * house-model.js
 * Procedural 3D model of the house and its smart-home devices.
 * Units are feet. +z faces the street, +y is up, the origin is the middle of the main house at ground level.
 * Works with three.js r128 or newer: createHouse(THREE) returns { group, devices, update, ... }.
 */
function createHouse(THREE, options) {
  options = options || {};
  const group = new THREE.Group();
  group.name = 'house';
  const roofs = new THREE.Group(); roofs.name = 'roofs';
  const interior = new THREE.Group(); interior.name = 'interior'; interior.visible = false;
  const treeGroup = new THREE.Group(); treeGroup.name = 'tree';
  const fenceGroup = new THREE.Group(); fenceGroup.name = 'fences';
  const sceneryGroup = new THREE.Group(); sceneryGroup.name = 'surroundings';
  const ceilings = new THREE.Group(); ceilings.name = 'ceilings';
  const basement = new THREE.Group(); basement.name = 'basement'; basement.visible = false;
  group.add(roofs, interior, treeGroup, fenceGroup, sceneryGroup, ceilings, basement);
  const occluders = [];

  // ---------- materials ----------
  const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.85, metalness: 0 }, o || {}));
  const m = {
    siding: std(0x8f918b, { roughness: 0.92 }),
    trim: std(0xf2f0ea, { roughness: 0.7 }),
    roof: std(0x484c52, { roughness: 0.96, side: THREE.DoubleSide }),
    door: std(0x4fb3ad, { roughness: 0.45 }),
    doorDark: std(0x3c958f, { roughness: 0.5 }),
    rail: std(0x14161a, { roughness: 0.5, metalness: 0.4 }),
    deck: std(0x3a3e43, { roughness: 0.9 }),
    stone: std(0xb7a794, { roughness: 1 }),
    concrete: std(0xc8c5bc, { roughness: 1 }),
    lawn: std(0x5fa447, { roughness: 1 }),
    lawnOuter: std(0x76a85f, { roughness: 1 }),
    asphalt: std(0x3a3d42, { roughness: 1 }),
    bark: std(0x938b80, { roughness: 1 }),
    wood: std(0x9a6b3f, { roughness: 0.95 }),
    white: std(0xf6f6f2, { roughness: 0.8 }),
    metal: std(0x8d9297, { roughness: 0.5, metalness: 0.5 }),
    black: std(0x17191c, { roughness: 0.6 }),
    bin: std(0x1f7a4d, { roughness: 0.7 }),
    binLid: std(0x16573a, { roughness: 0.7 }),
    mulch: std(0x4a3a2c, { roughness: 1 }),
    floor: std(0xd9cdb8, { roughness: 0.9 }),
    slab0: std(0x9d9a93, { roughness: 1 }),
    wall: std(0xece6d8, { roughness: 0.95 }),
    leaf: [std(0x4f9a3a, { flatShading: true }), std(0x5aa843, { flatShading: true }), std(0x438a33, { flatShading: true }), std(0x68b24c, { flatShading: true })],
    grass: std(0x9aa870, { roughness: 1 })
  };
  const glass = () => new THREE.MeshStandardMaterial({ color: 0x5f7a86, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.62, emissive: 0x000000, emissiveIntensity: 1 });
  const glowMat = (hex) => new THREE.MeshStandardMaterial({ color: 0x2a2418, emissive: hex, emissiveIntensity: 0, roughness: 0.4 });

  // ---------- helpers ----------
  function boxB(w, h, d, mat, x, y0, z, parent, cast) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y0 + h / 2, z);
    mesh.castShadow = cast !== false;
    mesh.receiveShadow = true;
    (parent || group).add(mesh);
    return mesh;
  }
  function cyl(rt, rb, h, mat, x, y0, z, parent, seg) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), mat);
    mesh.position.set(x, y0 + h / 2, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    (parent || group).add(mesh);
    return mesh;
  }
  function plane(w, d, mat, x, y, z, parent) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    (parent || group).add(mesh);
    return mesh;
  }
  function hipRoof(w, d, h, ridge, mat) {
    const W = w / 2, D = d / 2, R = ridge / 2;
    const v = [
      -W, 0, D, W, 0, D, R, h, 0, -W, 0, D, R, h, 0, -R, h, 0,
      W, 0, -D, -W, 0, -D, -R, h, 0, W, 0, -D, -R, h, 0, R, h, 0,
      -W, 0, -D, -W, 0, D, -R, h, 0,
      W, 0, D, W, 0, -D, R, h, 0
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }
  function windowUnit(parent, x, y, z, rotY, w, h, mull, glassMat) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY; parent.add(g);
    const t = 0.28;
    boxB(w + 2 * t, t, 0.3, m.trim, 0, h / 2, 0.15, g, false);
    boxB(w + 2 * t, t, 0.3, m.trim, 0, -h / 2 - t, 0.15, g, false);
    boxB(t, h, 0.3, m.trim, -(w / 2 + t / 2), -h / 2, 0.15, g, false);
    boxB(t, h, 0.3, m.trim, (w / 2 + t / 2), -h / 2, 0.15, g, false);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), glassMat);
    pane.position.set(0, 0, 0.08); g.add(pane);
    if (mull) boxB(0.16, h, 0.2, m.trim, 0, -h / 2, 0.16, g, false);
    boxB(w + 0.9, 0.22, 0.55, m.trim, 0, -h / 2 - t - 0.22, 0.25, g, false);
    return g;
  }

  // ---------- ground and street ----------
  plane(300, 300, m.lawnOuter, 0, -0.06, 0);
  plane(50, 90, m.lawn, 0, 0, -0.5);
  plane(300, 24, m.asphalt, 0, 0.01, 57);
  boxB(300, 0.5, 0.6, m.concrete, 0, 0, 44.3, sceneryGroup, false);
  for (let i = -6; i <= 6; i++) boxB(5, 0.02, 0.4, m.white, i * 22, 0.02, 57, sceneryGroup, false);
  plane(300, 24, m.asphalt, 0, 0.01, -57.5);
  boxB(100, 0.12, 5, m.concrete, 0, 0, 38.5, group, false);
  boxB(4, 0.12, 17, m.concrete, 1.3, 0, 28.5, group, false);
  boxB(21, 0.12, 6, m.concrete, -2, 0, -43, group, false);

  function hollow(w, h, d, t, mat, x, z) {
    return [
      boxB(w, h, t, mat, x, 0, z + d / 2 - t / 2),
      boxB(w, h, t, mat, x, 0, z - d / 2 + t / 2),
      boxB(t, h, d - 2 * t, mat, x - w / 2 + t / 2, 0, z),
      boxB(t, h, d - 2 * t, mat, x + w / 2 - t / 2, 0, z)
    ];
  }

  // ---------- main house ----------
  const HW = 31, HD = 30, WH = 9, OH = 1.2;
  const mainWalls = hollow(HW, WH, HD, 0.6, m.siding, 0, 0);
  mainWalls.forEach(function (w) { occluders.push(w); });
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) {
    boxB(0.45, WH, 0.45, m.trim, c[0] * (HW / 2), 0, c[1] * (HD / 2), group, false);
  });
  boxB(HW + 2 * OH, 0.15, HD + 2 * OH, m.trim, 0, WH - 0.05, 0, ceilings, false);
  boxB(HW + 2 * OH, 0.7, 0.15, m.trim, 0, WH - 0.35, HD / 2 + OH, group, false);
  boxB(HW + 2 * OH, 0.7, 0.15, m.trim, 0, WH - 0.35, -HD / 2 - OH, group, false);
  boxB(0.15, 0.7, HD + 2 * OH, m.trim, -HW / 2 - OH, WH - 0.35, 0, group, false);
  boxB(0.15, 0.7, HD + 2 * OH, m.trim, HW / 2 + OH, WH - 0.35, 0, group, false);
  const roofMain = hipRoof(HW + 2 * OH, HD + 2 * OH, 6.2, 12, m.roof);
  roofMain.position.set(0, WH + 0.3, 0);
  roofs.add(roofMain); occluders.push(roofMain);
  const vent = cyl(0.28, 0.28, 3, m.black, -4, WH + 0.3 + 4.6, -3, roofs, 10);
  vent.castShadow = true;

  // right wing (lower roof, set back from the front)
  const wingWalls = hollow(6.5, 8.2, 22, 0.5, m.siding, 18.75, 0);
  wingWalls.forEach(function (w) { occluders.push(w); });
  boxB(8.9, 0.15, 24.4, m.trim, 18.95, 8.15, 0, ceilings, false);
  const roofWing = hipRoof(24.4, 8.9, 2.6, 15.5, m.roof);
  roofWing.rotation.y = Math.PI / 2;
  roofWing.position.set(18.95, 8.5, 0);
  roofs.add(roofWing); occluders.push(roofWing);

  // ---------- windows ----------
  const glassBedroom = [glass(), glass(), glass(), glass()];
  const glassLiving = [glass(), glass()];
  windowUnit(group, -8.6, 5.95, HD / 2, 0, 5.1, 3.9, true, glassBedroom[0]);
  windowUnit(group, 7.9, 5.65, HD / 2, 0, 5.8, 4.1, true, glassLiving[0]);
  windowUnit(group, 18.75, 5.6, 11, 0, 2.2, 3.4, false, glassBedroom[1]);
  windowUnit(group, 9, 5.5, -HD / 2, Math.PI, 4, 3, true, glassLiving[1]);
  windowUnit(group, -9, 5.5, -HD / 2, Math.PI, 4, 3, true, glassBedroom[2]);
  windowUnit(group, -HW / 2, 5.5, -4, -Math.PI / 2, 4, 3, true, glassBedroom[3]);

  // ---------- front door, stoop, awning ----------
  const DX = 1.3;
  boxB(3.6, 1.5, 2.2, m.deck, DX, 0, 16.1);
  boxB(3.6, 1.0, 1.4, m.deck, DX, 0, 17.9);
  boxB(3.6, 0.5, 1.4, m.deck, DX, 0, 19.3);
  boxB(3.3, 6.9, 0.2, m.trim, DX, 1.5, 15.1, group, false);
  const doorSlab = boxB(2.7, 6.5, 0.22, m.door, DX, 1.5, 15.22, group, false);
  [-0.85, 0, 0.85].forEach(function (dx) { boxB(0.1, 4.2, 0.06, m.doorDark, DX + dx, 1.9, 15.35, group, false); });
  boxB(1.4, 1.0, 0.07, std(0x6b4a3c, { roughness: 0.6 }), DX, 6.9, 15.36, group, false);
  boxB(0.12, 0.7, 0.14, m.black, DX + 1.0, 3.9, 15.4, group, false);
  const lockLed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x37d67a, emissiveIntensity: 1 }));
  lockLed.position.set(DX + 1.0, 4.5, 15.42); group.add(lockLed);
  const awning = boxB(5.4, 0.18, 2.0, std(0x56b7b1, { roughness: 0.5 }), 2.1, 8.2, 16.0, group, false);
  awning.rotation.x = 0.1;
  boxB(5.4, 0.55, 0.12, std(0x56b7b1, { roughness: 0.5 }), 2.1, 7.7, 17.0, group, false);
  const mailbox = boxB(0.9, 0.6, 0.45, std(0x56b7b1, { roughness: 0.5 }), 3.2, 5.2, 15.35, group, false);
  // wall art tiles
  [0xf2c14e, 0x3fa7a0, 0xe86a4a, 0x6f63d1, 0xf2c14e, 0x3fa7a0].forEach(function (c, i) {
    boxB(0.7, 0.46, 0.08, std(c, { roughness: 0.4 }), -3.4, 4.6 + i * 0.5, 15.06, group, false);
  });

  // ---------- porch light and doorbell camera ----------
  const sconceGlow = glowMat(0xffc27a);
  const sconce = new THREE.Group(); sconce.position.set(-1.4, 6.3, 15.3); group.add(sconce);
  boxB(0.5, 0.15, 0.5, m.black, 0, -0.55, 0.05, sconce, false);
  boxB(0.5, 0.15, 0.5, m.black, 0, 0.45, 0.05, sconce, false);
  const sconceBody = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.4), sconceGlow);
  sconceBody.position.set(0, 0, 0.05); sconce.add(sconceBody);
  const porchLight = new THREE.PointLight(0xffc27a, 0, 24, 2);
  porchLight.position.set(-1.4, 6.0, 17.2); group.add(porchLight);

  const camGroup = new THREE.Group(); camGroup.position.set(-1.35, 4.5, 15.3); group.add(camGroup);
  boxB(0.45, 0.95, 0.3, m.black, 0, -0.475, 0.1, camGroup, false);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x0a2230, roughness: 0.2, metalness: 0.5 }));
  camLens.rotation.x = Math.PI / 2; camLens.position.set(0, -0.2, 0.27); camGroup.add(camLens);
  const camLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff3b30, emissiveIntensity: 0 }));
  camLed.position.set(0, -0.75, 0.27); camGroup.add(camLed);
  const camCone = new THREE.Mesh(new THREE.ConeGeometry(5.5, 16, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x4fd1c5, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  camCone.rotation.x = -Math.PI / 2; camCone.position.set(-1.35, 4.3, 15.5 + 8.2);
  group.add(camCone);

  // ---------- front deck and rail ----------
  boxB(12.3, 1.5, 6, m.deck, 9.35, 0, 18);
  const railTop = 4.5;
  boxB(12.3, 0.12, 0.14, m.rail, 9.35, railTop, 21, group, false);
  boxB(12.3, 0.1, 0.1, m.rail, 9.35, 1.7, 21, group, false);
  boxB(0.14, 0.12, 6, m.rail, 15.4, railTop, 18, group, false);
  boxB(0.1, 0.1, 6, m.rail, 15.4, 1.7, 18, group, false);
  for (let i = 0; i <= 24; i++) boxB(0.07, railTop - 1.7, 0.07, m.rail, 3.3 + i * 0.5, 1.7, 21, group, false);
  for (let i = 1; i <= 11; i++) boxB(0.07, railTop - 1.7, 0.07, m.rail, 15.4, 1.7, 15 + i * 0.5, group, false);
  [3.3, 9.3, 15.4].forEach(function (x) { boxB(0.25, 3.1, 0.25, m.rail, x, 1.5, 21, group, false); });
  boxB(0.25, 3.1, 0.25, m.rail, 15.4, 1.5, 15.2, group, false);

  // ---------- planter, grasses, bins ----------
  boxB(16.7, 1.1, 2.8, m.stone, -8.6, 0, 16.6);
  boxB(15.9, 0.06, 2.0, m.mulch, -8.6, 1.0, 16.6, group, false);
  [-12.5, -8.5, -4.7].forEach(function (x) {
    for (let k = 0; k < 4; k++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.9, 5), m.grass);
      cone.position.set(x + (k - 1.5) * 0.28, 2.0, 16.6 + (k % 2) * 0.2); cone.rotation.z = (k - 1.5) * 0.12; cone.castShadow = true; group.add(cone);
    }
  });
  boxB(2.2, 3.1, 2.6, m.bin, -19.5, 0, 10);
  boxB(2.4, 0.25, 2.8, m.binLid, -19.5, 3.1, 10, group, false);
  boxB(2.2, 3.1, 2.6, m.metal, -19.5, 0, 6.5);

  // ---------- garage, pergola, patio ----------
  const garageWalls = hollow(20, 9, 20, 0.6, m.siding, -2, -30);
  garageWalls.forEach(function (w) { occluders.push(w); });
  const wallOccluders = mainWalls.concat(wingWalls, garageWalls);
  boxB(22.4, 0.15, 22.4, m.trim, -2, 8.95, -30, ceilings, false);
  boxB(22.4, 0.7, 0.15, m.trim, -2, 8.65, -30 + 11.2, group, false);
  boxB(22.4, 0.7, 0.15, m.trim, -2, 8.65, -30 - 11.2, group, false);
  boxB(0.15, 0.7, 22.4, m.trim, -2 - 11.2, 8.65, -30, group, false);
  boxB(0.15, 0.7, 22.4, m.trim, -2 + 11.2, 8.65, -30, group, false);
  const roofGarage = hipRoof(22.4, 22.4, 5.5, 4, m.roof);
  roofGarage.position.set(-2, 9.3, -30);
  roofs.add(roofGarage); occluders.push(roofGarage);
  const GZ = -40;
  boxB(16.8, 7.6, 0.1, m.black, -2, 0, GZ - 0.05, group, false);
  boxB(0.4, 7.6, 0.25, m.trim, -2 - 8.6, 0, GZ - 0.1, group, false);
  boxB(0.4, 7.6, 0.25, m.trim, -2 + 8.6, 0, GZ - 0.1, group, false);
  boxB(17.6, 0.4, 0.25, m.trim, -2, 7.6, GZ - 0.1, group, false);
  const garagePivot = new THREE.Group();
  garagePivot.position.set(-2, 7.4, GZ - 0.18);
  group.add(garagePivot);
  for (let i = 0; i < 4; i++) {
    const panel = boxB(16.2, 1.78, 0.22, std(0xe9e7e0, { roughness: 0.6 }), 0, -(i + 1) * 1.85 + 0.07, 0, garagePivot, false);
    boxB(14.6, 0.5, 0.05, m.black, 0, -(i + 1) * 1.85 + 0.65, -0.12, garagePivot, false).visible = (i === 0);
  }
  // walkway light under the garage eave
  boxB(0.5, 0.5, 0.3, m.black, -2, 8.0, GZ - 0.3, group, false);

  const pergola = new THREE.Group(); group.add(pergola);
  [-6, 2].forEach(function (x) {
    boxB(0.45, 8.5, 0.45, m.white, x, 0, -19.5, pergola, true);
    boxB(0.3, 0.45, 5.4, m.white, x, 8.4, -17.6, pergola, true);
  });
  for (let i = 0; i < 10; i++) boxB(8.6, 0.25, 0.35, m.white, -2, 8.8, -15.4 - i * 0.5, pergola, true);
  boxB(8.6, 0.5, 0.3, m.white, -2, 8.3, -15.2, pergola, false);

  const patio = cyl(6.2, 6.2, 0.12, m.stone, 14, 0, -16, group, 40);
  patio.castShadow = false;

  // ---------- HVAC condenser ----------
  const hv = new THREE.Group(); hv.position.set(-20.5, 0, -4); group.add(hv);
  boxB(2.6, 3, 2.6, std(0xa6aaae, { roughness: 0.6, metalness: 0.2 }), 0, 0, 0, hv, true);
  const fanGrate = cyl(1.0, 1.0, 0.06, m.black, 0, 3.0, 0, hv, 24);
  const fan = new THREE.Group(); fan.position.set(0, 3.1, 0); hv.add(fan);
  boxB(1.9, 0.05, 0.22, m.metal, 0, 0, 0, fan, false);
  boxB(0.22, 0.05, 1.9, m.metal, 0, 0, 0, fan, false);
  const hvLed = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x37d67a, emissiveIntensity: 0 }));
  hvLed.position.set(1.32, 2.5, 0.6); hv.add(hvLed);

  // ---------- yard lights ----------
  const lampGlow = glowMat(0xffc27a);
  cyl(0.2, 0.26, 7, m.black, 7.2, 0, 27, group, 10);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.9), lampGlow);
  lantern.position.set(7.2, 7.7, 27); group.add(lantern);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.6, 4), m.black);
  lanternCap.position.set(7.2, 8.65, 27); lanternCap.rotation.y = Math.PI / 4; group.add(lanternCap);
  const bollards = [];
  [[-0.9, 24], [3.5, 24], [-0.9, 33], [3.5, 33]].forEach(function (p) {
    cyl(0.2, 0.2, 1.7, m.black, p[0], 0, p[1], group, 8);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glowMat(0xffd08a));
    bulb.position.set(p[0], 1.95, p[1]); group.add(bulb); bollards.push(bulb);
  });
  const yardLight = new THREE.PointLight(0xffc27a, 0, 34, 2);
  yardLight.position.set(7.2, 7.2, 28.5); group.add(yardLight);
  const pathLight = new THREE.PointLight(0xffd08a, 0, 18, 2);
  pathLight.position.set(1.3, 2.6, 29); group.add(pathLight);

  // ---------- interior lights ----------
  const livingLight = new THREE.PointLight(0xffc680, 0, 26, 2);
  livingLight.position.set(7.9, 6.5, 9); group.add(livingLight);
  const bedroomLight = new THREE.PointLight(0xffc680, 0, 22, 2);
  bedroomLight.position.set(-9, 6.5, 9); group.add(bedroomLight);

  // ---------- sprinklers ----------
  const sprinklers = [];
  [[-10, 28, 0], [14, 32, 2], [-18, 20, 4]].forEach(function (p) {
    cyl(0.14, 0.16, 0.5, m.metal, p[0], 0, p[1], group, 8);
    if (options.particles === false) return;
    const N = 64;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xcfeaff, size: 0.45, transparent: true, opacity: 0, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; group.add(pts);
    sprinklers.push({ x: p[0], z: p[1], phase: p[2], N: N, pos: pos, geo: geo, mat: mat });
  });

  // ---------- fences ----------
  boxB(0.25, 6, 59, m.wood, -25, 0, -15.5, fenceGroup);
  boxB(0.25, 6, 59, m.white, 25, 0, -15.5, fenceGroup);
  for (let z = -45; z <= 14; z += 8) {
    boxB(0.5, 6.4, 0.5, m.wood, -25, 0, z, fenceGroup, false);
    boxB(0.5, 6.4, 0.5, m.white, 25, 0, z, fenceGroup, false);
  }

  // ---------- front tree ----------
  cyl(0.45, 0.65, 10.5, m.bark, 11.3, 0, 24, treeGroup, 10);
  [[0, 12.5, 0, 4.4, 0], [-3.2, 11, 1, 3.4, 1], [3.4, 11.6, -1, 3.6, 2], [0.8, 15, 0.5, 3.2, 3], [-2, 14, -2, 3.0, 0], [2.4, 14.2, 2.2, 3.0, 1]].forEach(function (c) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(c[3], 1), m.leaf[c[4]]);
    s.position.set(11.3 + c[0], c[1], 24 + c[2]); s.castShadow = true; s.receiveShadow = true; treeGroup.add(s);
  });

  // ---------- surroundings: background trees ----------
  [[-34, -20, 5.5], [-36, 10, 6.5], [38, -30, 6], [40, 8, 5.5], [-30, -55, 6], [32, -52, 7], [-44, 40, 6], [46, 36, 6.5]].forEach(function (t, i) {
    cyl(0.5, 0.7, 7 + (i % 3), m.bark, t[0], 0, t[1], sceneryGroup, 8);
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(t[2], 1), m.leaf[i % 4]);
    s.position.set(t[0], 9 + (i % 3), t[1]); s.castShadow = true; sceneryGroup.add(s);
  });

  // ---------- interior (visible in X-ray mode) ----------
  boxB(HW - 0.6, 0.12, HD - 0.6, m.floor, 0, 0.02, 0, interior, false);
  const wallH = 8.4;
  function part(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const mesh = boxB(len, wallH, 0.35, m.wall, 0, 0.1, 0, interior, false);
    mesh.position.set((x1 + x2) / 2, 0.1 + wallH / 2, (z1 + z2) / 2);
    mesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  }
  part(-15, 2, -10, 2); part(-7, 2, 4, 2); part(7, 2, 15, 2);
  part(-4, 2, -4, 6); part(-4, 9, -4, 15);
  part(-3, -15, -3, -8); part(-3, -5, -3, 2);
  boxB(5, 1.5, 6.5, std(0x7a8fa3, { roughness: 0.9 }), -10, 0.1, 10, interior, false);
  boxB(6.5, 2.4, 3, std(0xa86b4a, { roughness: 0.9 }), 8, 0.1, 5, interior, false);
  boxB(2.5, 1.2, 2.5, std(0x6b5a48, { roughness: 0.9 }), 8, 0.1, 9, interior, false);
  boxB(5, 3, 0.5, m.black, 8, 2.2, 2.4, interior, false);
  boxB(12, 3, 2.5, std(0xd8d3c8, { roughness: 0.8 }), 9, 0.1, -13.5, interior, false);
  boxB(4.5, 3, 4.5, std(0xd8d3c8, { roughness: 0.8 }), 8, 0.1, -6, interior, false);
  boxB(5, 1.5, 6.5, std(0x9a8aa8, { roughness: 0.9 }), -9, 0.1, -9, interior, false);
  boxB(5.6, 0.12, 21, m.floor, 18.75, 0.02, 0, interior, false);
  boxB(19, 0.12, 19, m.slab0, -2, 0.02, -30, interior, false);
  boxB(6.2, 1.5, 14, std(0x31577a, { roughness: 0.35, metalness: 0.4 }), -5, 0.5, -30, interior, false);
  boxB(5.4, 1.3, 6.5, std(0x2a4866, { roughness: 0.3, metalness: 0.4 }), -5, 2.0, -29, interior, false);
  label('Garage', -2, 4.2, -33, interior);


  // ---------- room labels ----------
  function label(text, x, y, z, parent) {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas'); c.width = 320; c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(16,26,30,0.78)';
    const r = 18, w = 320, h = 80;
    g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.font = '600 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
    sp.scale.set(7.2, 1.8, 1); sp.position.set(x, y, z); sp.renderOrder = 10; parent.add(sp);
  }
  label('Living room', 8, 3.2, 9, interior);
  label('Bedroom', -10, 3.2, 8.5, interior);
  label('Kitchen', 7, 4.6, -9, interior);
  label('Bedroom 2', -9, 3.2, -8, interior);
  label('Entry', -1, 3.2, 10, interior);

  // ---------- basement (visible in the Basement level) ----------
  const BY = -8.5; // basement floor height
  m.foundation = std(0x9b9b96, { roughness: 1 });
  m.soil = std(0x6b5239, { roughness: 1 });
  m.slab = std(0xb9b6ae, { roughness: 1 });
  boxB(50, 0.3, 90, m.soil, 0, BY - 0.9, -0.5, basement, false);
  boxB(HW, 0.4, HD, m.slab, 0, BY - 0.4, 0, basement, false);
  boxB(HW, 8.5, 0.8, m.foundation, 0, BY, HD / 2 - 0.4, basement, false);
  boxB(HW, 8.5, 0.8, m.foundation, 0, BY, -HD / 2 + 0.4, basement, false);
  boxB(0.8, 8.5, HD - 1.6, m.foundation, -HW / 2 + 0.4, BY, 0, basement, false);
  boxB(0.8, 8.5, HD - 1.6, m.foundation, HW / 2 - 0.4, BY, 0, basement, false);
  [-9, 9].forEach(function (x) { boxB(3.2, 1.6, 0.3, std(0x2b3438, { roughness: 0.3 }), x, BY + 5.4, HD / 2 - 0.85, basement, false); });
  function bpart(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const mesh = boxB(len, 8.2, 0.35, m.wall, 0, BY, 0, basement, false);
    mesh.position.set((x1 + x2) / 2, BY + 4.1, (z1 + z2) / 2);
    mesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  }
  bpart(-2, -2, 6, -2); bpart(9, -2, 14.6, -2);
  bpart(-2, -2, -2, 5); bpart(-2, 8.5, -2, 14.6);
  bpart(-14.6, -5, -9, -5); bpart(-9, -14.6, -9, -8);
  bpart(-9, -6, 0, -6);
  // stairs up to the main floor
  for (let i = 0; i < 14; i++) boxB(3.6, (i + 1) * 0.6, 0.9, std(0xa07a52, { roughness: 0.9 }), -5.5, BY, 12.6 - i * 0.9, basement, false);
  // mechanical room
  boxB(3, 6, 3, std(0xb4b8bc, { roughness: 0.6, metalness: 0.2 }), -5.5, BY, -11.5, basement, false);
  cyl(0.4, 0.4, 3, m.metal, -5.5, BY + 6, -11.5, basement, 10);
  cyl(1.1, 1.1, 5, std(0xd6d9db, { roughness: 0.5, metalness: 0.2 }), -1.8, BY, -11.5, basement, 18);
  // laundry
  boxB(2.6, 3, 2.6, m.white, -13.4, BY, -12.8, basement, false);
  boxB(2.6, 3, 2.6, m.white, -13.4, BY, -9.6, basement, false);
  boxB(2.6, 3, 2.8, std(0xc9c3b8, { roughness: 0.8 }), -13.4, BY, -6.4, basement, false);
  // rec room
  plane(12, 9, std(0x8a6f8f, { roughness: 1 }), 9, BY + 0.03, 9.5, basement);
  boxB(7.5, 2.6, 3.2, std(0x4d6b8a, { roughness: 0.9 }), 9, BY, 12.7, basement, false);
  boxB(5.2, 3, 0.4, m.black, 9, BY + 2.4, -1.6, basement, false);
  boxB(8, 2.8, 4.4, std(0x7b4a2e, { roughness: 0.8 }), 10, BY, 3.6, basement, false);
  boxB(7, 0.06, 3.4, std(0x2f7d4a, { roughness: 1 }), 10, BY + 2.84, 3.6, basement, false);
  label('Rec room', 9, BY + 5.5, 7, basement);
  label('Stairs', -5.5, BY + 5.5, 7, basement);
  label('Mechanical', -4.5, BY + 7.2, -10, basement);
  label('Laundry', -12, BY + 6.2, -10, basement);

  // ---------- level control ----------
  const level = { name: 'exterior', roof: true };
  function ghost(mats, on, op) {
    mats.forEach(function (mt) { mt.transparent = on; mt.opacity = on ? op : 1; mt.depthWrite = !on; mt.needsUpdate = true; });
  }
  function applyLevel() {
    const ext = level.name === 'exterior';
    roofs.visible = ext && level.roof;
    ceilings.visible = ext;
    interior.visible = level.name === 'main';
    basement.visible = level.name === 'basement';
    ghost([m.siding], level.name === 'basement', 0.16);
    ghost([m.lawn, m.lawnOuter, m.concrete], level.name === 'basement', 0.2);
  }

  // ---------- device registry ----------
  const devices = {};
  const listeners = [];
  const lerpColor = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  function reg(id, label, anchor, opts) {
    const d = Object.assign({ id: id, label: label, anchor: new THREE.Vector3(anchor[0], anchor[1], anchor[2]), on: false, level: 0, rate: 8, linear: false, labels: ['Off', 'On'], anim: function () {} }, opts);
    d.level = d.on ? 1 : 0;
    d.set = function (v) {
      v = !!v; if (v === d.on) return d;
      d.on = v; listeners.forEach(function (f) { f(d); }); return d;
    };
    d.toggle = function () { return d.set(!d.on); };
    devices[id] = d;
    return d;
  }
  function setGlow(list, level, base) {
    list.forEach(function (g) {
      g.emissive.set(0xffbf6b);
      g.emissiveIntensity = level * 0.9;
      g.opacity = base + (0.96 - base) * level;
    });
  }

  reg('frontDoorLock', 'Front door lock', [DX + 1.0, 5.0, 16.6], {
    on: true, labels: ['Unlocked', 'Locked'],
    anim: function (l) { lockLed.material.emissive.copy(lerpColor(0xff4d3d, 0x37d67a, l)); }
  });
  reg('porchLight', 'Porch light', [-1.4, 7.2, 16.4], {
    anim: function (l) { sconceGlow.emissiveIntensity = l * 1.8; porchLight.intensity = l * 1.1; }
  });
  reg('livingRoom', 'Living room lights', [7.9, 8.4, 16.4], {
    anim: function (l) { setGlow(glassLiving.map(function (g) { return g; }), l, 0.62); livingLight.intensity = l * 0.9; }
  });
  reg('bedroom', 'Bedroom lights', [-8.6, 8.4, 16.4], {
    anim: function (l) { setGlow(glassBedroom, l, 0.62); bedroomLight.intensity = l * 0.8; }
  });
  reg('garageDoor', 'Garage door', [-2, 4, GZ - 1.5], {
    labels: ['Closed', 'Open'], linear: true, rate: 0.45,
    anim: function (l) { garagePivot.scale.y = 1 - 0.9 * l; }
  });
  reg('yardLights', 'Yard lights', [7.2, 9.6, 27], {
    anim: function (l) {
      lampGlow.emissiveIntensity = l * 2; yardLight.intensity = l * 1.0; pathLight.intensity = l * 0.6;
      bollards.forEach(function (b) { b.material.emissiveIntensity = l * 1.6; });
    }
  });
  reg('doorbellCam', 'Doorbell camera', [-1.35, 3.6, 16.6], {
    labels: ['Off', 'Recording'],
    anim: function (l, t) {
      camCone.material.opacity = l * 0.13;
      camLed.material.emissiveIntensity = l * (Math.sin(t * 4) > 0 ? 1.6 : 0.5);
    }
  });
  reg('sprinklers', 'Sprinklers', [-10, 3.2, 28], {
    labels: ['Off', 'Running'], rate: 5,
    anim: function (l, t) {
      sprinklers.forEach(function (s) {
        s.mat.opacity = l * 0.85;
        if (l < 0.01) return;
        for (let i = 0; i < s.N; i++) {
          const k = ((t * 0.9 + i / s.N) % 1);
          const a = s.phase + t * 1.3 + (i % 8) * 0.22;
          const r = 11 * k;
          s.pos[i * 3] = s.x + Math.cos(a) * r;
          s.pos[i * 3 + 1] = 0.5 + 20 * k * (1 - k);
          s.pos[i * 3 + 2] = s.z + Math.sin(a) * r;
        }
        s.geo.attributes.position.needsUpdate = true;
      });
    }
  });
  reg('hvac', 'Air conditioner', [-20.5, 4.6, -4], {
    labels: ['Off', 'Running'], rate: 3,
    anim: function (l, t, dt) {
      fan.rotation.y += dt * l * 16;
      hvLed.material.emissive.copy(lerpColor(0x552222, 0x37d67a, l));
      hvLed.material.emissiveIntensity = 0.3 + l * 1.2;
    }
  });
  const deviceList = Object.keys(devices).map(function (k) { return devices[k]; });

  function update(dt, t) {
    deviceList.forEach(function (d) {
      const target = d.on ? 1 : 0;
      if (d.linear) {
        const step = d.rate * dt;
        d.level = Math.abs(target - d.level) <= step ? target : d.level + Math.sign(target - d.level) * step;
      } else {
        d.level += (target - d.level) * Math.min(1, d.rate * dt);
        if (Math.abs(target - d.level) < 0.002) d.level = target;
      }
      d.anim(d.level, t, dt);
    });
  }

  function setLevel(name) { level.name = name; applyLevel(); }
  function setRoofVisible(v) { level.roof = !!v; applyLevel(); }

  update(0, 0);
  return {
    group: group, devices: devices, deviceList: deviceList, roofs: roofs, interior: interior,
    treeGroup: treeGroup, fenceGroup: fenceGroup, sceneryGroup: sceneryGroup, basement: basement, occluders: occluders, wallOccluders: wallOccluders,
    setLevel: setLevel, setRoofVisible: setRoofVisible, update: update,
    onChange: function (fn) { listeners.push(fn); }
  };
}
if (typeof module !== 'undefined') module.exports = { createHouse: createHouse };
