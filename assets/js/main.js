/* =========================================================================
   MAIN GAME ENGINE & FULLSCREEN FLOATING CARD UI CONTROLLER
   - Single shared WebGLRenderer with ACESFilmicToneMapping & Studio PMREM
   - Fullscreen 3D Office + Realistic "Pasang-Pasang" 3D Workbench
   - Magnetic connector snapping, flexible 3D sagging cables, particle FX
   ========================================================================= */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  if (typeof THREE === 'undefined' || !window.SD) {
    $('webgl-error').classList.add('show');
    return;
  }

  const { SFX, Textures, Environment, Connectors, Hardware, Characters, Cases } = window.SD;
  const { GEO, M, pbr, box, cyl, createPlugModel } = Connectors;

  let rand = Math.random;
  const rnd = n => Math.floor(rand() * n);
  const shuffle = a => {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  let toastTimer = null;
  function showToast(text, type = '') {
    const el = $('toast');
    el.textContent = text;
    el.className = 'show' + (type ? ' ' + type : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2900);
  }

  function disposeTree(obj) {
    obj.traverse(node => {
      if (node.userData && node.userData.disposeTex) node.userData.disposeTex.dispose();
      if (node.userData && node.userData.disposeGeo && node.geometry) node.geometry.dispose();
      if (node.isSprite && node.material) {
        if (node.material.map) node.material.map.dispose();
        node.material.dispose();
      }
    });
  }

  /* =========================================================================
     1. SHARED WEBGL RENDERER (Tone-Mapped PBR, Lightweight & Crisp)
     ========================================================================= */
  let renderer = null;
  let highQuality = false;
  try { highQuality = localStorage.getItem('sd-gfx') === 'high'; } catch (e) {}

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false
    });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
  } catch (e) {
    $('webgl-error').classList.add('show');
    return;
  }

  $('stage').appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;

  // Generate procedural studio environment reflections once!
  const studioEnv = Environment.createStudioEnvMap(renderer);

  /* =========================================================================
     2. REALISTIC 3D OFFICE SCENE
     ========================================================================= */
  const officeScene = new THREE.Scene();
  officeScene.background = new THREE.Color('#0e1626');
  officeScene.fog = new THREE.Fog('#0e1626', 20, 44);
  if (studioEnv) officeScene.environment = studioEnv;

  const officeCam = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 80);
  officeCam.position.set(0, 13.2, 13.2);
  officeCam.lookAt(0, 0, 0.4);

  const officeLights = Environment.setupOfficeLights(officeScene);
  const officeDust = Environment.createAmbientDust(officeScene, 70, { x: 14, y: 3.4, z: 14, size: 0.08 });
  const officeFX = Environment.createFXEmitter(officeScene, 90);

  // Ceramic Tile Floor with Grout Bump & Specular Sheen
  const floorMaps = Textures.officeFloor();
  const floorMesh = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      bumpMap: floorMaps.bump,
      bumpScale: 0.015,
      roughness: 0.36,
      metalness: 0.12
    })
  );
  floorMesh.scale.set(15.4, 0.2, 15.4);
  floorMesh.position.set(0, -0.1, 0);
  floorMesh.receiveShadow = true;
  officeScene.add(floorMesh);

  // Architectural Walls & Baseboards
  const wallMat = pbr('#cbd5e1', 0.05, 0.78);
  const sideWallMat = pbr('#b8c4d4', 0.05, 0.8);
  box(officeScene, 15.4, 3.0, 0.3, wallMat, 0, 1.5, -7.55).receiveShadow = true;
  box(officeScene, 15.4, 0.18, 0.34, M.pvcDark, 0, 0.09, -7.54);
  const sideWalls = [
    box(officeScene, 0.3, 3.0, 15.4, sideWallMat, -7.55, 1.5, 0),
    box(officeScene, 0.3, 3.0, 15.4, sideWallMat, 7.55, 1.5, 0),
    box(officeScene, 15.4, 3.0, 0.3, sideWallMat, 0, 1.5, 7.55)
  ];
  sideWalls.forEach(w => (w.visible = false));

  // Back Wall Skylight Windows + Volumetric Sunbeam Planes + IT SOP Board
  [-4.4, 4.4].forEach(wx => {
    box(officeScene, 2.85, 1.35, 0.10, M.pvcDark, wx, 1.62, -7.36);
    box(officeScene, 2.65, 1.15, 0.08, new THREE.MeshBasicMaterial({ color: '#bae6fd' }), wx, 1.62, -7.33);
    box(officeScene, 0.06, 1.15, 0.11, M.pvcDark, wx, 1.62, -7.32);
    // Subtle translucent sunbeam shaft
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 3.2),
      new THREE.MeshBasicMaterial({ color: 0xfff4d2, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(wx, 1.15, -6.2);
    beam.rotation.x = -0.58;
    officeScene.add(beam);
  });

  const sopTex = Textures.panelTexture(
    ['DIVISI INFRASTRUKTUR IT', '1. Diagnosis Gejala & Fisik', '2. Pasang Konektor Presisi', '3. Uji Layanan via Terminal'],
    '#0c2d27', '#d1fae5', '#14b8a6'
  );
  const sopBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.42), new THREE.MeshBasicMaterial({ map: sopTex }));
  sopBoard.position.set(0, 1.62, -7.35);
  officeScene.add(sopBoard);

  // Corner Data Center Server Racks & Decorative Plants
  [-6.35, 6.35].forEach(rx => {
    const rackMat = new THREE.MeshStandardMaterial({ map: Textures.brushedMetal('#1b2434', true), metalness: 0.65, roughness: 0.38 });
    box(officeScene, 1.08, 2.25, 0.92, rackMat, rx, 1.125, -6.45);
    for (let u = 0; u < 5; u++) {
      box(officeScene, 0.92, 0.26, 0.05, M.darkMetal, rx, 0.38 + u * 0.38, -5.98);
      box(officeScene, 0.08, 0.06, 0.06, new THREE.MeshBasicMaterial({ color: u % 2 ? '#22c55e' : '#38bdf8' }), rx + 0.32, 0.38 + u * 0.38, -5.95);
    }
    cyl(officeScene, 0.34, 0.56, pbr('#9a4a1c', 0.1, 0.7), rx, 0.28, 6.35);
    const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 1), pbr('#1f7a4c', 0.05, 0.75));
    foliage.position.set(rx, 0.98, 6.35);
    foliage.castShadow = true;
    officeScene.add(foliage);
  });

  // 9 Realistic Office Workstations (Wood grain desk, textured keyboard, OS screen, ergonomic chair)
  const woodMaps = Textures.workbenchWood();
  const deskWoodMat = new THREE.MeshStandardMaterial({ map: woodMaps.map, bumpMap: woodMaps.bump, bumpScale: 0.012, roughness: 0.48 });
  const kbTopMat = new THREE.MeshStandardMaterial({ map: Textures.keyboardTex(), roughness: 0.45 });
  const scrOkMat = new THREE.MeshBasicMaterial({ map: Textures.pcScreenTex(false) });
  const scrBadMat = new THREE.MeshBasicMaterial({ map: Textures.pcScreenTex(true) });

  const desks = [];
  const deskClickTargets = [];

  for (let i = 0; i < 9; i++) {
    const x = (i % 3 - 1) * 4.15;
    const z = (Math.floor(i / 3) - 1) * 4.05;
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    // Contact shadow plane
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.8),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.012, 0.15);
    g.add(sh);

    // Desk tabletop + steel legs
    const top = box(g, 2.38, 0.12, 1.28, deskWoodMat, 0, 0.88, 0);
    top.receiveShadow = true;
    box(g, 0.10, 0.86, 1.12, M.darkMetal, -1.04, 0.43, 0);
    box(g, 0.10, 0.86, 1.12, M.darkMetal, 1.04, 0.43, 0);

    // ATX Mid-Tower PC with power LED & front grille
    box(g, 0.36, 0.76, 0.68, M.pvcBlack, 0.82, 1.32, -0.10);
    const towerLed = box(g, 0.08, 0.04, 0.03, new THREE.MeshBasicMaterial({ color: '#22c55e' }), 0.82, 1.60, 0.245);

    // IPS Monitor + Metallic Stand + Realistic OS Screen
    box(g, 1.20, 0.78, 0.08, M.pvcBlack, -0.16, 1.50, -0.24);
    cyl(g, 0.055, 0.28, M.darkMetal, -0.16, 1.04, -0.26);
    box(g, 0.42, 0.03, 0.28, M.darkMetal, -0.16, 0.95, -0.24);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 0.68), scrOkMat);
    screen.position.set(-0.16, 1.50, -0.195);
    g.add(screen);

    // Realistic Keyboard (1 single textured mesh!) + Mouse & Mousepad
    box(g, 0.82, 0.038, 0.29, kbTopMat, -0.22, 0.96, 0.24);
    box(g, 0.30, 0.012, 0.28, pbr('#0f766e', 0.05, 0.8), 0.38, 0.948, 0.24);
    const mouse = new THREE.Mesh(GEO.sph, M.pvcDark);
    mouse.scale.set(0.06, 0.04, 0.095);
    mouse.position.set(0.38, 0.965, 0.24);
    g.add(mouse);

    // Ergonomic Office Swivel Chair (5-star base, gas lift, seat cushion, mesh backrest)
    box(g, 0.66, 0.09, 0.62, M.pvcDark, -0.12, 0.56, 0.96);
    box(g, 0.62, 0.64, 0.08, pbr('#273549', 0.1, 0.7), -0.12, 0.92, 1.24);
    cyl(g, 0.045, 0.48, M.nickel, -0.12, 0.30, 0.96);
    box(g, 0.65, 0.04, 0.08, M.pvcBlack, -0.12, 0.06, 0.96);
    box(g, 0.08, 0.04, 0.65, M.pvcBlack, -0.12, 0.06, 0.96);

    // Red Fault Diamond Beacon + PC Number Tag
    const mark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', roughness: 0.2, metalness: 0.3 })
    );
    mark.position.set(-0.16, 2.58, -0.18);
    g.add(mark);

    const numTag = Hardware.makeLabelSprite(`PC ${i + 1}`, '#0f172a', '#475569');
    numTag.scale.set(0.95, 0.21, 1);
    numTag.position.set(-0.16, 2.08, -0.18);
    g.add(numTag);

    const hitBox = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
    hitBox.scale.set(2.45, 2.25, 1.85);
    hitBox.position.set(0, 1.12, 0.12);
    hitBox.userData.deskIdx = i;
    g.add(hitBox);
    deskClickTargets.push(hitBox);

    officeScene.add(g);
    desks.push({ idx: i, x, z, group: g, screen, towerLed, mark, nextWispAt: 0 });
  }

  const techGroup = new THREE.Group();
  officeScene.add(techGroup);
  let activeCharRig = null;

  /* =========================================================================
     3. REALISTIC 3D WORKBENCH SCENE ("PASANG-PASANG" HARDWARE LAB)
     ========================================================================= */
  const benchScene = new THREE.Scene();
  benchScene.background = new THREE.Color('#0d1524');
  benchScene.fog = new THREE.Fog('#0d1524', 14, 30);
  if (studioEnv) benchScene.environment = studioEnv;

  const benchCam = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, 0.1, 60);
  benchCam.position.set(0, 5.0, 6.1);
  benchCam.lookAt(0, 0.65, -0.35);

  const benchLights = Environment.setupBenchLights(benchScene);
  const benchDust = Environment.createAmbientDust(benchScene, 45, { x: 9, y: 3.5, z: 6, size: 0.065 });

  const benchRig = new THREE.Group();
  benchScene.add(benchRig);
  const benchFX = Environment.createFXEmitter(benchRig, 110);

  // Textured Walnut Workbench Tabletop + ESD Anti-Static Mat
  const benchTable = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({
      map: woodMaps.map,
      bumpMap: woodMaps.bump,
      bumpScale: 0.018,
      roughness: 0.46,
      metalness: 0.06
    })
  );
  benchTable.scale.set(11.8, 0.32, 7.0);
  benchTable.position.set(0, -0.16, 0);
  benchTable.receiveShadow = true;
  benchRig.add(benchTable);

  const esdMatMesh = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({
      map: Textures.esdMat(),
      roughness: 0.62,
      metalness: 0.08
    })
  );
  esdMatMesh.scale.set(7.8, 0.028, 2.35);
  esdMatMesh.position.set(0, 0.014, 1.85);
  esdMatMesh.receiveShadow = true;
  benchRig.add(esdMatMesh);

  // Studio Pegboard / Back Wall
  box(benchRig, 16, 7.2, 0.2, pbr('#151f32', 0.2, 0.7), 0, 2.6, -4.45);

  const stationGroup = new THREE.Group();
  const partsGroup = new THREE.Group();
  const cablesGroup = new THREE.Group();
  benchRig.add(stationGroup, partsGroup, cablesGroup);

  // 1st-Person Technician Hands
  const fpHands = [-1, 1].map(side => {
    const h = new THREE.Group();
    const home = new THREE.Vector3(side * 1.18, 0.85, 3.65);
    h.userData.home = home;
    h.position.copy(home);
    h.rotation.y = side * 0.22;
    h.visible = false;
    benchScene.add(h);
    return h;
  });

  function applyQuality() {
    const maxDpr = highQuality ? 1.5 : 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.shadowMap.enabled = highQuality;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    officeLights.sun.castShadow = highQuality;
    benchLights.sun.castShadow = highQuality;
    officeDust.points.visible = true;
    benchDust.points.visible = true;
    $('lbl-gfx').textContent = highQuality ? 'Grafis: Tinggi' : 'Grafis: Ringan';
  }

  /* =========================================================================
     4. WORKBENCH ASSEMBLY MECHANICS (Real Connectors, Cables & Latches!)
     ========================================================================= */
  const benchState = {
    sockets: new Map(),
    clickables: new Map(),
    parts: [],
    held: null,
    selectedPart: null,
    yaw: 0,
    targetYaw: 0,
    hintPulseTarget: null,
    handReach: null,
    handUntil: 0,
    activeCase: null,
    pcIdx: -1,
    stepIdx: 0,
    taskCollapsed: false,
    animatedFan: null,
    virusMesh: null
  };

  function getSocketSnapLocalPos(sock) {
    stationGroup.updateMatrixWorld(true);
    const pt = sock.snapOffset.clone();
    sock.group.localToWorld(pt);
    benchRig.worldToLocal(pt);
    return pt;
  }

  function restPoseForPart(part) {
    if (part.kind === 'ram') part.group.rotation.set(0, -0.45, 0);
    else if (part.kind === 'ssd') part.group.rotation.set(0.12, -0.32, 0);
    else part.group.rotation.set(0.24, -0.58, 0);
  }

  function updateFlexibleCable(part) {
    if (!part.isCable) return;
    if (part.cableMesh) {
      cablesGroup.remove(part.cableMesh);
      if (part.cableMesh.geometry) part.cableMesh.geometry.dispose();
    }
    const start = part.anchorPos;
    const bootOffset = new THREE.Vector3(0, 0, part.anchorOffsetZ || 0.42).applyEuler(part.group.rotation);
    const end = part.group.position.clone().add(bootOffset);
    const mid1 = start.clone().lerp(end, 0.36);
    const mid2 = start.clone().lerp(end, 0.72);
    // Natural gravity sag on the desk surface
    mid1.y = Math.max(0.08, Math.min(start.y, end.y) * 0.5);
    mid2.y = Math.max(0.12, end.y - 0.18);
    mid2.z += 0.32;

    const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
    const segs = highQuality ? 22 : 15;
    const geo = new THREE.TubeGeometry(curve, segs, part.cableRadius || 0.045, 7, false);
    const mat = pbr(part.cableColor, 0.1, 0.55);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = highQuality;
    mesh.userData.disposeGeo = true;
    cablesGroup.add(mesh);
    part.cableMesh = mesh;
  }

  function snapPartIntoSocket(part, sock, silent = false) {
    if (part.installedIn && benchState.sockets.has(part.installedIn)) {
      const prev = benchState.sockets.get(part.installedIn);
      if (prev.occupant === part) {
        prev.occupant = null;
        prev.setOccupiedState(false);
      }
    }
    part.installedIn = sock.id;
    sock.occupant = part;
    sock.setOccupiedState(true);

    const pos = getSocketSnapLocalPos(sock);
    part.group.position.copy(pos);
    part.group.rotation.set(0, 0, 0);
    part.tag.visible = false;
    part.hit.userData.sub = `Terpasang di ${sock.label} (seret keluar untuk mencabut)`;
    if (part.isCable) updateFlexibleCable(part);

    if (!silent) {
      SFX.snap();
      benchFX.emitSparks(pos, 26, 'snap');
    }
  }

  function detachPartToMat(part, silent = false) {
    if (part.installedIn && benchState.sockets.has(part.installedIn)) {
      const prev = benchState.sockets.get(part.installedIn);
      if (prev.occupant === part) {
        prev.occupant = null;
        prev.setOccupiedState(false);
      }
    }
    part.installedIn = null;
    part.group.position.copy(part.homePos);
    restPoseForPart(part);
    part.tag.visible = true;
    part.hit.userData.sub = 'Seret ke port yang sesuai atau klik untuk memilih';
    if (part.isCable) updateFlexibleCable(part);
    if (!silent) SFX.unplug();
  }

  function buildWorkbenchForCase(caseObj) {
    disposeTree(stationGroup);
    disposeTree(partsGroup);
    disposeTree(cablesGroup);
    stationGroup.clear();
    partsGroup.clear();
    cablesGroup.clear();
    benchState.sockets.clear();
    benchState.clickables.clear();
    benchState.parts = [];
    benchState.held = null;
    benchState.selectedPart = null;

    const builtStation = Hardware.buildWorkbenchStation(
      caseObj.bench.station,
      !!caseObj.bench.virusOnStation,
      stationGroup,
      {
        addSocket(sockObj, parentGroup) {
          parentGroup.add(sockObj.group);
          benchState.sockets.set(sockObj.id, sockObj);
          benchState.clickables.set('sock_' + sockObj.id, {
            id: 'sock_' + sockObj.id,
            label: sockObj.label,
            obj: sockObj.hit
          });
        },
        addClickable(id, label, sub, hitMesh) {
          hitMesh.userData = { interactType: 'click', clickId: id, label, sub };
          benchState.clickables.set(id, { id, label, obj: hitMesh });
        }
      }
    );

    benchState.animatedFan = builtStation.animatedFan;
    benchState.virusMesh = builtStation.virusMesh;

    // Place loose connectors & hardware modules neatly onto the 3 ESD Mat bays
    const loose = caseObj.bench.parts.filter(p => !p.installedIn);
    const spacing = loose.length > 1 ? Math.min(2.35, 5.4 / (loose.length - 1)) : 0;
    let looseIdx = 0;

    caseObj.bench.parts.forEach(pCfg => {
      const built = createPlugModel(pCfg.kind);
      const g = built.group;
      const matX = loose.length <= 1 ? 0 : -((loose.length - 1) * spacing) / 2 + looseIdx * spacing;
      const restY = pCfg.kind === 'ram' ? 0.66 : pCfg.kind === 'ssd' ? 0.14 : 0.20;
      const homePos = new THREE.Vector3(matX, restY, 1.82);
      const anchorPos = new THREE.Vector3(matX, 0.05, 3.35);
      if (!pCfg.installedIn) looseIdx++;

      const hit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
      hit.scale.set(0.95, pCfg.kind === 'ram' ? 1.35 : 0.80, 1.0);
      g.add(hit);

      const tag = Hardware.makeLabelSprite(pCfg.label, '#0f172a', '#2dd4bf');
      tag.scale.set(1.58, 0.26, 1);
      tag.position.set(0, pCfg.kind === 'ram' ? -0.72 : -0.10, 0.62);
      g.add(tag);

      const partObj = {
        id: pCfg.id,
        kind: pCfg.kind,
        label: pCfg.label,
        group: g,
        hit,
        tag,
        homePos,
        anchorPos,
        isCable: built.isCable,
        cableColor: built.cableColor,
        cableRadius: built.cableRadius,
        anchorOffsetZ: built.anchorOffsetZ,
        cableMesh: null,
        installedIn: null
      };

      hit.userData = {
        interactType: 'part',
        part: partObj,
        label: pCfg.label,
        sub: 'Seret ke port yang sesuai atau klik untuk memilih'
      };

      partsGroup.add(g);
      benchState.parts.push(partObj);

      if (pCfg.installedIn && benchState.sockets.has(pCfg.installedIn)) {
        snapPartIntoSocket(partObj, benchState.sockets.get(pCfg.installedIn), true);
      } else {
        g.position.copy(homePos);
        restPoseForPart(partObj);
        if (partObj.isCable) updateFlexibleCable(partObj);
      }
    });
  }

  function socketAcceptsPart(sock, part) {
    if (Array.isArray(sock.accepts)) return sock.accepts.includes(part.kind);
    return sock.accepts === part.kind;
  }

  /* =========================================================================
     5. GAME FLOW, FLOATING CARDS & TECHNICAL ARTICLES
     ========================================================================= */
  let mode = 'menu'; // 'menu' | 'office' | 'ticket' | 'bench' | 'result'
  let level = 1, score = 0, timeLeft = 0, best = 0;
  let chosenChar = 0;
  let fpView = false;
  let pcs = [];
  let timerId = null;
  let activeTicketIdx = -1;

  const player = { yaw: Math.PI, target: null, lastNear: -1, sentAt: 0 };
  const keys = {};

  try {
    best = +localStorage.getItem('sd-best') || 0;
    const sc = localStorage.getItem('sd-char');
    if (sc !== null && Characters.LIST[+sc]) chosenChar = +sc;
  } catch (e) {}

  const sfxWave = $('sfx-wave');
  if (sfxWave) sfxWave.style.display = SFX.muted ? 'none' : '';

  function setCharacter(idx) {
    chosenChar = idx;
    try { localStorage.setItem('sd-char', String(idx)); } catch (e) {}
    techGroup.clear();
    activeCharRig = Characters.buildCharacterRig(idx);
    techGroup.add(activeCharRig);
    Characters.populateFirstPersonHands(fpHands, idx);
    sendPresence({ char: idx });
  }

  function updateHUD() {
    const brokenCount = pcs.filter(Boolean).length;
    $('st-level').textContent = level;
    $('st-left').textContent = mode === 'menu' ? '-' : brokenCount;
    $('st-left').className = 'stat-val ' + (brokenCount > 0 ? 'warn' : 'ok');
    $('st-time').textContent = timeLeft + 's';
    $('st-time').className = 'stat-val ' + (timeLeft <= 20 && timeLeft > 0 ? 'bad' : timeLeft <= 45 && timeLeft > 0 ? 'warn' : '');
    $('st-score').textContent = score;
    $('st-best').textContent = best;
    $('lbl-cam').textContent = fpView ? 'Orang Pertama' : (room ? 'Orang Ketiga' : 'Kamera Atas');
  }

  function saveBest() {
    if (score > best) {
      best = score;
      try { localStorage.setItem('sd-best', String(best)); } catch (e) {}
    }
  }

  function startTimer() {
    clearInterval(timerId);
    timerId = setInterval(() => {
      if (mode === 'menu' || mode === 'result') return;
      timeLeft = Math.max(0, timeLeft - 1);
      updateHUD();
      if (timeLeft <= 0) triggerGameOver();
    }, 1000);
  }

  function applyPenalty(msg) {
    SFX.bad();
    timeLeft = Math.max(0, timeLeft - 3);
    showToast(msg + ' (-3 detik)', 'bad');
    updateHUD();
    if (timeLeft <= 0) triggerGameOver();
  }

  function setBottomHint(html) {
    const el = $('bottom-hint');
    if (!html) {
      el.classList.remove('show');
      el.innerHTML = '';
    } else {
      el.innerHTML = html;
      el.classList.add('show');
    }
  }

  function updateCameraMode() {
    const chase = !fpView && !!room;
    officeCam.fov = fpView ? 68 : chase ? 58 : 45;
    officeCam.updateProjectionMatrix();
    sideWalls.forEach(w => (w.visible = fpView || chase));

    benchCam.fov = fpView ? 58 : 43;
    benchCam.updateProjectionMatrix();
    fpHands.forEach(h => (h.visible = fpView && mode === 'bench'));
    updateHUD();
  }

  function showMenuCard() {
    clearInterval(timerId);
    closeTerminal();
    mode = 'menu';
    timeLeft = 0;
    activeTicketIdx = -1;
    $('bench-tools').classList.remove('show');
    setBottomHint('');
    updateHUD();

    const layer = $('card-layer');
    layer.className = 'center';
    layer.innerHTML = `
      <section class="card card-menu" role="dialog" aria-label="Menu Utama Server Down 3D">
        <div class="card-header">
          <div>
            <h1 class="card-title">SERVER DOWN! 3D</h1>
            <p class="card-subtitle">Simulasi Teknisi IT Three.js: diagnosis kasus nyata, pasang konektor 3D realistis ke port perangkat, dan eksekusi perintah CLI.</p>
          </div>
          <span class="tag tier-0">Three.js PBR</span>
        </div>

        <div class="section-label">Pilih Karakter Teknisi</div>
        <div class="char-grid">
          ${Characters.LIST.map((c, i) => `
            <button class="char-btn" data-char="${i}" aria-pressed="${i === chosenChar}">
              <img class="char-avatar" src="${Characters.PORTRAITS[i]}" alt="${c.name}">
              <span>${c.name}</span>
            </button>
          `).join('')}
        </div>

        <div class="section-label">Pilih Level Permainan</div>
        <div class="level-grid">
          ${[1,2,3,4,5,6,7,8,9,10].map(n => `
            <button class="lvl-btn" data-lvl="${n}">
              <span>${n}</span>
              <small>${Cases.TIER[Cases.tierOf(n)]}</small>
            </button>
          `).join('')}
        </div>

        <div id="mp-panel" hidden></div>
      </section>
    `;

    layer.querySelectorAll('.char-btn').forEach(btn => {
      btn.onclick = () => {
        SFX.click();
        setCharacter(+btn.dataset.char);
        layer.querySelectorAll('.char-btn').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.char === chosenChar)));
      };
    });

    layer.querySelectorAll('.lvl-btn').forEach(btn => {
      btn.onclick = () => {
        SFX.click();
        const n = +btn.dataset.lvl;
        score = 0;
        if (room) newRound(n);
        else { level = n; startLevel(); }
      };
    });

    renderMultiplayerPanel();
  }

  function startLevel() {
    if (round) rand = seeded(round.seed);
    const t = Cases.tierOf(level);
    const faults = [Math.min(level + 2, 5), Math.min(level, 6), 6][t];
    timeLeft = Math.max(faults * [65, 80, 95][t] - (level - [1, 4, 8][t]) * 8, faults * 60);
    const picked = shuffle(Cases.DATA[t]).slice(0, faults);
    pcs = shuffle([...picked, ...Array(9 - faults).fill(null)]);
    rand = Math.random;

    techGroup.position.set(0, 0, 2.5);
    player.yaw = Math.PI;
    player.target = null;
    player.lastNear = -1;

    enterOfficeMode();
    startTimer();
    showToast(`Level ${level} (${Cases.TIER[t]}) dimulai! Tangani ${faults} PC bermasalah.`, 'ok');
  }

  function enterOfficeMode() {
    closeTerminal();
    mode = 'office';
    activeTicketIdx = -1;
    $('card-layer').className = 'hidden';
    $('card-layer').innerHTML = '';
    $('bench-tools').classList.remove('show');
    updateCameraMode();
    setBottomHint(
      fpView || room
        ? '<span><span class="kbd">W/S</span> Jalan</span> <span><span class="kbd">A/D</span> atau Geser: Tengok</span> <span>Klik PC berasap merah untuk diagnosis</span>'
        : '<span>Klik PC bertanda merah atau jalan dengan <span class="kbd">WASD</span> / <span class="kbd">Panah</span></span> <span><span class="kbd">V</span> Kamera</span>'
    );
    renderer.domElement.focus({ preventScroll: true });
  }

  function openTicketCard(idx) {
    if (!pcs[idx]) return;
    SFX.click();
    mode = 'ticket';
    activeTicketIdx = idx;
    player.target = null;
    setBottomHint('');
    updateHUD();

    const c = pcs[idx];
    const t = Cases.tierOf(level);
    const optOrder = shuffle([0, 1, 2]);

    const layer = $('card-layer');
    layer.className = 'side-right';
    layer.innerHTML = `
      <section class="card card-ticket" role="dialog" aria-label="Tiket Perbaikan PC ${idx + 1}">
        <div class="card-header">
          <div>
            <h2 class="card-title">Tiket Servis PC ${idx + 1}</h2>
            <p class="card-subtitle">Analisis keluhan dan temuan teknis di lapangan</p>
          </div>
          <span class="tag tier-${t}">${Cases.TIER[t]}</span>
        </div>

        <div class="ticket-box">
          <p class="ticket-quote">"${c.keluhan}"</p>
          <p class="ticket-finding"><strong>Temuan Lapangan:</strong> ${c.temuan}</p>
        </div>

        <details class="article-box">
          <summary><span>Artikel Referensi Teknis</span> <span style="color:var(--accent);font-size:12px">Baca</span></summary>
          <p>${c.artikel}</p>
        </details>

        <div class="section-label" style="margin-top:10px">Pilih Langkah Diagnosis (Tombol 1-3)</div>
        <div class="opt-list">
          ${optOrder.map((origIdx, displayIdx) => `
            <button class="opt-btn" data-orig="${origIdx}" data-key="${displayIdx + 1}">
              <span class="opt-key">${displayIdx + 1}</span>
              <span>${c.opsi[origIdx]}</span>
            </button>
          `).join('')}
        </div>

        <div style="display:flex;justify-content:flex-end;margin-top:8px">
          <button class="ghost" id="btn-ticket-back">Kembali ke Kantor (Esc)</button>
        </div>
      </section>
    `;

    $('btn-ticket-back').onclick = () => { SFX.click(); enterOfficeMode(); };

    layer.querySelectorAll('.opt-btn').forEach(btn => {
      btn.onclick = () => {
        if (+btn.dataset.orig !== 0) {
          applyPenalty('Diagnosis kurang tepat, tinjau kembali temuan & artikel teknis');
          return;
        }
        SFX.ok();
        timeLeft += 15;
        updateHUD();
        layer.innerHTML = `
          <section class="card card-ticket" role="dialog" aria-label="Diagnosis Tepat">
            <div class="card-header">
              <div>
                <h2 class="card-title">Diagnosis Tepat (+15s)</h2>
                <p class="card-subtitle">Buka meja kerja 3D untuk memasang komponen & menguji sistem</p>
              </div>
              <span class="tag tier-0"> Terverifikasi</span>
            </div>
            <div class="explain-box">${c.why}</div>
            <div class="article-box" style="margin-top:8px">
              <strong style="color:var(--ink)">Catatan Dunia Nyata:</strong>
              <p>${c.artikel}</p>
            </div>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">
              <button class="ghost" id="btn-cancel-rep">Kembali</button>
              <button class="primary" id="btn-start-rep">Buka Meja Perbaikan 3D</button>
            </div>
          </section>
        `;
        $('btn-cancel-rep').onclick = () => { SFX.click(); enterOfficeMode(); };
        $('btn-start-rep').onclick = () => { SFX.click(); enterWorkbench(idx); };
        $('btn-start-rep').focus();
      };
    });
  }

  function enterWorkbench(idx) {
    const c = pcs[idx];
    if (!c) return;
    mode = 'bench';
    activeTicketIdx = idx;
    benchState.activeCase = c;
    benchState.pcIdx = idx;
    benchState.stepIdx = 0;
    benchState.yaw = 0;
    benchState.targetYaw = 0;
    benchState.hintPulseTarget = null;
    benchState.taskCollapsed = false;

    buildWorkbenchForCase(c);

    $('bench-tools').classList.add('show');
    updateCameraMode();
    renderTaskCard();
    setBottomHint('<span><strong>Seret</strong> konektor/komponen ke port 3D yang cocok</span> <span>Atau <strong>klik</strong> komponen lalu klik port</span> <span><span class="kbd">Q/E</span> Putar Meja</span>');
    maybeAutoOpenTerminal();
  }

  function currentStep() {
    const c = benchState.activeCase;
    if (!c || benchState.stepIdx >= c.bench.steps.length) return null;
    return c.bench.steps[benchState.stepIdx];
  }

  function renderTaskCard() {
    const c = benchState.activeCase;
    if (!c) return;
    const steps = c.bench.steps;
    const cur = currentStep();
    const doneAll = !cur;

    const layer = $('card-layer');
    layer.className = 'side-left';
    layer.innerHTML = `
      <section class="card card-task ${benchState.taskCollapsed ? 'task-collapsed' : ''}" role="region" aria-label="Checklist Perbaikan 3D">
        <div class="card-header" style="margin-bottom:6px">
          <div>
            <h2 class="card-title" style="font-size:16px">Meja Servis: PC ${benchState.pcIdx + 1}</h2>
            <p class="card-subtitle task-sub">${c.keluhan}</p>
          </div>
          <button class="ghost" id="btn-toggle-task" style="min-height:34px;padding:4px 10px;font-size:12px">
            ${benchState.taskCollapsed ? 'Buka' : 'Perkecil'}
          </button>
        </div>

        <ol class="step-list">
          ${steps.map((st, idx) => {
            const isDone = idx < benchState.stepIdx;
            const isActive = idx === benchState.stepIdx;
            return `
              <li class="step-item ${isDone ? 'done' : isActive ? 'active' : ''}">
                <span class="step-num">${isDone ? '✓' : idx + 1}</span>
                <div>
                  <div style="font-weight:700">${st.title}</div>
                  ${isActive ? `<div class="step-desc">${st.hint}</div>` : ''}
                </div>
              </li>
            `;
          }).join('')}
        </ol>

        <details class="article-box" style="margin-top:10px;margin-bottom:0">
          <summary><span>Info Konektor & Teknis</span> <span style="color:var(--accent);font-size:11px">Detail</span></summary>
          <p>${c.artikel}</p>
        </details>

        <div class="task-actions">
          ${doneAll ? `
            <button class="primary" id="btn-finish-ticket" style="width:100%">Selesai & Tutup Tiket</button>
          ` : `
            <button class="ghost" id="btn-hint-3d" style="flex:1;font-size:13px">Sorot Port Target</button>
            ${cur.type === 'cmd' ? `<button class="primary" id="btn-open-term" style="flex:1;font-size:13px">Buka Terminal</button>` : ''}
          `}
        </div>
      </section>
    `;

    $('btn-toggle-task').onclick = () => {
      benchState.taskCollapsed = !benchState.taskCollapsed;
      renderTaskCard();
    };

    if (doneAll) {
      $('btn-finish-ticket').onclick = () => {
        SFX.ok();
        completePC(benchState.pcIdx);
      };
      $('btn-finish-ticket').focus();
    } else {
      $('btn-hint-3d').onclick = () => {
        SFX.click();
        benchState.hintPulseTarget = cur;
        showToast(cur.hint, 'warn');
      };
      if ($('btn-open-term')) {
        $('btn-open-term').onclick = () => openTerminal(cur);
      }
    }
  }

  function advanceBenchStep(msg) {
    benchState.stepIdx++;
    benchState.selectedPart = null;
    benchState.hintPulseTarget = null;
    closeTerminal();
    SFX.ok();
    showToast(msg || 'Langkah selesai!', 'ok');
    renderTaskCard();
    const next = currentStep();
    if (!next) showToast('Seluruh komponen & pengujian selesai! Tutup tiket.', 'ok');
    else maybeAutoOpenTerminal();
  }

  function maybeAutoOpenTerminal() {
    const st = currentStep();
    if (st && st.type === 'cmd') {
      setTimeout(() => {
        if (mode === 'bench' && currentStep() === st) openTerminal(st);
      }, 300);
    }
  }

  /* Terminal CLI Drawer */
  let activeCmdStep = null;
  function openTerminal(st) {
    activeCmdStep = st;
    const info = Cases.CMD[st.cmdKey];
    $('term-title').textContent = `Terminal CLI: ${st.title}`;
    $('term-hint-text').textContent = 'Ketik perintah yang sesuai lalu tekan Enter.';
    $('cmd-input').value = '';
    $('term-drawer').classList.add('show');
    $('cmd-input').focus();
    $('term-show-hint').onclick = () => {
      if (!info) return;
      $('term-hint-text').innerHTML = `Contoh sintaks valid: <code>${info[1]}</code>`;
      $('cmd-input').focus();
    };
  }

  function closeTerminal() {
    activeCmdStep = null;
    $('term-drawer').classList.remove('show');
  }

  function submitTerminalCmd() {
    if (!activeCmdStep) return;
    const info = Cases.CMD[activeCmdStep.cmdKey];
    const val = $('cmd-input').value.trim().toLowerCase().replace(/\s+/g, ' ');
    if (info && info[0].test(val)) {
      advanceBenchStep(`Perintah "${val}" sukses dijalankan.`);
    } else {
      applyPenalty('Sintaks perintah belum tepat. Klik "Lihat Petunjuk" bila perlu');
    }
  }
  $('cmd-run').onclick = submitTerminalCmd;
  $('term-close').onclick = closeTerminal;
  $('cmd-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') submitTerminalCmd();
    if (e.key === 'Escape') closeTerminal();
  });

  function tryPlugPart(part, sock) {
    const st = currentStep();
    if (!st) return;

    if (sock.occupant && sock.occupant !== part) {
      applyPenalty(`${sock.label} sedang terisi oleh ${sock.occupant.label}`);
      detachPartToMat(part, true);
      return;
    }

    if (!socketAcceptsPart(sock, part)) {
      SFX.spark();
      benchFX.emitSparks(getSocketSnapLocalPos(sock), 10, 'snap');
      applyPenalty(`Bentuk konektor ${part.label} tidak cocok dengan ${sock.label}`);
      detachPartToMat(part, true);
      return;
    }

    snapPartIntoSocket(part, sock, false);

    if (st.type === 'plug' && st.part === part.id && st.socket === sock.id) {
      advanceBenchStep(`${part.label} terkunci presisi di ${sock.label}!`);
    } else if (st.type === 'plug') {
      applyPenalty(`Ikuti urutan prosedur: ${st.title}`);
    } else {
      showToast(`${part.label} terpasang di ${sock.label}. Perhatikan langkah aktif.`, 'warn');
    }
  }

  function tryUnplugPart(part, fromSocketId) {
    const st = currentStep();
    detachPartToMat(part, false);
    if (st && st.type === 'unplug' && st.part === part.id && st.socket === fromSocketId) {
      advanceBenchStep(`${part.label} berhasil dicabut dari soket!`);
    } else if (st && st.type !== 'unplug') {
      showToast(`${part.label} dilepas ke alas ESD.`, 'warn');
    }
  }

  function tryClickWorkbenchTarget(clickId) {
    const st = currentStep();
    if (!st) return;

    if (clickId === 'terminal') {
      if (st.type === 'cmd') { SFX.click(); openTerminal(st); }
      else showToast('Selesaikan langkah pemeriksaan/pemasangan fisik lebih dulu.', 'warn');
      return;
    }

    if (st.type === 'click' && st.target === clickId) {
      if (clickId === 'virus_obj' && benchState.virusMesh) {
        benchFX.emitSparks(benchState.virusMesh.position.clone().add(new THREE.Vector3(-0.65, 0, -1.15)), 34, 'laser');
        benchState.virusMesh.visible = false;
      } else {
        const target = benchState.clickables.get(clickId);
        if (target && target.obj) {
          const wp = new THREE.Vector3();
          target.obj.getWorldPosition(wp);
          benchRig.worldToLocal(wp);
          benchFX.emitSparks(wp, 18, 'snap');
        }
      }
      advanceBenchStep(`${st.title} selesai!`);
    } else {
      applyPenalty(`Urutan belum tepat. Kerjakan: ${st.title}`);
    }
  }

  function completePC(idx) {
    pcs[idx] = null;
    score += 120;
    if (room && round) {
      mine.push(idx);
      sendPresence({ fixed: { id: round.id, list: mine }, score });
    }
    if (pcs.some(Boolean)) {
      updateHUD();
      enterOfficeMode();
      showToast(`PC ${idx + 1} kembali online! (+120 skor)`, 'ok');
      return;
    }

    clearInterval(timerId);
    const bonus = timeLeft * 10;
    score += bonus;
    level = Math.min(10, level + 1);
    saveBest();
    mode = 'result';
    $('bench-tools').classList.remove('show');
    setBottomHint('');
    updateHUD();

    const layer = $('card-layer');
    layer.className = 'center';
    layer.innerHTML = `
      <section class="card card-menu" role="dialog" aria-label="Level Selesai">
        <div class="card-header">
          <div>
            <h2 class="card-title">Seluruh Sistem Kembali Online!</h2>
            <p class="card-subtitle">Semua tiket gangguan perangkat keras dan jaringan tuntas ditangani.</p>
          </div>
          <span class="tag tier-0">Level Selesai</span>
        </div>
        <div class="ticket-box" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center">
          <div><div class="stat-label">Bonus Waktu</div><div class="stat-val ok">+${bonus}</div></div>
          <div><div class="stat-label">Total Skor</div><div class="stat-val">${score}</div></div>
          <div><div class="stat-label">Rekor</div><div class="stat-val warn">${best}</div></div>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
          <button class="ghost" id="btn-res-menu">Pilih Level</button>
          <button class="primary" id="btn-res-next">Lanjut Level ${level}</button>
        </div>
      </section>
    `;
    $('btn-res-menu').onclick = () => { SFX.click(); showMenuCard(); };
    $('btn-res-next').onclick = () => { SFX.click(); room ? newRound(level) : startLevel(); };
    $('btn-res-next').focus();
  }

  function triggerGameOver() {
    clearInterval(timerId);
    closeTerminal();
    saveBest();
    mode = 'result';
    $('bench-tools').classList.remove('show');
    setBottomHint('');
    updateHUD();
    SFX.bad();

    const layer = $('card-layer');
    layer.className = 'center';
    layer.innerHTML = `
      <section class="card card-menu" role="dialog" aria-label="Waktu Habis">
        <div class="card-header">
          <div>
            <h2 class="card-title">Waktu Habis! SLA Terlampaui</h2>
            <p class="card-subtitle">Masih ada komputer atau server yang belum pulih tepat waktu.</p>
          </div>
          <span class="tag tier-2">Server Down</span>
        </div>
        <div class="ticket-box" style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;text-align:center">
          <div><div class="stat-label">Skor Akhir</div><div class="stat-val">${score}</div></div>
          <div><div class="stat-label">Rekor Terbaik</div><div class="stat-val warn">${best}</div></div>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
          <button class="ghost" id="btn-over-menu">Pilih Level</button>
          <button class="primary" id="btn-over-retry">Ulangi Level ${level}</button>
        </div>
      </section>
    `;
    $('btn-over-menu').onclick = () => { SFX.click(); showMenuCard(); };
    $('btn-over-retry').onclick = () => { SFX.click(); score = 0; room ? newRound(level) : startLevel(); };
    $('btn-over-retry').focus();
  }

  /* =========================================================================
     6. POINTER RAYCASTING, DRAG-AND-SNAP & KEYBOARD ACCESSIBILITY
     ========================================================================= */
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.68);
  const dragIntersect = new THREE.Vector3();
  const hoverTip = $('hover-tip');

  function setNDC(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = 1 - ((e.clientY - rect.top) / rect.height) * 2;
  }

  function setTooltip(e, title, sub) {
    if (!title) { hoverTip.classList.remove('show'); return; }
    hoverTip.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
    hoverTip.style.left = e.clientX + 'px';
    hoverTip.style.top = e.clientY + 'px';
    hoverTip.classList.add('show');
  }

  function findNearestSocket(localPos, part) {
    let bestSock = null, bestDist = 1.25;
    benchState.sockets.forEach(sock => {
      if (sock.occupant && sock.occupant !== part) return;
      const d = getSocketSnapLocalPos(sock).distanceTo(localPos);
      if (d < bestDist) { bestDist = d; bestSock = sock; }
    });
    return bestSock;
  }

  let pointerState = null;

  renderer.domElement.addEventListener('pointerdown', e => {
    if (mode !== 'office' && mode !== 'bench') return;
    setNDC(e);
    renderer.domElement.setPointerCapture(e.pointerId);
    renderer.domElement.focus({ preventScroll: true });

    if (mode === 'office') {
      pointerState = { mode: 'office', x: e.clientX, lastX: e.clientX, dragged: false };
      return;
    }

    raycaster.setFromCamera(pointerNDC, benchCam);
    const pHits = raycaster.intersectObjects(benchState.parts.map(p => p.hit), false);
    if (pHits.length > 0) {
      const part = pHits[0].object.userData.part;
      SFX.pickup();
      pointerState = {
        mode: 'part',
        part,
        startX: e.clientX,
        startY: e.clientY,
        wasInstalledIn: part.installedIn,
        dragged: false
      };
      benchState.held = part;
      benchState.handReach = part.group.position.clone();
      benchState.handUntil = performance.now() + 480;
      return;
    }

    const cObjs = [...benchState.clickables.values()].map(c => c.obj);
    const cHits = raycaster.intersectObjects(cObjs, false);
    if (cHits.length > 0) {
      pointerState = { mode: 'click', ud: cHits[0].object.userData };
      return;
    }

    pointerState = { mode: 'orbit', lastX: e.clientX };
  });

  renderer.domElement.addEventListener('pointermove', e => {
    setNDC(e);

    if (mode === 'office') {
      if (pointerState && pointerState.mode === 'office' && (fpView || room)) {
        if (Math.abs(e.clientX - pointerState.x) > 8) pointerState.dragged = true;
        if (pointerState.dragged) {
          player.yaw -= (e.clientX - pointerState.lastX) * 0.008;
          player.target = null;
        }
        pointerState.lastX = e.clientX;
      }
      return;
    }

    if (mode !== 'bench') { setTooltip(e, null); return; }

    if (pointerState && pointerState.mode === 'part') {
      if (Math.hypot(e.clientX - pointerState.startX, e.clientY - pointerState.startY) > 6) {
        pointerState.dragged = true;
      }
      if (pointerState.dragged) {
        const part = pointerState.part;
        raycaster.setFromCamera(pointerNDC, benchCam);
        const liftH = pointerNDC.y > 0.05 ? -1.45 : pointerNDC.y > -0.25 ? -0.95 : -0.55;
        dragPlane.constant = liftH;
        if (raycaster.ray.intersectPlane(dragPlane, dragIntersect)) {
          const localPt = benchRig.worldToLocal(dragIntersect.clone());
          localPt.x = Math.max(-4.5, Math.min(4.5, localPt.x));
          localPt.z = Math.max(-1.55, Math.min(2.6, localPt.z));
          localPt.y = Math.max(0.35, Math.min(2.35, localPt.y));

          const snapSock = findNearestSocket(localPt, part);
          part.group.rotation.set(0, 0, 0);
          if (snapSock && socketAcceptsPart(snapSock, part)) {
            const sp = getSocketSnapLocalPos(snapSock);
            part.group.position.lerpVectors(localPt, sp, 0.62);
            setTooltip(e, `Lepaskan untuk mengunci ke ${snapSock.label}`, 'Konektor Cocok (Snap Magnetik)');
          } else {
            part.group.position.copy(localPt);
            setTooltip(e, part.label, snapSock ? `Bentuk konektor berbeda dengan ${snapSock.label}` : 'Arahkan ke port perangkat');
          }
          if (part.isCable) updateFlexibleCable(part);
        }
      }
      return;
    }

    if (pointerState && pointerState.mode === 'orbit') {
      benchState.targetYaw = Math.max(-0.58, Math.min(0.58, benchState.targetYaw + (e.clientX - pointerState.lastX) * 0.006));
      pointerState.lastX = e.clientX;
      return;
    }

    raycaster.setFromCamera(pointerNDC, benchCam);
    const targets = [...benchState.parts.map(p => p.hit), ...[...benchState.clickables.values()].map(c => c.obj)];
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      renderer.domElement.style.cursor = ud.interactType === 'part' ? 'grab' : 'pointer';
      setTooltip(e, ud.label, ud.sub);
    } else {
      renderer.domElement.style.cursor = 'default';
      setTooltip(e, null);
    }
  });

  function onPointerEnd(e) {
    if (!pointerState) return;
    const ps = pointerState;
    pointerState = null;
    setTooltip(e, null);

    if (ps.mode === 'office') {
      if (ps.dragged) return;
      setNDC(e);
      raycaster.setFromCamera(pointerNDC, officeCam);
      const dHit = raycaster.intersectObjects(deskClickTargets, false)[0];
      if (dHit) {
        const idx = dHit.object.userData.deskIdx;
        const d = desks[idx];
        player.target = { x: d.x, z: d.z + 1.55, openIdx: pcs[idx] ? idx : -1 };
        player.lastNear = -1;
        return;
      }
      const fHit = raycaster.intersectObject(floorMesh, false)[0];
      if (fHit) {
        player.target = { x: fHit.point.x, z: fHit.point.z, openIdx: -1 };
        player.lastNear = -1;
      }
      return;
    }

    if (ps.mode === 'part') {
      const part = ps.part;
      benchState.held = null;
      if (!ps.dragged) {
        if (part.installedIn) {
          tryUnplugPart(part, part.installedIn);
        } else {
          benchState.selectedPart = benchState.selectedPart === part ? null : part;
          if (benchState.selectedPart) {
            showToast(`"${part.label}" dipilih. Klik port tujuan untuk memasang.`, 'warn');
          }
        }
        return;
      }

      const snapSock = findNearestSocket(part.group.position, part);
      if (snapSock) {
        if (ps.wasInstalledIn && snapSock.id === ps.wasInstalledIn) {
          snapPartIntoSocket(part, snapSock, true);
        } else {
          tryPlugPart(part, snapSock);
        }
      } else if (ps.wasInstalledIn) {
        tryUnplugPart(part, ps.wasInstalledIn);
      } else {
        detachPartToMat(part, true);
      }
      return;
    }

    if (ps.mode === 'click') {
      const ud = ps.ud;
      if (ud.interactType === 'socket' && benchState.selectedPart) {
        const sock = benchState.sockets.get(ud.socketId);
        if (sock) {
          tryPlugPart(benchState.selectedPart, sock);
          benchState.selectedPart = null;
          return;
        }
      }
      tryClickWorkbenchTarget(ud.clickId);
    }
  }

  renderer.domElement.addEventListener('pointerup', onPointerEnd);
  renderer.domElement.addEventListener('pointercancel', onPointerEnd);

  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k.startsWith('arrow')) e.preventDefault();

    if (k === 'escape') {
      if ($('term-drawer').classList.contains('show')) { closeTerminal(); return; }
      if (mode === 'ticket' || mode === 'bench') { SFX.click(); enterOfficeMode(); }
      return;
    }
    if (k === 'v' && (mode === 'office' || mode === 'bench')) {
      SFX.click();
      fpView = !fpView;
      updateCameraMode();
      if (mode === 'office') enterOfficeMode();
    }
    if (k === 'f') toggleFullscreen();
    if (mode === 'ticket' && (k === '1' || k === '2' || k === '3')) {
      const b = $('card-layer').querySelector(`.opt-btn[data-key="${k}"]`);
      if (b) b.click();
    }
    if (mode === 'bench') {
      if (k === 'q') benchState.targetYaw = Math.max(-0.58, benchState.targetYaw - 0.25);
      if (k === 'e') benchState.targetYaw = Math.min(0.58, benchState.targetYaw + 0.25);
    }
  });
  window.addEventListener('keyup', e => (keys[e.key.toLowerCase()] = false));
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  $('btn-cam').onclick = () => {
    SFX.click();
    fpView = !fpView;
    updateCameraMode();
    if (mode === 'office') enterOfficeMode();
  };
  $('btn-gfx').onclick = () => {
    SFX.click();
    highQuality = !highQuality;
    try { localStorage.setItem('sd-gfx', highQuality ? 'high' : 'low'); } catch (e) {}
    applyQuality();
    showToast(highQuality ? 'Grafis Tinggi aktif (Soft Shadows & High-DPR)' : 'Grafis Ringan aktif (Optimal 60 FPS di Laptop)', 'ok');
  };
  $('btn-sfx').onclick = () => SFX.toggle();
  $('btn-menu').onclick = () => { SFX.click(); showMenuCard(); };
  $('btn-rot-l').onclick = () => { SFX.click(); benchState.targetYaw = Math.max(-0.58, benchState.targetYaw - 0.25); };
  $('btn-rot-r').onclick = () => { SFX.click(); benchState.targetYaw = Math.min(0.58, benchState.targetYaw + 0.25); };
  $('btn-back-office').onclick = () => { SFX.click(); enterOfficeMode(); };

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }
  $('btn-fs').onclick = () => { SFX.click(); toggleFullscreen(); };

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    officeCam.aspect = aspect;
    officeCam.updateProjectionMatrix();
    benchCam.aspect = aspect;
    benchCam.updateProjectionMatrix();
  }
  window.addEventListener('resize', onResize);

  /* =========================================================================
     7. OPTIONAL MULTIPLAYER ROOM SYNC
     ========================================================================= */
  let api = null, room = null, round = null, mine = [], offPeers = null;
  const ghosts = new Map();
  const seeded = a => () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const clampNum = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  const peerName = q => String((q && q.name) || 'Teknisi').slice(0, 12);
  const sendPresence = d => { if (room) room.presence(d).catch(() => {}); };

  function newRound(n) {
    const seen = Math.max(0, round ? round.no : 0, ...room.peers().map(q => clampNum(q.presence.round && q.presence.round.no, 0, 1e9)));
    playRound({ no: seen + 1, id: Math.random().toString(36).slice(2, 10), level: n, seed: Math.floor(Math.random() * 1e9) });
  }
  function playRound(r) {
    if (!round || r.level === 1 || r.level !== round.level + 1) score = 0;
    round = r; level = r.level; mine = [];
    sendPresence({ round: r, fixed: { id: r.id, list: [] }, score });
    startLevel();
  }
  function syncPeers() {
    if (!room) return;
    const peers = room.peers();
    for (const q of peers) {
      const r = q.presence.round;
      if (!q.sameTab && r && Number.isInteger(r.level) && r.level >= 1 && r.level <= 10 && Number.isFinite(r.seed) && typeof r.id === 'string' && (!round || r.no > round.no)) {
        playRound({ no: r.no, id: r.id, level: r.level, seed: r.seed });
      }
    }
    if (round && timeLeft > 0 && pcs.some(Boolean)) {
      let last = -1, mineGone = false, by = '';
      for (const q of peers) {
        const f = q.presence.fixed;
        if (q.sameTab || !f || f.id !== round.id || !Array.isArray(f.list)) continue;
        for (const i of f.list) {
          if (Number.isInteger(i) && pcs[i]) {
            pcs[i] = null; last = i; by = peerName(q.presence);
            if (i === activeTicketIdx) mineGone = true;
          }
        }
      }
      if (last >= 0) {
        if (!pcs.some(Boolean)) {
          pcs[last] = 1; score -= 120;
          const keep = room; room = null; completePC(last); room = keep;
          sendPresence({ score });
        } else {
          if (mineGone) enterOfficeMode();
          showToast(`${by} menuntaskan PC ${last + 1}`, 'ok');
          updateHUD();
        }
      }
    }
    renderMultiplayerPanel();
  }
  function updateGhostPeers(now) {
    const live = new Set();
    if (room) {
      for (const q of room.peers()) {
        const d = q.presence;
        if (q.sameTab || q.kind === 'agent' || !round || d.rid !== round.id) continue;
        live.add(q.peer);
        const c = Number.isInteger(d.char) && Characters.LIST[d.char] ? d.char : 0;
        const key = c + peerName(d);
        let g = ghosts.get(q.peer);
        if (!g || g.userData.key !== key) {
          if (g) officeScene.remove(g);
          g = Characters.buildCharacterRig(c);
          const tag = Hardware.makeLabelSprite(peerName(d), '#0f172a', '#14b8a6');
          tag.position.set(0, 2.55, 0);
          g.add(tag);
          g.userData.key = key;
          g.position.set(clampNum(d.x, -6.5, 6.5), 0, clampNum(d.z, -6, 6.5));
          officeScene.add(g);
          ghosts.set(q.peer, g);
        }
        const tx = clampNum(d.x, -6.5, 6.5), tz = clampNum(d.z, -6, 6.5);
        const moving = Math.hypot(tx - g.position.x, tz - g.position.z) > 0.03;
        g.position.x += (tx - g.position.x) * 0.25;
        g.position.z += (tz - g.position.z) * 0.25;
        g.rotation.y = clampNum(d.ry, -7, 7);
        if (g.userData.animate) g.userData.animate(now, moving);
      }
    }
    for (const [k, g] of ghosts) {
      if (!live.has(k)) { officeScene.remove(g); ghosts.delete(k); }
    }
  }
  function renderMultiplayerPanel() {
    const boxEl = $('mp-panel');
    if (!boxEl) return;
    if (!api) { boxEl.hidden = true; return; }
    boxEl.hidden = false;
    if (room) {
      const members = room.peers().filter(q => q.kind !== 'agent').map(q => `<div>${q.sameTab ? '[Anda] ' : ''}${peerName(q.presence)}: ${clampNum(q.presence.score, 0, 1e7)}</div>`).join('');
      boxEl.innerHTML = `<div class="section-label" style="margin-top:0">Room Aktif: ${room.name.slice(3)}</div><div style="font-size:13px;color:var(--muted);margin-bottom:8px">${members}</div><button class="danger" id="btn-mp-leave">Keluar Room</button>`;
      $('btn-mp-leave').onclick = () => {
        if (offPeers) offPeers();
        room.leave().catch(() => {});
        room = null; round = null; offPeers = null;
        updateGhostPeers(performance.now());
        renderMultiplayerPanel();
      };
      return;
    }
    boxEl.innerHTML = `
      <div class="section-label" style="margin-top:0">Main Bareng (Multiplayer Room)</div>
      <div class="mp-row">
        <input id="mp-nick" maxlength="12" placeholder="Nama Anda">
        <input id="mp-code" maxlength="12" placeholder="Kode Room">
        <button id="btn-mp-join">Gabung</button>
      </div>
    `;
    $('btn-mp-join').onclick = async () => {
      const nick = $('mp-nick').value.trim() || 'Teknisi';
      const code = $('mp-code').value.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!code) { showToast('Masukkan kode room lebih dulu', 'warn'); return; }
      try {
        room = await api.join('sd-' + code);
        clearInterval(timerId); round = null;
        sendPresence({ name: nick, char: chosenChar, score: 0, round: null, fixed: null, rid: null });
        offPeers = room.onPeers(syncPeers, () => { room = null; renderMultiplayerPanel(); });
        renderMultiplayerPanel();
        showToast('Terhubung ke room ' + code, 'ok');
      } catch (e) {
        showToast('Gagal bergabung ke room', 'bad');
      }
    };
  }
  (async () => {
    try { api = window.claude ? await window.claude.use('room') : null; } catch (e) { api = null; }
    renderMultiplayerPanel();
  })();

  /* =========================================================================
     8. UNIFIED 60FPS ANIMATION & SIMULATION LOOP
     ========================================================================= */
  let lastFrameTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    if (document.hidden) { lastFrameTime = now; return; }
    const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;

    /* ---------------- WORKBENCH RENDER PATH ---------------- */
    if (mode === 'bench') {
      benchState.yaw += (benchState.targetYaw - benchState.yaw) * Math.min(1, dt * 10);
      benchRig.rotation.y = benchState.yaw;

      const camGoal = fpView ? new THREE.Vector3(0, 3.55, 4.65) : new THREE.Vector3(0, 4.95, 6.05);
      benchCam.position.lerp(camGoal, Math.min(1, dt * 8));
      benchCam.lookAt(0, 0.72, -0.38);

      benchDust.update(now, dt);
      benchFX.update(dt);

      if (benchState.animatedFan) {
        benchState.animatedFan.rotation.z -= dt * 11;
      }

      // Socket magnetic ring guides + RJ45 Activity LED realistic network blinking!
      const activePart = benchState.held || benchState.selectedPart;
      benchState.sockets.forEach(sock => {
        let showGuide = false;
        let color = '#14b8a6';
        if (activePart && (!sock.occupant || sock.occupant === activePart) && socketAcceptsPart(sock, activePart)) {
          showGuide = true;
          color = '#22c55e';
        } else if (benchState.hintPulseTarget && (benchState.hintPulseTarget.socket === sock.id || benchState.hintPulseTarget.target === 'sock_' + sock.id)) {
          showGuide = true;
          color = '#f59e0b';
        }
        if (showGuide) {
          sock.guideMat.color.set(color);
          sock.guideMat.opacity = 0.52 + Math.sin(now / 150) * 0.35;
          sock.guide.scale.setScalar(0.84 + Math.sin(now / 170) * 0.09);
        } else {
          sock.guideMat.opacity = 0;
        }
        // Realistic RJ45 Amber Activity LED blink when connected!
        if (sock.actLed && sock.occupant) {
          const blink = Math.sin(now * 0.032 + sock.group.position.x * 7) > 0.1;
          sock.actLed.material.color.set(blink ? '#f59e0b' : '#451a03');
        }
      });

      benchState.parts.forEach(p => {
        if (p === benchState.selectedPart && !p.installedIn && p !== benchState.held) {
          p.group.position.y = p.homePos.y + 0.24 + Math.sin(now / 210) * 0.05;
        } else if (!p.installedIn && p !== benchState.held) {
          p.group.position.y += (p.homePos.y - p.group.position.y) * 0.2;
        }
      });

      if (benchState.virusMesh && benchState.virusMesh.visible) {
        benchState.virusMesh.rotation.y = now / 620;
        benchState.virusMesh.rotation.x = Math.sin(now / 800) * 0.22;
        benchState.virusMesh.position.y = 2.38 + Math.sin(now / 250) * 0.08;
      }

      // 1st-Person Hand Tracking + Finger Grip Curl!
      if (fpView) {
        const rHand = fpHands[1];
        const gripping = !!benchState.held;
        const goal = gripping
          ? benchState.held.group.position.clone().add(new THREE.Vector3(0.32, 0.16, 0.72))
          : (now < benchState.handUntil && benchState.handReach
              ? benchState.handReach.clone().add(new THREE.Vector3(0.32, 0.16, 0.72))
              : rHand.userData.home);
        rHand.position.lerp(goal, 0.2);
        if (rHand.userData.fingers) {
          const curlGoal = gripping ? 0.55 : 0.08;
          rHand.userData.fingers.rotation.x += (curlGoal - rHand.userData.fingers.rotation.x) * 0.25;
        }
      }

      renderer.render(benchScene, benchCam);
      return;
    }

    /* ---------------- OFFICE RENDER PATH ---------------- */
    officeDust.update(now, dt);
    officeFX.update(dt);

    let firstFaultDesk = null;
    desks.forEach((d, i) => {
      const bad = !!pcs[i];
      d.screen.material = bad ? scrBadMat : scrOkMat;
      d.towerLed.material.color.set(bad ? '#ef4444' : '#22c55e');
      d.mark.visible = bad && mode !== 'menu';
      if (d.mark.visible) {
        if (!firstFaultDesk) firstFaultDesk = d;
        d.mark.rotation.y = now / 400;
        d.mark.position.y = 2.55 + Math.sin(now / 270 + i) * 0.11;
        // Emit subtle overheating smoke & occasional electrical spark from faulty PCs!
        if (now > d.nextWispAt) {
          d.nextWispAt = now + 260 + Math.random() * 340;
          officeFX.emitFaultWisp(d.x + 0.82, 1.72, d.z - 0.10);
        }
      }
    });

    // Dynamic red warning bounce light over active faulty PC
    if (firstFaultDesk && mode !== 'menu') {
      const focusDesk = activeTicketIdx >= 0 && pcs[activeTicketIdx] ? desks[activeTicketIdx] : firstFaultDesk;
      officeLights.alertLight.position.set(focusDesk.x, 2.2, focusDesk.z);
      officeLights.alertLight.intensity = 0.7 + Math.sin(now * 0.008) * 0.45;
    } else {
      officeLights.alertLight.intensity = 0;
    }

    if (mode === 'menu' || mode === 'result') {
      const a = now / 9500;
      officeCam.position.set(Math.sin(a) * 12.2, 9.4, Math.cos(a) * 12.2);
      officeCam.lookAt(0, 0.7, 0);
      techGroup.visible = true;
      if (activeCharRig && activeCharRig.userData.animate) activeCharRig.userData.animate(now, false);
      renderer.render(officeScene, officeCam);
      return;
    }

    if (mode === 'ticket' && activeTicketIdx >= 0) {
      const d = desks[activeTicketIdx];
      officeCam.position.lerp(new THREE.Vector3(d.x + 2.7, 3.45, d.z + 4.25), Math.min(1, dt * 6));
      officeCam.lookAt(d.x + 0.55, 1.32, d.z - 0.1);
      techGroup.visible = true;
      if (activeCharRig && activeCharRig.userData.animate) activeCharRig.userData.animate(now, false);
      renderer.render(officeScene, officeCam);
      return;
    }

    // Active Walking & Proximity Check in Office
    const p = techGroup.position;
    let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    let dz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const chase = !fpView && !!room;

    if (fpView || chase) {
      player.yaw -= dx * 2.4 * dt;
      const fwd = -dz;
      dx = Math.sin(player.yaw) * fwd;
      dz = Math.cos(player.yaw) * fwd;
    }

    if (dx || dz) {
      player.target = null;
    } else if (player.target) {
      dx = player.target.x - p.x;
      dz = player.target.z - p.z;
      if (Math.hypot(dx, dz) < 0.18) {
        const openIdx = player.target.openIdx;
        player.target = null;
        dx = dz = 0;
        if (openIdx >= 0 && pcs[openIdx]) {
          player.lastNear = openIdx;
          openTicketCard(openIdx);
          renderer.render(officeScene, officeCam);
          return;
        }
      }
    }

    const len = Math.hypot(dx, dz);
    const isMoving = len > 0.001;
    if (isMoving) {
      const speed = 6.2;
      p.x = Math.max(-6.4, Math.min(6.4, p.x + (dx / len) * speed * dt));
      p.z = Math.max(-5.8, Math.min(6.4, p.z + (dz / len) * speed * dt));
      techGroup.rotation.y = Math.atan2(dx, dz);
    }

    // Animate articulated arms, legs, knees & head!
    if (activeCharRig && activeCharRig.userData.animate) {
      activeCharRig.userData.animate(now, isMoving);
    }

    let nearIdx = -1;
    for (let i = 0; i < desks.length; i++) {
      if (pcs[i] && Math.hypot(p.x - desks[i].x, p.z - (desks[i].z + 1.45)) < 0.92) {
        nearIdx = i;
        break;
      }
    }

    if ((fpView || chase) && isMoving && player.target) player.yaw = techGroup.rotation.y;
    if (chase) techGroup.rotation.y = player.yaw;
    techGroup.visible = !fpView;

    if (fpView) {
      officeCam.position.set(p.x, 1.82, p.z);
      officeCam.lookAt(p.x + Math.sin(player.yaw), 1.70, p.z + Math.cos(player.yaw));
    } else if (chase) {
      const sx = Math.sin(player.yaw), sz = Math.cos(player.yaw);
      officeCam.position.lerp(new THREE.Vector3(clampNum(p.x - sx * 4.5, -6.7, 6.7), 3.8, clampNum(p.z - sz * 4.5, -6.7, 6.7)), Math.min(1, dt * 8));
      officeCam.lookAt(p.x + sx * 1.5, 1.2, p.z + sz * 1.5);
    } else {
      officeCam.position.lerp(new THREE.Vector3(p.x * 0.22, 12.6, 12.6 + p.z * 0.18), Math.min(1, dt * 6));
      officeCam.lookAt(p.x * 0.18, 0.25, 0.3 + p.z * 0.1);
    }

    if (room && now - player.sentAt > 120) {
      player.sentAt = now;
      sendPresence({
        x: Math.round(p.x * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        ry: Math.round(techGroup.rotation.y * 100) / 100,
        rid: round && round.id
      });
    }
    updateGhostPeers(now);

    renderer.render(officeScene, officeCam);

    if (nearIdx < 0) player.lastNear = -1;
    else if (nearIdx !== player.lastNear) {
      player.lastNear = nearIdx;
      openTicketCard(nearIdx);
    }
  }

  /* =========================================================================
     BOOTSTRAP
     ========================================================================= */
  setCharacter(chosenChar);
  applyQuality();
  onResize();
  showMenuCard();
  requestAnimationFrame(animate);
})();
