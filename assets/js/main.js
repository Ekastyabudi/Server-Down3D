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
    renderer.toneMappingExposure = 0.88;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch (e) {
    $('webgl-error').classList.add('show');
    return;
  }

  $('stage').appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;

  // Generate procedural studio environment reflections once!
  const studioEnv = Environment.createStudioEnvMap(renderer);

  /* =========================================================================
     2. REALISTIC 3D OFFICE SCENE (2 CONNECTED DIVISIONS: IT + CREATIVE/BIZ)
     ========================================================================= */
  const officeScene = new THREE.Scene();
  officeScene.background = new THREE.Color('#0c1322');
  officeScene.fog = new THREE.Fog('#0c1322', 32, 76);
  if (studioEnv) officeScene.environment = studioEnv;

  const officeCam = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 120);
  officeCam.position.set(0, 16.2, 16.8);
  officeCam.lookAt(0, 0, 0.4);

  const officeLights = Environment.setupOfficeLights(officeScene);
  const officeDust = Environment.createAmbientDust(officeScene, 115, { x: 35, y: 3.6, z: 18, size: 0.08 });
  officeDust.points.position.x = 7.0;
  const officeFX = Environment.createFXEmitter(officeScene, 95);
  const baseOfficeChildCount = officeScene.children.length;

  // Two-Floor Architecture Containers (Floor 1: IT + Creative/Biz, Floor 2: Cyber SOC + AI Lab/Direksi)
  const floor1Group = new THREE.Group();
  const floor2Group = new THREE.Group();
  floor2Group.visible = false;
  let activeFloor = 1;
  let buildFloorNum = 1;
  let buildTarget = officeScene;
  const floorColliders = { 1: [], 2: [] };
  const floorWalkMeshes = { 1: [], 2: [] };
  const floorDeskHits = { 1: [], 2: [] };
  const floorLiftHits = { 1: [], 2: [] };
  const floorSideWalls = { 1: [], 2: [] };

  // Expanded Dual-Wing Floor Plan: West IT Wing (-11..+11) + Adjacent East Division (+11..+25)
  const OFFICE_W = 22.0, EAST_W = 14.0, TOTAL_W = OFFICE_W + EAST_W, OFFICE_D = 19.0;
  const OFFICE_MIN_X = -OFFICE_W / 2;           // -11.0
  const OFFICE_MAX_X = OFFICE_W / 2 + EAST_W;   // +25.0
  const OFFICE_CENTER_X = (OFFICE_MIN_X + OFFICE_MAX_X) * 0.5; // +7.0

  // West IT Wing Ceramic Tile Floor
  const floorMaps = Textures.officeFloor();
  floorMaps.map.repeat.set(6, 5);
  floorMaps.bump.repeat.set(6, 5);
  const floorMesh = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      bumpMap: floorMaps.bump,
      bumpScale: 0.015,
      roughness: 0.38,
      metalness: 0.10
    })
  );
  floorMesh.scale.set(OFFICE_W, 0.2, OFFICE_D);
  floorMesh.position.set(0, -0.1, 0);
  floorMesh.receiveShadow = true;
  officeScene.add(floorMesh);

  // Adjacent East Wing Warm Light-Oak Timber Plank Floor
  const oakFloorMaps = Textures.oakPlankFloor();
  const eastFloorMesh = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({
      map: oakFloorMaps.map,
      bumpMap: oakFloorMaps.bump,
      bumpScale: 0.014,
      roughness: 0.44,
      metalness: 0.06
    })
  );
  eastFloorMesh.scale.set(EAST_W, 0.2, OFFICE_D);
  eastFloorMesh.position.set(OFFICE_W / 2 + EAST_W / 2, -0.1, 0);
  eastFloorMesh.receiveShadow = true;
  officeScene.add(eastFloorMesh);

  // Brushed Aluminum Floor Threshold Trim separating IT Wing & East Division
  box(officeScene, 0.18, 0.02, OFFICE_D, M.nickel, OFFICE_W / 2, 0.008, 0);
  floorWalkMeshes[1].push(floorMesh, eastFloorMesh);

  // Outer Architectural Walls, Baseboards, Upper Trim & Structural Pilasters (spanning BOTH wings!)
  const wallMat = pbr('#313e52', 0.04, 0.84);
  const sideWallMat = pbr('#283446', 0.04, 0.86);
  const trimDarkMat = pbr('#182130', 0.28, 0.52);
  box(officeScene, TOTAL_W, 3.35, 0.32, wallMat, OFFICE_CENTER_X, 1.675, -OFFICE_D / 2 - 0.16).receiveShadow = true;
  box(officeScene, TOTAL_W, 0.20, 0.38, trimDarkMat, OFFICE_CENTER_X, 0.10, -OFFICE_D / 2 - 0.13);
  box(officeScene, TOTAL_W, 0.14, 0.38, trimDarkMat, OFFICE_CENTER_X, 3.32, -OFFICE_D / 2 - 0.13);
  const sideWalls = [
    box(officeScene, 0.32, 3.35, OFFICE_D, sideWallMat, OFFICE_MIN_X - 0.16, 1.675, 0),
    box(officeScene, 0.32, 3.35, OFFICE_D, sideWallMat, OFFICE_MAX_X + 0.16, 1.675, 0),
    box(officeScene, TOTAL_W, 3.35, 0.32, sideWallMat, OFFICE_CENTER_X, 1.675, OFFICE_D / 2 + 0.16)
  ];
  sideWalls.forEach(w => (w.visible = false));
  floorSideWalls[1].push(...sideWalls);

  // Architectural Structural Pilasters along Back Wall aligned with Glass Partitions
  [-10.75, -3.4, 3.4, 11.0, 24.75].forEach(cx => {
    box(officeScene, 0.42, 3.35, 0.38, pbr('#243042', 0.14, 0.72), cx, 1.675, -OFFICE_D / 2 + 0.04);
    box(officeScene, 0.06, 2.2, 0.05, new THREE.MeshBasicMaterial({ color: '#e6c28b' }), cx, 1.75, -OFFICE_D / 2 + 0.24);
  });

  // Panoramic City-Skyline Office Windows across BOTH Wings (West IT + East Conference Room)
  const skylineMat = new THREE.MeshBasicMaterial({ map: Textures.windowSkyline() });
  [-7.1, 7.1, 13.7, 22.3].forEach((wx, wIdx) => {
    const winW = wIdx >= 2 ? 3.55 : 4.35;
    box(officeScene, winW, 1.78, 0.12, trimDarkMat, wx, 1.84, -OFFICE_D / 2 + 0.04);
    box(officeScene, winW + 0.14, 0.09, 0.26, pbr('#475569', 0.35, 0.48), wx, 0.94, -OFFICE_D / 2 + 0.10);
    box(officeScene, winW, 0.16, 0.18, trimDarkMat, wx, 2.74, -OFFICE_D / 2 + 0.07);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.22, 1.56), skylineMat);
    pane.position.set(wx, 1.84, -OFFICE_D / 2 + 0.108);
    officeScene.add(pane);
    const mOffsets = wIdx >= 2 ? [-0.95, 0.95] : [-1.35, 0, 1.35];
    mOffsets.forEach(mx => {
      box(officeScene, 0.06, 1.58, 0.08, M.darkMetal, wx + mx, 1.84, -OFFICE_D / 2 + 0.11);
    });
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(winW - 0.3, 4.2),
      new THREE.MeshBasicMaterial({ color: 0xe6cfa8, transparent: true, opacity: 0.025, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(wx, 1.25, -OFFICE_D / 2 + 1.55);
    beam.rotation.x = -0.58;
    officeScene.add(beam);
  });

  // Central Back Wall: Warm Wood-Slat Architectural Feature Panel + Wide NOC Monitor + Wall Clock + AC Unit
  const backWoodSlatMat = pbr('#6e492c', 0.06, 0.60);
  box(officeScene, 6.2, 3.05, 0.05, pbr('#182130', 0.1, 0.85), 0, 1.68, -OFFICE_D / 2 + 0.02);
  for (let s = -2.9; s <= 2.91; s += 0.24) {
    box(officeScene, 0.09, 2.96, 0.08, backWoodSlatMat, s, 1.68, -OFFICE_D / 2 + 0.05);
  }
  // Recessed Wide-Format NOC Wall Monitor
  box(officeScene, 3.92, 1.92, 0.12, M.pvcBlack, 0, 1.72, -OFFICE_D / 2 + 0.11);
  box(officeScene, 3.94, 0.05, 0.13, new THREE.MeshBasicMaterial({ color: '#14b8a6' }), 0, 0.74, -OFFICE_D / 2 + 0.12);
  const nocScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.74, 1.74),
    new THREE.MeshBasicMaterial({ map: Textures.nocDashboard() })
  );
  nocScreen.position.set(0, 1.72, -OFFICE_D / 2 + 0.18);
  officeScene.add(nocScreen);

  // Modern Analog Wall Clock (right of NOC display) & Wall-Mounted AC Split Unit (left of NOC display)
  const clockMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshBasicMaterial({ map: Textures.wallClockTex() })
  );
  clockMesh.position.set(2.55, 2.32, -OFFICE_D / 2 + 0.12);
  officeScene.add(clockMesh);

  const acUnit = new THREE.Group();
  acUnit.position.set(-2.45, 2.86, -OFFICE_D / 2 + 0.22);
  box(acUnit, 1.15, 0.30, 0.28, pbr('#cbd5e1', 0.15, 0.45), 0, 0, 0);
  box(acUnit, 1.02, 0.05, 0.06, M.pvcDark, 0, -0.09, 0.14);
  box(acUnit, 0.06, 0.03, 0.04, new THREE.MeshBasicMaterial({ color: '#22c55e' }), 0.42, 0.04, 0.145);
  officeScene.add(acUnit);

  // Framed Minimalist Wall Art inside Executive Office (Back-Left)
  box(officeScene, 1.24, 0.94, 0.06, trimDarkMat, -9.85, 1.88, -OFFICE_D / 2 + 0.05);
  const execArt = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.82),
    new THREE.MeshBasicMaterial({ map: Textures.wallArtTex(0) })
  );
  execArt.position.set(-9.85, 1.88, -OFFICE_D / 2 + 0.09);
  officeScene.add(execArt);

  // Wall Emergency Fire Extinguisher & Network Patch Box near Data Center Entrance
  box(officeScene, 0.48, 0.62, 0.14, pbr('#991b1b', 0.25, 0.42), 4.25, 1.25, -OFFICE_D / 2 + 0.08);
  box(officeScene, 0.34, 0.44, 0.04, pbr('#ef4444', 0.2, 0.35), 4.25, 1.25, -OFFICE_D / 2 + 0.15);
  box(officeScene, 0.62, 0.44, 0.12, M.darkMetal, 5.25, 1.88, -OFFICE_D / 2 + 0.07);
  box(officeScene, 0.08, 0.05, 0.04, new THREE.MeshBasicMaterial({ color: '#38bdf8' }), 5.42, 1.98, -OFFICE_D / 2 + 0.14);

  // =========================================================================
  // 2D ORIENTED BOUNDING BOX COLLISION SYSTEM (Per-Floor Isolation!)
  // =========================================================================
  function addCollider(x, z, hx, hz, ry = 0, fl = buildFloorNum) {
    floorColliders[fl].push({ x, z, hx, hz, ry, cos: Math.cos(-ry), sin: Math.sin(-ry) });
  }

  function resolveOfficeCollision(pos, radius = 0.46, fl = activeFloor) {
    const list = floorColliders[fl] || floorColliders[1];
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const lx = dx * c.cos - dz * c.sin;
        const lz = dx * c.sin + dz * c.cos;

        const cx = Math.max(-c.hx, Math.min(c.hx, lx));
        const cz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ox = lx - cx;
        let oz = lz - cz;
        const distSq = ox * ox + oz * oz;

        if (distSq < radius * radius) {
          if (distSq < 1e-6) {
            const penX = c.hx - Math.abs(lx);
            const penZ = c.hz - Math.abs(lz);
            if (penX < penZ) ox = (lx >= 0 ? 1 : -1) * (penX + radius);
            else oz = (lz >= 0 ? 1 : -1) * (penZ + radius);
          } else {
            const d = Math.sqrt(distSq);
            const push = (radius - d) / d;
            ox *= push;
            oz *= push;
          }
          const invCos = c.cos, invSin = -c.sin;
          pos.x += ox * invCos - oz * invSin;
          pos.z += ox * invSin + oz * invCos;
        }
      }
      pos.x = Math.max(OFFICE_MIN_X + 0.75, Math.min(OFFICE_MAX_X - 0.75, pos.x));
      pos.z = Math.max(-OFFICE_D / 2 + 0.75, Math.min(OFFICE_D / 2 - 0.75, pos.z));
    }
  }

  // =========================================================================
  // ARCHITECTURAL OFFICE PARTITIONS (Glass Room Dividers & Acoustic Cubicles!)
  // =========================================================================
  const glassPaneMat = pbr('#7dd3fc', 0.15, 0.12, { opacity: 0.26 });
  const acousticMat = pbr('#243347', 0.04, 0.88);
  const frameAlumMat = pbr('#64748b', 0.75, 0.32);
  const woodSlatMat = pbr('#6b462b', 0.06, 0.62);

  function addPartition(x, z, len, ry = 0, style = 'glass') {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    pg.rotation.y = ry;

    if (style === 'glass') {
      // Full-height modern office glass wall with aluminum kickplate & mullions
      box(pg, len, 0.65, 0.10, acousticMat, 0, 0.325, 0);
      box(pg, len, 0.06, 0.12, frameAlumMat, 0, 0.67, 0);
      box(pg, len, 1.50, 0.04, glassPaneMat, 0, 1.45, 0);
      box(pg, len, 0.07, 0.12, frameAlumMat, 0, 2.22, 0);
      const posts = Math.max(2, Math.round(len / 2.2) + 1);
      for (let k = 0; k < posts; k++) {
        const px = -len / 2 + (k / (posts - 1)) * len;
        box(pg, 0.08, 2.25, 0.12, frameAlumMat, px, 1.125, 0);
      }
    } else if (style === 'slat') {
      // Warm architectural wood-slat divider for Front-Office / Reception
      box(pg, len, 0.14, 0.12, M.pvcDark, 0, 0.07, 0);
      box(pg, len, 0.08, 0.12, M.pvcDark, 0, 1.62, 0);
      const count = Math.max(4, Math.floor(len / 0.28));
      for (let s = 0; s < count; s++) {
        const sx = -len / 2 + 0.14 + (s / Math.max(1, count - 1)) * (len - 0.28);
        box(pg, 0.08, 1.50, 0.10, woodSlatMat, sx, 0.86, 0);
      }
    } else {
      // Mid-height acoustic cubicle partition with frosted-glass top strip
      box(pg, len, 1.18, 0.09, acousticMat, 0, 0.59, 0);
      box(pg, len, 0.05, 0.11, frameAlumMat, 0, 1.20, 0);
      box(pg, len, 0.36, 0.035, glassPaneMat, 0, 1.40, 0);
      box(pg, len, 0.04, 0.09, frameAlumMat, 0, 1.60, 0);
      [-len / 2, len / 2].forEach(px => box(pg, 0.08, 1.62, 0.11, frameAlumMat, px, 0.81, 0));
    }

    buildTarget.add(pg);
    addCollider(x, z, len / 2 + 0.06, 0.12, ry, buildFloorNum);
  }

  // 1. Ruang Manajer / Eksekutif (Back-Left Glass Partition with wide open doorway)
  addPartition(-3.4, -7.1, 4.6, Math.PI / 2, 'glass');
  addPartition(-8.5, -3.6, 4.6, 0, 'glass');

  // 2. Ruang Server & Operasional (Back-Right Glass Partition with wide doorway)
  addPartition(3.4, -7.1, 4.6, Math.PI / 2, 'glass');
  addPartition(8.5, -3.6, 4.6, 0, 'glass');

  // 3. Sekat Kubikel Tengah-Kiri (Keuangan & Developer)
  addPartition(-4.8, 0.1, 3.8, Math.PI / 2, 'cubicle');
  addPartition(-7.4, 2.0, 4.2, 0, 'cubicle');

  // 4. Sekat Studio Desain (Tengah-Kanan, dipendekkan agar jalur ke Pintu Divisi Timur 100% lapang!)
  addPartition(4.2, -1.6, 2.4, Math.PI / 2, 'cubicle');

  // 5. Sekat Kayu Modern Front-Office (Kiri saja; sisi kanan dibiarkan terbuka lebar untuk Tangga 3D!)
  addPartition(-3.1, 6.2, 3.2, Math.PI / 2, 'slat');

  // Architectural Room Header Plaques above Glass Partitions
  [
    [-8.5, -3.6, 'RUANG MANAJER', '#f59e0b'],
    [ 8.5, -3.6, 'DATA CENTER',   '#38bdf8']
  ].forEach(([sx, sz, txt, col]) => {
    const sign = Hardware.makeLabelSprite(txt, '#0f172a', col);
    sign.scale.set(1.65, 0.25, 1);
    sign.position.set(sx, 2.52, sz);
    officeScene.add(sign);
  });

  // =========================================================================
  // FLOOR ZONES: WOVEN DEPARTMENT CARPETS, DATA CENTER RAISED FLOOR & TRIM
  // =========================================================================
  function addFloorZone(x, z, w, d, mat, borderHex = null, yOffset = 0) {
    if (borderHex) {
      const border = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.16, d + 0.16), pbr(borderHex, 0.2, 0.7));
      border.rotation.x = -Math.PI / 2;
      border.position.set(x, 0.004 + yOffset, z);
      border.receiveShadow = true;
      buildTarget.add(border);
    }
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(x, 0.008 + yOffset, z);
    zone.receiveShadow = true;
    buildTarget.add(zone);
  }

  // Executive Room Carpet (Back-Left), Data Center Anti-Static Raised Floor (Back-Right)
  addFloorZone(-7.1, -6.5, 6.4, 5.2, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#1e2c3e', '#2a3d54'), roughness: 0.92 }), '#475569');
  addFloorZone( 7.2, -6.5, 6.8, 5.6, new THREE.MeshStandardMaterial({ map: Textures.raisedServerFloor(), roughness: 0.55, metalness: 0.30 }), '#0d9488');
  // Middle Cubicle & Design Studio Carpet Pads + Front Reception Rug
  addFloorZone(-7.8, -0.2, 5.2, 4.3, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#213042', '#2d4057'), roughness: 0.92 }), '#334155');
  addFloorZone( 6.4, -1.6, 4.4, 3.2, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#233140', '#314559'), roughness: 0.92 }), '#334155');
  addFloorZone( 0.0,  5.9, 5.0, 3.8, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#1d2e3d', '#294052'), roughness: 0.92 }), '#0f766e');

  // Subtle Main Corridor Wayfinding Strips
  const corridorTrimMat = pbr('#1e293b', 0.2, 0.65);
  [-3.2, 3.2].forEach(cx => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 11.4), corridorTrimMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(cx, 0.005, 0.2);
    officeScene.add(strip);
  });

  // 3 Illuminated 42U Data Center Server Racks + Overhead Cable Ladder (Back-Right Glass Room)
  const serverRackLeds = [];
  const rackMetalMat = new THREE.MeshStandardMaterial({ map: Textures.brushedMetal('#182130', true), metalness: 0.68, roughness: 0.36 });
  [7.35, 8.70, 10.05].forEach((rx, rIdx) => {
    box(officeScene, 1.12, 2.42, 0.94, rackMetalMat, rx, 1.21, -8.52);
    // Perforated glass front door accent
    box(officeScene, 0.96, 2.18, 0.04, pbr('#0f172a', 0.3, 0.22, { opacity: 0.52 }), rx, 1.21, -8.03);
    for (let u = 0; u < 6; u++) {
      box(officeScene, 0.92, 0.24, 0.05, M.darkMetal, rx, 0.34 + u * 0.34, -8.06);
      const ledMat = new THREE.MeshBasicMaterial({ color: (u + rIdx) % 3 === 0 ? '#38bdf8' : '#22c55e' });
      box(officeScene, 0.08, 0.05, 0.05, ledMat, rx + 0.32, 0.34 + u * 0.34, -8.02);
      serverRackLeds.push({ mat: ledMat, phase: rIdx * 2.1 + u * 1.3 });
    }
    addCollider(rx, -8.52, 0.62, 0.55, 0);
  });
  // Overhead Cable Ladder Tray linking all 3 Server Racks
  box(officeScene, 3.9, 0.06, 0.36, M.darkMetal, 8.70, 2.52, -8.52);

  // Floor 1 Manager Office (Back-Left): Full Executive Credenza, Trophies, Globe, Guest Armchair, Coat Stand & Floor Lamp!
  const credenza = new THREE.Group();
  credenza.position.set(-7.1, 0, -9.05);
  box(credenza, 3.60, 0.80, 0.58, pbr('#3b2416', 0.08, 0.44), 0, 0.40, 0);
  box(credenza, 3.66, 0.05, 0.62, pbr('#5c3a23', 0.10, 0.40), 0, 0.825, 0);
  // Brass cabinet handles & vertical panel grooves
  [-1.2, -0.4, 0.4, 1.2].forEach(hx => {
    box(credenza, 0.03, 0.56, 0.02, pbr('#24150c', 0.05, 0.6), hx, 0.42, 0.295);
    box(credenza, 0.14, 0.025, 0.03, M.gold, hx + 0.18, 0.62, 0.305);
  });
  // Hardcover books, golden trophies, brass desk globe & coffee carafe tray
  ['#0f766e', '#991b1b', '#1e3a8a', '#b45309', '#3f6212'].forEach((bc, bIdx) => {
    box(credenza, 0.10, 0.28 + (bIdx % 2) * 0.05, 0.22, pbr(bc, 0.08, 0.68), -1.48 + bIdx * 0.12, 0.99, -0.04);
  });
  // Personal executive compact laser printer on left side of credenza
  box(credenza, 0.56, 0.28, 0.40, pbr('#1e293b', 0.22, 0.46), -0.52, 0.98, 0);
  box(credenza, 0.38, 0.03, 0.22, pbr('#e2e8f0', 0.05, 0.8), -0.52, 1.13, -0.06);
  // Executive brass globe
  cyl(credenza, 0.10, 0.04, M.gold, 0.45, 0.87, 0);
  cyl(credenza, 0.02, 0.14, M.gold, 0.45, 0.95, 0);
  const f1Globe = new THREE.Mesh(GEO.sph, pbr('#1d4ed8', 0.18, 0.35));
  f1Globe.scale.setScalar(0.14);
  f1Globe.position.set(0.45, 1.11, 0);
  credenza.add(f1Globe);
  // Twin Golden Award Trophies + Brass Serving Tray with Carafe
  cyl(credenza, 0.075, 0.26, M.gold, 1.05, 0.98, -0.06);
  cyl(credenza, 0.055, 0.20, M.gold, 1.25, 0.95, 0.04);
  box(credenza, 0.42, 0.025, 0.28, M.gold, 1.50, 0.86, 0.02);
  cyl(credenza, 0.06, 0.20, pbr('#38bdf8', 0.1, 0.15, { opacity: 0.7 }), 1.44, 0.97, 0.02);
  cyl(credenza, 0.04, 0.09, pbr('#f8fafc', 0.08, 0.4), 1.60, 0.91, 0.05);
  officeScene.add(credenza);
  addCollider(-7.1, -9.05, 1.86, 0.36, 0);

  // Floor 1 Manager Wall KPI Monitor + Framed Corporate Certificate on Back Wall
  box(officeScene, 1.48, 0.92, 0.08, M.pvcBlack, -4.35, 1.88, -OFFICE_D / 2 + 0.07);
  const f1MgrTv = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.80), new THREE.MeshBasicMaterial({ map: Textures.meetingSlideTex() }));
  f1MgrTv.position.set(-4.35, 1.88, -OFFICE_D / 2 + 0.12);
  officeScene.add(f1MgrTv);

  // Floor 1 Manager Guest Leather Armchair + Standing Brass Floor Lamp + Coat Valet
  const f1Guest = new THREE.Group();
  f1Guest.position.set(-4.35, 0, -6.05);
  f1Guest.rotation.y = 1.95;
  const f1Leath = pbr('#2d211b', 0.14, 0.48);
  box(f1Guest, 0.82, 0.32, 0.78, f1Leath, 0, 0.28, 0);
  box(f1Guest, 0.82, 0.52, 0.15, f1Leath, 0, 0.64, -0.31);
  [-0.38, 0.38].forEach(ax => box(f1Guest, 0.12, 0.42, 0.74, f1Leath, ax, 0.40, 0));
  [[-0.34,-0.30],[0.34,-0.30],[-0.34,0.30],[0.34,0.30]].forEach(([lx,lz]) => cyl(f1Guest, 0.025, 0.14, M.gold, lx, 0.07, lz));
  officeScene.add(f1Guest);
  addCollider(-4.35, -6.05, 0.48, 0.48, 1.95);

  // Coat Valet Stand (NE corner of Manager Room) & Warm Floor Lamp (West wall)
  const f1Coat = new THREE.Group();
  f1Coat.position.set(-4.05, 0, -8.75);
  cyl(f1Coat, 0.24, 0.05, pbr('#3b2416', 0.1, 0.45), 0, 0.025, 0);
  cyl(f1Coat, 0.032, 1.72, pbr('#3b2416', 0.1, 0.45), 0, 0.88, 0);
  [0, 1.57, 3.14, 4.71].forEach(a => {
    const hk = cyl(f1Coat, 0.014, 0.22, M.gold, Math.cos(a) * 0.08, 1.66, Math.sin(a) * 0.08);
    hk.rotation.z = -Math.cos(a) * 0.75; hk.rotation.x = Math.sin(a) * 0.75;
  });
  officeScene.add(f1Coat);
  addCollider(-4.05, -8.75, 0.30, 0.30, 0);

  const f1Lamp = new THREE.Group();
  f1Lamp.position.set(-10.25, 0, -5.05);
  cyl(f1Lamp, 0.20, 0.04, M.gold, 0, 0.02, 0);
  cyl(f1Lamp, 0.024, 1.72, M.gold, 0, 0.88, 0);
  cyl(f1Lamp, 0.22, 0.26, pbr('#f5efe6', 0.04, 0.75), 0, 1.78, 0);
  cyl(f1Lamp, 0.14, 0.04, new THREE.MeshBasicMaterial({ color: '#fde68a' }), 0, 1.66, 0);
  officeScene.add(f1Lamp);
  addCollider(-10.25, -5.05, 0.28, 0.28, 0);

  // =========================================================================
  // 5 DETAILED, ZERO-Z-FIGHTING BOTANICAL OFFICE PLANTS (Shared Geometries!)
  // =========================================================================
  function makeLeafGeo(pts) {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) s.quadraticCurveTo(pts[k][0], pts[k][1], pts[k][2], pts[k][3]);
    const g = new THREE.ShapeGeometry(s, 5);
    g.computeVertexNormals();
    return g;
  }

  const PLANT_GEO = {
    // Broad sculpted Monstera / tropical leaf blade
    monstera: makeLeafGeo([
      [0, 0],
      [-0.22, 0.08, -0.24, 0.24],
      [-0.22, 0.42,  0.00, 0.54],
      [ 0.22, 0.42,  0.24, 0.24],
      [ 0.22, 0.08,  0.00, 0.00]
    ]),
    // Upright tapered Sansevieria / Dracaena sword blade
    sword: makeLeafGeo([
      [0, 0],
      [-0.085, 0.22, -0.068, 0.56],
      [-0.042, 0.78,  0.000, 0.94],
      [ 0.042, 0.78,  0.068, 0.56],
      [ 0.085, 0.22,  0.000, 0.00]
    ]),
    // Fiddle-leaf Fig / Ficus broad wavy leaf
    fiddle: makeLeafGeo([
      [0, 0],
      [-0.14, 0.12, -0.11, 0.24],
      [-0.18, 0.38,  0.00, 0.46],
      [ 0.18, 0.38,  0.11, 0.24],
      [ 0.14, 0.12,  0.00, 0.00]
    ]),
    // Slender palm leaflet blade
    palmBlade: makeLeafGeo([
      [0, 0],
      [-0.042, 0.14, -0.032, 0.30],
      [-0.018, 0.42,  0.000, 0.50],
      [ 0.018, 0.42,  0.032, 0.30],
      [ 0.042, 0.14,  0.000, 0.00]
    ]),
    pebble: new THREE.SphereGeometry(0.038, 8, 6)
  };

  function leafMat(hex, rough = 0.46) {
    return new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.04, side: THREE.DoubleSide });
  }
  const PLANT_MATS = {
    soil: pbr('#2a1d13', 0.02, 0.95),
    bark: pbr('#5c3e26', 0.04, 0.86),
    stem: pbr('#2d5a34', 0.05, 0.65),
    pebbleLight: pbr('#cbd5e1', 0.08, 0.62),
    pebbleDark: pbr('#475569', 0.08, 0.68),
    emeraldDark: leafMat('#165434', 0.42),
    emeraldMid:  leafMat('#1f7045', 0.44),
    emeraldLite: leafMat('#2f8f58', 0.46),
    snakeDark:   leafMat('#1d4f32', 0.48),
    snakeEdge:   leafMat('#7ea345', 0.52),
    palmRich:    leafMat('#256d3b', 0.45),
    palmBright:  leafMat('#3a8c4e', 0.48)
  };

  // Helper: Open-ended hollow planter pot + Torus lip + recessed soil + river pebbles (ZERO Z-fighting!)
  function buildCleanPlanter(pg, opts) {
    const { topR = 0.31, botR = 0.24, potH = 0.48, baseY = 0, potHex = '#d6cfc2', rimMat = null, pebbles = 'dark' } = opts;
    const potMat = new THREE.MeshStandardMaterial({ color: potHex, roughness: 0.62, metalness: 0.06, side: THREE.DoubleSide });

    // Open-ended outer tapered wall (NO top cap -> mathematically impossible to Z-fight with soil!)
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, potH, 20, 1, true), potMat);
    wall.position.y = baseY + potH * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    pg.add(wall);

    // Solid bottom base disk at y = baseY + 0.01
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(botR, 20), potMat);
    bottom.rotation.x = Math.PI / 2;
    bottom.position.y = baseY + 0.01;
    pg.add(bottom);

    // Hollow 3D Torus Rim sitting cleanly around the open top edge
    const rim = new THREE.Mesh(new THREE.TorusGeometry(topR, 0.032, 10, 24), rimMat || potMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = baseY + potH;
    rim.castShadow = true;
    pg.add(rim);

    // Recessed soil surface cleanly 4.5cm below the rim (zero coplanar overlap!)
    const soilY = baseY + potH - 0.045;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(topR - 0.016, 20), PLANT_MATS.soil);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = soilY;
    soil.receiveShadow = true;
    pg.add(soil);

    // Natural river pebbles resting cleanly ABOVE the soil
    const pMat = pebbles === 'light' ? PLANT_MATS.pebbleLight : PLANT_MATS.pebbleDark;
    for (let k = 0; k < 7; k++) {
      const a = k * 0.92 + 0.3;
      const rr = (topR - 0.08) * (0.35 + (k % 3) * 0.25);
      const peb = new THREE.Mesh(PLANT_GEO.pebble, pMat);
      peb.position.set(Math.cos(a) * rr, soilY + 0.016, Math.sin(a) * rr);
      peb.scale.set(1.1 + (k % 2) * 0.3, 0.42, 0.85 + (k % 3) * 0.18);
      pg.add(peb);
    }
    return soilY;
  }

  let plantVarietyIdx = 0;
  function addOfficePlant(px, pz, scale = 1.0, withCollider = true, species = -1) {
    const type = species >= 0 ? (species % 5) : (plantVarietyIdx++ % 5);
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    pg.rotation.y = (px * 1.7 + pz * 2.3) % (Math.PI * 2);
    pg.scale.setScalar(scale);

    if (type === 0) {
      // SPECIES 0: MONSTERA DELICIOSA in Mid-Century Wooden-Legged Ceramic Planter
      for (let l = 0; l < 4; l++) {
        const a = l * (Math.PI / 2) + Math.PI / 4;
        const leg = cyl(pg, 0.028, 0.24, PLANT_MATS.bark, Math.cos(a) * 0.22, 0.11, Math.sin(a) * 0.22);
        leg.rotation.z = -Math.cos(a) * 0.18;
        leg.rotation.x =  Math.sin(a) * 0.18;
      }
      const soilY = buildCleanPlanter(pg, { topR: 0.30, botR: 0.26, potH: 0.40, baseY: 0.16, potHex: '#ddd6ca', pebbles: 'dark' });
      // 9 arching stems topped with broad sculpted tropical Monstera leaves
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.22;
        const h = 0.48 + (i % 3) * 0.18;
        const reach = 0.22 + (i % 3) * 0.10;
        const stemGrp = new THREE.Group();
        stemGrp.position.set(0, soilY, 0);
        stemGrp.rotation.y = a;
        const st = cyl(stemGrp, 0.015, h, PLANT_MATS.stem, reach * 0.45, h * 0.48, 0);
        st.rotation.z = -0.35 - (i % 3) * 0.08;
        const lf = new THREE.Mesh(PLANT_GEO.monstera, i % 2 === 0 ? PLANT_MATS.emeraldDark : PLANT_MATS.emeraldMid);
        lf.position.set(reach * 0.92, h * 0.92, 0);
        lf.rotation.set(0.68 + (i % 3) * 0.12, Math.PI / 2, 0.15);
        lf.scale.setScalar(0.82 + (i % 3) * 0.16);
        lf.castShadow = true;
        stemGrp.add(lf);
        pg.add(stemGrp);
      }
    } else if (type === 1) {
      // SPECIES 1: LIDAH MERTUA / SANSEVIERIA (Snake Plant) in Sleek Charcoal Pot + White Pebbles
      const soilY = buildCleanPlanter(pg, { topR: 0.28, botR: 0.25, potH: 0.46, baseY: 0, potHex: '#252e3d', rimMat: M.darkMetal, pebbles: 'light' });
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + (i % 3) * 0.18;
        const rr = i < 4 ? 0.045 : 0.125;
        const blade = new THREE.Mesh(PLANT_GEO.sword, i % 3 === 0 ? PLANT_MATS.snakeEdge : PLANT_MATS.snakeDark);
        blade.position.set(Math.cos(a) * rr, soilY - 0.01, Math.sin(a) * rr);
        blade.rotation.y = a + (i % 2 ? 0.4 : -0.3);
        blade.rotation.z = (i < 4 ? 0.05 : 0.14) * (i % 2 ? 1 : -1);
        blade.rotation.x = (i < 4 ? 0.04 : 0.10);
        const scY = i < 4 ? (0.95 + (i % 2) * 0.18) : (0.68 + (i % 3) * 0.14);
        blade.scale.set(0.95, scY, 1);
        blade.castShadow = true;
        pg.add(blade);
      }
    } else if (type === 2) {
      // SPECIES 2: PALEM KANTOR / ARECA PALM in Classic Terracotta Pot
      const soilY = buildCleanPlanter(pg, { topR: 0.32, botR: 0.22, potH: 0.48, baseY: 0, potHex: '#a8532c', pebbles: 'dark' });
      for (let f = 0; f < 7; f++) {
        const a = (f / 7) * Math.PI * 2 + 0.15;
        const frond = new THREE.Group();
        frond.position.set(0, soilY, 0);
        frond.rotation.y = a;
        const stalkH = 0.72 + (f % 3) * 0.16;
        const stalk = cyl(frond, 0.014, stalkH, PLANT_MATS.stem, 0.14, stalkH * 0.46, 0);
        stalk.rotation.z = -0.34 - (f % 2) * 0.08;
        // 5 paired feather-like palm leaflets fanning along the upper rachis
        for (let pair = 0; pair < 5; pair++) {
          const frac = 0.48 + pair * 0.13;
          const bx = 0.18 + pair * 0.075;
          const by = stalkH * frac + 0.06;
          [-1, 1].forEach(side => {
            const leaf = new THREE.Mesh(PLANT_GEO.palmBlade, pair % 2 ? PLANT_MATS.palmBright : PLANT_MATS.palmRich);
            leaf.position.set(bx, by, side * 0.02);
            leaf.rotation.set(side * 0.72, side * 0.32, -0.58 - pair * 0.12);
            leaf.scale.setScalar(0.85 - pair * 0.08);
            leaf.castShadow = true;
            frond.add(leaf);
          });
        }
        pg.add(frond);
      }
    } else if (type === 3) {
      // SPECIES 3: FIDDLE-LEAF FIG (Ficus Tree) in Executive Dark-Walnut & Brushed Brass Planter
      const soilY = buildCleanPlanter(pg, { topR: 0.31, botR: 0.25, potH: 0.50, baseY: 0, potHex: '#3b2618', rimMat: M.gold, pebbles: 'light' });
      // Sculpted woody trunk + 3 natural angled branches
      cyl(pg, 0.042, 0.62, PLANT_MATS.bark, 0, soilY + 0.30, 0);
      const branches = [[0, 0.56, 0, 0, 0], [0.16, 0.48, 0.10, -0.45, 0.3], [-0.15, 0.44, -0.12, 0.42, -0.35], [0.06, 0.50, -0.16, -0.2, -0.45]];
      branches.forEach(([bx, by, bz, rz, rx], bIdx) => {
        if (bIdx > 0) {
          const br = cyl(pg, 0.022, 0.34, PLANT_MATS.bark, bx * 0.65, soilY + by, bz * 0.65);
          br.rotation.set(rx, 0, rz);
        }
        // Cluster of broad sculpted fiddle-shaped leaves on each branch crown
        for (let k = 0; k < 5; k++) {
          const la = (k / 5) * Math.PI * 2 + bIdx * 0.7;
          const lf = new THREE.Mesh(PLANT_GEO.fiddle, (k + bIdx) % 2 === 0 ? PLANT_MATS.emeraldDark : PLANT_MATS.emeraldLite);
          lf.position.set(bx * 1.15 + Math.cos(la) * 0.08, soilY + by + 0.14 + (k % 2) * 0.10, bz * 1.15 + Math.sin(la) * 0.08);
          lf.rotation.set(0.55 + (k % 3) * 0.16, la, 0.12);
          lf.scale.setScalar(0.84 + (k % 2) * 0.18);
          lf.castShadow = true;
          pg.add(lf);
        }
      });
    } else {
      // SPECIES 4: DRACAENA / BAMBU REJEKI BERTINGKAT in Tapered Sand-Stone Planter
      const soilY = buildCleanPlanter(pg, { topR: 0.29, botR: 0.20, potH: 0.52, baseY: 0, potHex: '#b8aa96', rimMat: pbr('#8a7d6b', 0.1, 0.6), pebbles: 'light' });
      const canes = [[-0.08, -0.05, 0.42], [0.09, 0.02, 0.64], [-0.02, 0.09, 0.84]];
      canes.forEach(([cx, cz, ch], cIdx) => {
        cyl(pg, 0.026, ch, PLANT_MATS.bark, cx, soilY + ch * 0.5, cz);
        // Starburst rosette of 7 pointed Dracaena leaves crowning each cane
        for (let k = 0; k < 7; k++) {
          const la = (k / 7) * Math.PI * 2 + cIdx * 0.5;
          const sp = new THREE.Mesh(PLANT_GEO.palmBlade, k % 2 ? PLANT_MATS.emeraldLite : PLANT_MATS.emeraldMid);
          sp.position.set(cx, soilY + ch - 0.02, cz);
          sp.rotation.set(0.68 + (k % 2) * 0.18, la, 0);
          sp.scale.set(0.95, 0.72 + (k % 2) * 0.14, 1);
          sp.castShadow = true;
          pg.add(sp);
        }
      });
    }

    buildTarget.add(pg);
    if (withCollider) addCollider(px, pz, 0.42 * scale, 0.42 * scale, 0, buildFloorNum);
  }

  addOfficePlant(-10.1, -8.6, 1.05, true);
  addOfficePlant( -2.85, -8.85, 0.86, true);
  addOfficePlant(  2.85, -8.85, 0.86, true);
  addOfficePlant(-10.25,  8.75, 1.00, true);
  addOfficePlant( 10.25,  8.75, 1.00, true);

  // 9 Diverse Office Workstations across the spacious partitioned floor!
  const woodMaps = Textures.workbenchWood();
  const deskFinishes = {
    walnut: new THREE.MeshStandardMaterial({ map: woodMaps.map, bumpMap: woodMaps.bump, bumpScale: 0.012, roughness: 0.48 }),
    oak: pbr('#8a6b48', 0.06, 0.56),
    espresso: pbr('#3b281c', 0.08, 0.44),
    slate: pbr('#2a3547', 0.22, 0.52),
    teak: pbr('#7a4b2a', 0.08, 0.50)
  };
  const kbTopMat = new THREE.MeshStandardMaterial({ map: Textures.keyboardTex(), roughness: 0.45 });
  const okScreenMats = {};
  ['exec', 'finance', 'dev', 'design', 'support', 'video', 'cyber', 'ai'].forEach(r => {
    okScreenMats[r] = new THREE.MeshBasicMaterial({ map: Textures.pcScreenTex(false, r) });
  });
  const badScreenMats = {};
  ['net', 'hw', 'virus', 'sec', 'display', 'print'].forEach(ft => {
    badScreenMats[ft] = new THREE.MeshBasicMaterial({ map: Textures.pcScreenTex(true, ft) });
  });

  // Mini Pantry & Coffee Bar (Left Wall: Espresso Counter + Water Cooler)
  const pantry = new THREE.Group();
  pantry.position.set(-10.25, 0, 3.6);
  // Dark wood pantry counter + espresso machine + stacked cups
  box(pantry, 0.72, 0.92, 1.48, pbr('#2a221d', 0.1, 0.55), 0, 0.46, -0.45);
  box(pantry, 0.76, 0.05, 1.54, pbr('#94a3b8', 0.25, 0.40), 0, 0.94, -0.45);
  box(pantry, 0.42, 0.46, 0.44, M.pvcBlack, -0.06, 1.18, -0.78);
  box(pantry, 0.06, 0.04, 0.06, new THREE.MeshBasicMaterial({ color: '#f59e0b' }), 0.16, 1.32, -0.78);
  cyl(pantry, 0.06, 0.16, pbr('#e2e8f0', 0.05, 0.6), 0.10, 1.04, -0.22);
  cyl(pantry, 0.06, 0.16, pbr('#e2e8f0', 0.05, 0.6), 0.10, 1.04, -0.02);
  // Water cooler beside counter
  box(pantry, 0.56, 1.08, 0.56, pbr('#cbd5e1', 0.15, 0.5), 0, 0.54, 0.72);
  cyl(pantry, 0.21, 0.56, pbr('#38bdf8', 0.1, 0.15, { opacity: 0.72 }), 0, 1.36, 0.72);
  officeScene.add(pantry);
  addCollider(-10.25, 3.6, 0.48, 1.15, 0);

  // Print & Filing Hub (tucked cleanly south-east at z = 5.4, well clear of the East Wing doorway!)
  const printHub = new THREE.Group();
  printHub.position.set(10.20, 0, 5.45);
  box(printHub, 0.72, 1.56, 0.96, M.darkMetal, 0, 0.78, -0.52);
  for (let dr = 0; dr < 3; dr++) box(printHub, 0.05, 0.36, 0.78, M.nickel, -0.36, 0.32 + dr * 0.46, -0.52);
  box(printHub, 0.74, 0.96, 0.80, pbr('#94a3b8', 0.12, 0.52), 0, 0.48, 0.50);
  box(printHub, 0.70, 0.16, 0.76, M.pvcDark, 0, 1.04, 0.50);
  box(printHub, 0.06, 0.14, 0.26, new THREE.MeshBasicMaterial({ color: '#38bdf8' }), -0.37, 0.96, 0.36);
  officeScene.add(printHub);
  addCollider(10.20, 5.45, 0.46, 0.98, 0);

  // Mobile Agile Whiteboard tucked flat against the Data Center glass wall (well north of doorway!)
  const wbGroup = new THREE.Group();
  wbGroup.position.set(9.45, 0, -3.25);
  wbGroup.rotation.y = 0;
  [-0.78, 0.78].forEach(lx => {
    cyl(wbGroup, 0.035, 1.92, M.darkMetal, lx, 0.96, 0);
    box(wbGroup, 0.08, 0.06, 0.42, M.pvcDark, lx, 0.03, 0);
  });
  box(wbGroup, 1.66, 1.14, 0.07, M.darkMetal, 0, 1.48, 0);
  const wbPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.04), new THREE.MeshBasicMaterial({ map: Textures.whiteboardTex() }));
  wbPlane.position.set(0, 1.48, 0.042);
  wbGroup.add(wbPlane);
  officeScene.add(wbGroup);
  addCollider(9.45, -3.25, 0.86, 0.24, 0);

  // Guest Waiting Lounge Sofa (Front-Left corner of IT Wing; SE corner stays open!)
  [[-9.55, 7.25, 0.55, '#1e3a5f']].forEach(([sx, sz, sry, scol]) => {
    const sofa = new THREE.Group();
    sofa.position.set(sx, 0, sz);
    sofa.rotation.y = sry;
    const fabMat = pbr(scol, 0.04, 0.86);
    box(sofa, 1.56, 0.34, 0.74, fabMat, 0, 0.25, 0);
    box(sofa, 1.56, 0.52, 0.16, fabMat, 0, 0.62, -0.29);
    [-0.72, 0.72].forEach(ax => box(sofa, 0.14, 0.46, 0.74, fabMat, ax, 0.38, 0));
    box(sofa, 0.30, 0.26, 0.12, pbr('#d97706', 0.04, 0.88), -0.44, 0.54, -0.14).rotation.z = 0.16;
    [[-0.66, -0.28], [0.66, -0.28], [-0.66, 0.28], [0.66, 0.28]].forEach(([lx, lz]) => {
      cyl(sofa, 0.03, 0.10, M.darkMetal, lx, 0.05, lz);
    });
    officeScene.add(sofa);
    addCollider(sx, sz, 0.84, 0.44, sry);
  });

  // =========================================================================
  // ADJACENT EAST DIVISION WING (x: +11.0 .. +25.0):
  // Glass Corridor Gateway + Executive Conference Room + Creative/Finance Pod + Breakout Lounge
  // =========================================================================

  // 1. Inter-Division Full-Height Glass Wall at x = 11.0 with Wide 4.6-unit Open Passage (z: -2.3..+2.3)
  addPartition(11.0, -5.9, 7.2, Math.PI / 2, 'glass');
  addPartition(11.0,  5.9, 7.2, Math.PI / 2, 'glass');
  // Overhead doorway transom + subtle teal doorway mat (100% open passage, zero obstacles!)
  box(officeScene, 0.14, 0.12, 4.64, frameAlumMat, 11.0, 2.22, 0);
  box(officeScene, 1.45, 0.014, 3.6, pbr('#14b8a6', 0.1, 0.7, { opacity: 0.22 }), 11.0, 0.012, 0);
  const wingSign = Hardware.makeLabelSprite('DIVISI KREATIF & BISNIS', '#0f172a', '#f59e0b');
  wingSign.scale.set(2.15, 0.28, 1);
  wingSign.position.set(11.0, 2.62, 0);
  officeScene.add(wingSign);

  // 2. Executive Glass Conference Room (North-East: x 11.2..24.8, z -9.4..-2.5)
  addPartition(19.6, -2.5, 10.4, 0, 'glass'); // Leaves wide 3.4-unit doorway at x 11.0..14.4
  const confSign = Hardware.makeLabelSprite('RUANG RAPAT EKSEKUTIF', '#0f172a', '#38bdf8');
  confSign.scale.set(1.95, 0.26, 1);
  confSign.position.set(19.6, 2.52, -2.5);
  officeScene.add(confSign);

  // Conference Carpet + Lounge Carpet + Creative Pod Rug
  addFloorZone(18.1, -6.0, 10.6, 5.6, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#222b38', '#2d394a'), roughness: 0.92 }), '#b45309');
  addFloorZone(14.3,  6.8,  5.0, 4.0, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#243430', '#2e443e'), roughness: 0.92 }), '#0f766e');

  // Back-Wall 85" Presentation Smart TV + Soundbar + Warm Credenza inside Conference Room
  box(officeScene, 3.84, 2.04, 0.11, M.pvcBlack, 18.1, 1.82, -OFFICE_D / 2 + 0.11);
  const tvScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.66, 1.86),
    new THREE.MeshBasicMaterial({ map: Textures.meetingSlideTex() })
  );
  tvScreen.position.set(18.1, 1.82, -OFFICE_D / 2 + 0.175);
  officeScene.add(tvScreen);
  box(officeScene, 2.20, 0.14, 0.16, M.pvcDark, 18.1, 0.70, -OFFICE_D / 2 + 0.16); // Soundbar
  // Low walnut credenza beneath TV
  box(officeScene, 3.40, 0.56, 0.52, pbr('#3b281c', 0.08, 0.46), 18.1, 0.28, -9.05);
  addCollider(18.1, -9.05, 1.75, 0.32, 0);

  // Grand Executive Conference Table + 6 Swivel Chairs + Conference Speakerphone + Laptops
  const confGroup = new THREE.Group();
  confGroup.position.set(18.1, 0, -5.9);
  const confTopMat = pbr('#4a3121', 0.10, 0.38);
  const confTop = box(confGroup, 5.40, 0.12, 2.10, confTopMat, 0, 0.88, 0);
  confTop.receiveShadow = true;
  // Architectural twin steel pedestal bases + center brushed cable/power hub
  [-1.65, 1.65].forEach(lx => {
    box(confGroup, 0.16, 0.84, 1.24, M.darkMetal, lx, 0.42, 0);
    box(confGroup, 0.65, 0.06, 1.48, M.darkMetal, lx, 0.03, 0);
  });
  box(confGroup, 1.35, 0.03, 0.28, M.nickel, 0, 0.945, 0); // Recessed conference power hub
  // Polycom Conference Speakerphone Puck in center + 2 open laptops + mugs
  cyl(confGroup, 0.18, 0.05, M.pvcBlack, 0, 0.965, 0);
  cyl(confGroup, 0.05, 0.06, new THREE.MeshBasicMaterial({ color: '#22c55e' }), 0, 0.97, 0);
  [[-1.45, -0.58, 0.12], [1.35, 0.56, Math.PI - 0.18]].forEach(([lx, lz, lry]) => {
    const lap = new THREE.Group();
    lap.position.set(lx, 0.95, lz);
    lap.rotation.y = lry;
    box(lap, 0.42, 0.02, 0.30, M.nickel, 0, 0.01, 0);
    const lid = box(lap, 0.42, 0.28, 0.02, M.nickel, 0, 0.14, -0.14);
    lid.rotation.x = -0.22;
    box(lap, 0.36, 0.22, 0.025, new THREE.MeshBasicMaterial({ color: '#38bdf8' }), 0, 0.14, -0.13).rotation.x = -0.22;
    confGroup.add(lap);
  });
  [-0.95, 0.88, 1.92].forEach((mx, idx) => {
    cyl(confGroup, 0.065, 0.13, pbr(['#e2e8f0', '#d97706', '#0d9488'][idx], 0.12, 0.38), mx, 1.005, idx % 2 ? 0.52 : -0.56);
  });
  // 6 Sleek Executive Conference Chairs (3 North, 3 South)
  const confChairMat = pbr('#1e293b', 0.12, 0.65);
  [-1.65, 0, 1.65].forEach(cx => {
    [-1.28, 1.28].forEach(cz => {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, cz);
      ch.rotation.y = cz < 0 ? 0 : Math.PI;
      box(ch, 0.58, 0.08, 0.54, confChairMat, 0, 0.54, 0);
      box(ch, 0.54, 0.58, 0.07, confChairMat, 0, 0.86, -0.24);
      cyl(ch, 0.04, 0.46, M.nickel, 0, 0.28, 0);
      box(ch, 0.52, 0.04, 0.07, M.pvcBlack, 0, 0.05, 0);
      box(ch, 0.07, 0.04, 0.52, M.pvcBlack, 0, 0.05, 0);
      confGroup.add(ch);
    });
  });
  officeScene.add(confGroup);
  addCollider(18.1, -5.9, 2.85, 1.62, 0);

  // Catering Beverage Sideboard inside East Wall of Conference Room
  const confBar = new THREE.Group();
  confBar.position.set(24.25, 0, -5.9);
  box(confBar, 0.68, 0.88, 2.40, pbr('#3b281c', 0.08, 0.48), 0, 0.44, 0);
  box(confBar, 0.72, 0.05, 2.46, pbr('#cbd5e1', 0.18, 0.42), 0, 0.90, 0);
  cyl(confBar, 0.14, 0.34, M.nickel, 0, 1.09, -0.58); // Coffee urn
  cyl(confBar, 0.12, 0.26, pbr('#38bdf8', 0.1, 0.18, { opacity: 0.7 }), 0, 1.05, 0.12); // Water carafe
  box(confBar, 0.36, 0.12, 0.44, pbr('#f59e0b', 0.08, 0.6), 0, 0.98, 0.72); // Snack tray
  officeScene.add(confBar);
  addCollider(24.25, -5.9, 0.44, 1.28, 0);

  // 3. Acoustic Wood-Slat Divider between Breakout Lounge & Product/Biz Zone (x = 17.5)
  addPartition(17.5, 6.2, 3.6, Math.PI / 2, 'slat');

  // 4. Illuminated Snack & Beverage Vending Machine + Recycling Bin (Far-East Wall, z = 3.2)
  const vending = new THREE.Group();
  vending.position.set(24.25, 0, 3.2);
  box(vending, 0.86, 2.02, 1.18, pbr('#111827', 0.35, 0.42), 0, 1.01, 0);
  const vendFront = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 1.84),
    new THREE.MeshBasicMaterial({ map: Textures.vendingTex() })
  );
  vendFront.rotation.y = -Math.PI / 2;
  vendFront.position.set(-0.44, 1.01, 0);
  vending.add(vendFront);
  // Sleek recycling bin beside vending machine
  box(vending, 0.46, 0.66, 0.42, pbr('#0f766e', 0.15, 0.55), -0.05, 0.33, 0.92);
  box(vending, 0.48, 0.06, 0.44, M.pvcDark, -0.05, 0.68, 0.92);
  officeScene.add(vending);
  addCollider(24.25, 3.2, 0.52, 0.98, 0);

  // 5. Breakout Lounge & Mini Cafe (South-East: L-Sectional Sofa + Round Coffee Table + Arched Floor Lamp)
  const lounge = new THREE.Group();
  lounge.position.set(14.3, 0, 6.8);
  const lSofaMat = pbr('#2d4a3e', 0.04, 0.88);
  // Main back sofa section along south edge
  box(lounge, 2.45, 0.36, 0.80, lSofaMat, -0.35, 0.26, 0.85);
  box(lounge, 2.45, 0.54, 0.18, lSofaMat, -0.35, 0.64, 1.18);
  // L-return chaise section along west edge
  box(lounge, 0.80, 0.36, 1.75, lSofaMat, -1.20, 0.26, -0.15);
  box(lounge, 0.18, 0.54, 1.75, lSofaMat, -1.52, 0.64, -0.15);
  // Accent pillows
  box(lounge, 0.34, 0.28, 0.12, pbr('#d97706', 0.04, 0.88), -0.95, 0.56, 0.95).rotation.z = 0.18;
  box(lounge, 0.34, 0.28, 0.12, pbr('#0ea5e9', 0.04, 0.88),  0.32, 0.56, 0.95).rotation.z = -0.14;
  // Round Walnut Coffee Table + Art Magazine + Ceramic Mug
  cyl(lounge, 0.64, 0.06, pbr('#5c3d28', 0.08, 0.45), 0.35, 0.42, -0.35);
  cyl(lounge, 0.05, 0.40, M.darkMetal, 0.35, 0.20, -0.35);
  cyl(lounge, 0.32, 0.04, M.darkMetal, 0.35, 0.02, -0.35);
  box(lounge, 0.34, 0.025, 0.26, pbr('#e2e8f0', 0.05, 0.7), 0.18, 0.46, -0.42).rotation.y = 0.3;
  cyl(lounge, 0.055, 0.12, pbr('#f59e0b', 0.12, 0.35), 0.56, 0.51, -0.22);
  // Standing Arched Floor Reading Lamp in Lounge Corner
  cyl(lounge, 0.22, 0.05, M.darkMetal, -1.95, 0.025, 1.35);
  cyl(lounge, 0.028, 1.95, M.nickel, -1.95, 1.00, 1.35);
  const archTop = cyl(lounge, 0.025, 0.72, M.nickel, -1.68, 1.92, 1.15);
  archTop.rotation.z = -0.82; archTop.rotation.x = -0.35;
  cyl(lounge, 0.20, 0.22, pbr('#1e293b', 0.18, 0.48), -1.38, 1.80, 0.98);
  cyl(lounge, 0.15, 0.04, new THREE.MeshBasicMaterial({ color: '#fde68a' }), -1.38, 1.70, 0.98);
  officeScene.add(lounge);
  addCollider(13.95, 7.65, 1.35, 0.48, 0);
  addCollider(13.10, 6.65, 0.48, 0.95, 0);
  addCollider(14.65, 6.45, 0.70, 0.70, 0);

  // Additional Lush Potted Plants framing the East Wing Corners
  addOfficePlant(11.85, -8.65, 0.96, true);
  addOfficePlant(24.15, -8.65, 1.02, true);
  addOfficePlant(24.15,  8.65, 1.05, true);

  // Move all Floor 1 architectural geometry cleanly into floor1Group!
  while (officeScene.children.length > baseOfficeChildCount) {
    floor1Group.add(officeScene.children[baseOfficeChildCount]);
  }
  officeScene.add(floor1Group);
  officeScene.add(floor2Group);

  // Real 3D Architectural Glass & Oak Staircase (Wide open entrance at x: 3.7, z: 6.35 -> walk right in!)
  const STAIR = { cx: 3.7, minX: 2.82, maxX: 4.58, entryZ: 6.35, endZ: 8.65 };

  function buildStaircase3D(parentGroup, floorNum) {
    const sg = new THREE.Group();
    sg.position.set(STAIR.cx, 0, 0);
    const goingUp = (floorNum === 1);
    const accentHex = goingUp ? '#14b8a6' : '#38bdf8';
    const treadMat = pbr('#7a5638', 0.08, 0.50);
    const steelMat = pbr('#1e293b', 0.65, 0.36);

    // Wide welcoming threshold floor strip at stair entry (z = 6.28)
    box(sg, 1.82, 0.025, 0.18, new THREE.MeshBasicMaterial({ color: accentHex }), 0, 0.015, 6.28);

    // 10 Real 3D Floating Oak Steps (wide 1.72u treads so walking in is effortless!)
    const stepCount = 10;
    for (let s = 0; s < stepCount; s++) {
      const sz = 6.52 + s * 0.235;
      const sy = goingUp ? (0.14 + s * 0.215) : (-0.12 - s * 0.195);
      box(sg, 1.72, 0.07, 0.26, treadMat, 0, sy, sz);
      box(sg, 1.70, 0.018, 0.03, M.nickel, 0, sy + 0.038, sz - 0.11);
      box(sg, 0.18, 0.18, 0.24, steelMat, 0, sy - 0.10, sz + 0.02);
    }

    if (goingUp) {
      box(sg, 1.92, 0.12, 0.62, treadMat, 0, 2.24, 9.02);
      [-0.82, 0.82].forEach(rx => {
        const str = box(sg, 0.08, 0.18, 3.15, steelMat, rx, 1.05, 7.65);
        str.rotation.x = -0.68;
      });
    } else {
      box(sg, 1.82, 0.03, 2.82, pbr('#070b14', 0.1, 0.9), 0, 0.014, 7.86);
    }

    // Transparent Glass Balustrades + Brushed Steel Handrails on Left, Right & Back
    [-0.95, 0.95].forEach(rx => {
      if (goingUp) {
        const rail = box(sg, 0.06, 0.06, 3.15, M.nickel, rx, 2.02, 7.65);
        rail.rotation.x = -0.68;
        const gl = box(sg, 0.035, 0.92, 2.95, glassPaneMat, rx, 1.52, 7.65);
        gl.rotation.x = -0.68;
        box(sg, 0.07, 1.05, 0.07, M.nickel, rx, 0.52, 6.48);
        box(sg, 0.07, 1.05, 0.07, M.nickel, rx, 2.75, 9.15);
      } else {
        box(sg, 0.06, 0.06, 2.85, M.nickel, rx, 1.05, 7.85);
        box(sg, 0.035, 0.94, 2.80, glassPaneMat, rx, 0.54, 7.85);
        [6.48, 7.85, 9.24].forEach(pz => box(sg, 0.07, 1.08, 0.07, M.nickel, rx, 0.54, pz));
      }
    });
    box(sg, 1.98, 0.06, 0.06, M.nickel, 0, goingUp ? 3.22 : 1.05, 9.24);
    box(sg, 1.92, 0.94, 0.035, glassPaneMat, 0, goingUp ? 2.72 : 0.54, 9.24);

    const sign = Hardware.makeLabelSprite(goingUp ? 'TANGGA LT. 2' : 'TANGGA LT. 1', '#0f172a', accentHex);
    sign.scale.set(1.42, 0.23, 1);
    sign.position.set(0, goingUp ? 2.95 : 1.62, 8.95);
    sg.add(sign);

    const stairHit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
    stairHit.scale.set(2.10, 2.8, 3.0);
    stairHit.position.set(0, 1.1, 7.85);
    stairHit.userData.isStair = true;
    sg.add(stairHit);
    floorLiftHits[floorNum].push(stairHit);

    parentGroup.add(sg);
    // Side railing colliders start slightly past z = 6.72 for a wide, snag-free stair mouth!
    addCollider(STAIR.cx - 1.06, 8.00, 0.08, 1.24, 0, floorNum);
    addCollider(STAIR.cx + 1.06, 8.00, 0.08, 1.24, 0, floorNum);
    addCollider(STAIR.cx, 9.32, 1.10, 0.08, 0, floorNum);
  }
  buildStaircase3D(floor1Group, 1);

  // =========================================================================
  // LANTAI 2 (FLOOR 2) - COMPLETELY DIFFERENT ARCHITECTURAL LAYOUT FROM FLOOR 1!
  // Zones:
  //   NW (-11..-2, -9..0): Divisi Developer (Agile Open Pod)
  //   SW (-11..-2,  1..9): Divisi UI/UX (Creative Gallery Loft)
  //   NC ( -1..10, -9..0): Divisi Cyber Security (SOC War-Room)
  //   CE ( 11..17, -9..3): Ruang Khusus Supervisor (Glass Office)
  //   SE ( 11..17,  4..9): Mini Lounge & Coffee Corner Lt. 2
  //   FE ( 18..25, -9..9): Ruang Khusus Manager Lt. 2 (Grand Executive Suite)
  // =========================================================================
  buildFloorNum = 2;
  buildTarget = floor2Group;

  // Floor 2 Distinct Floor Materials: West Obsidian Tech Grid + East Ivory Marble
  const cyberMaps = Textures.cyberFloor();
  const f2WestFloor = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({ map: cyberMaps.map, bumpMap: cyberMaps.bump, bumpScale: 0.015, roughness: 0.34, metalness: 0.22 })
  );
  f2WestFloor.scale.set(OFFICE_W, 0.2, OFFICE_D);
  f2WestFloor.position.set(0, -0.1, 0);
  f2WestFloor.receiveShadow = true;
  floor2Group.add(f2WestFloor);

  const marbleMaps = Textures.marbleFloor();
  const f2EastFloor = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({ map: marbleMaps.map, bumpMap: marbleMaps.bump, bumpScale: 0.012, roughness: 0.32, metalness: 0.14 })
  );
  f2EastFloor.scale.set(EAST_W, 0.2, OFFICE_D);
  f2EastFloor.position.set(OFFICE_W / 2 + EAST_W / 2, -0.1, 0);
  f2EastFloor.receiveShadow = true;
  floor2Group.add(f2EastFloor);
  box(floor2Group, 0.18, 0.02, OFFICE_D, M.gold, OFFICE_W / 2, 0.008, 0);
  floorWalkMeshes[2].push(f2WestFloor, f2EastFloor);

  // Floor 2 Walls & High-Altitude Night Metropolis Skyline Windows
  const f2WallWestMat = pbr('#151d2e', 0.08, 0.78);
  const f2WallEastMat = pbr('#2e333c', 0.06, 0.80);
  box(floor2Group, OFFICE_W, 3.35, 0.32, f2WallWestMat, 0, 1.675, -OFFICE_D / 2 - 0.16).receiveShadow = true;
  box(floor2Group, EAST_W,   3.35, 0.32, f2WallEastMat, OFFICE_W / 2 + EAST_W / 2, 1.675, -OFFICE_D / 2 - 0.16).receiveShadow = true;
  box(floor2Group, TOTAL_W, 0.20, 0.38, trimDarkMat, OFFICE_CENTER_X, 0.10, -OFFICE_D / 2 - 0.13);
  box(floor2Group, TOTAL_W, 0.14, 0.38, trimDarkMat, OFFICE_CENTER_X, 3.32, -OFFICE_D / 2 - 0.13);
  const f2SideWalls = [
    box(floor2Group, 0.32, 3.35, OFFICE_D, f2WallWestMat, OFFICE_MIN_X - 0.16, 1.675, 0),
    box(floor2Group, 0.32, 3.35, OFFICE_D, f2WallEastMat, OFFICE_MAX_X + 0.16, 1.675, 0),
    box(floor2Group, TOTAL_W, 3.35, 0.32, f2WallWestMat, OFFICE_CENTER_X, 1.675, OFFICE_D / 2 + 0.16)
  ];
  f2SideWalls.forEach(w => (w.visible = false));
  floorSideWalls[2].push(...f2SideWalls);

  // Pilasters aligned to Floor 2's unique room grid (-10.75, -1.8, 10.6, 18.0, 24.75)
  [[-10.75, '#38bdf8'], [-1.8, '#22d3ee'], [10.6, '#f59e0b'], [18.0, '#fbbf24'], [24.75, '#fbbf24']].forEach(([cx, col]) => {
    box(floor2Group, 0.42, 3.35, 0.38, pbr('#121a29', 0.22, 0.65), cx, 1.675, -OFFICE_D / 2 + 0.04);
    box(floor2Group, 0.06, 2.35, 0.05, new THREE.MeshBasicMaterial({ color: col }), cx, 1.75, -OFFICE_D / 2 + 0.24);
  });

  // High-Altitude Night Metropolis Skyline Windows placed uniquely for Floor 2 rooms
  const nightWinMat = new THREE.MeshBasicMaterial({ map: Textures.nightSkyline() });
  [[-6.3, 4.2], [14.3, 3.8], [21.4, 4.6]].forEach(([wx, winW]) => {
    box(floor2Group, winW, 1.78, 0.12, trimDarkMat, wx, 1.84, -OFFICE_D / 2 + 0.04);
    box(floor2Group, winW + 0.14, 0.09, 0.26, pbr('#334155', 0.4, 0.44), wx, 0.94, -OFFICE_D / 2 + 0.10);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.22, 1.56), nightWinMat);
    pane.position.set(wx, 1.84, -OFFICE_D / 2 + 0.108);
    floor2Group.add(pane);
    [-1.15, 1.15].forEach(mx => box(floor2Group, 0.06, 1.58, 0.08, M.darkMetal, wx + mx, 1.84, -OFFICE_D / 2 + 0.11));
  });

  // SOC Global Threat Wall Display in North-Center War-Room (x = 3.4)
  box(floor2Group, 4.30, 2.08, 0.12, M.pvcBlack, 3.4, 1.78, -OFFICE_D / 2 + 0.11);
  box(floor2Group, 4.32, 0.05, 0.13, new THREE.MeshBasicMaterial({ color: '#22d3ee' }), 3.4, 0.72, -OFFICE_D / 2 + 0.12);
  const socWallScr = new THREE.Mesh(new THREE.PlaneGeometry(4.12, 1.90), new THREE.MeshBasicMaterial({ map: Textures.socMapTex() }));
  socWallScr.position.set(3.4, 1.78, -OFFICE_D / 2 + 0.18);
  floor2Group.add(socWallScr);

  // Unique Floor 2 Partitions (Completely different layout from Floor 1!)
  // 1. Wood-slat gallery divider between Developer Loft (NW) & UI/UX Studio (SW)
  addPartition(-6.8, 0.35, 6.2, 0, 'slat');
  // 2. Glass wall separating Developer Loft (NW) from Cyber SOC War-Room (North-Center)
  addPartition(-1.8, -5.8, 7.2, Math.PI / 2, 'glass');
  // 3. Glass wall separating Cyber SOC (West) from Supervisor Office & East Wing (x = 10.8)
  addPartition(10.8, -5.6, 7.6, Math.PI / 2, 'glass');
  addPartition(10.8,  6.1, 6.8, Math.PI / 2, 'glass'); // Wide 4.5-unit open walkway at z = -1.8..+2.7
  // 4. Dedicated Glass Supervisor Room south divider (x: 13.8..18.0, z = 2.6, open entrance x: 10.8..13.8)
  addPartition(15.9, 2.6, 4.2, 0, 'glass');
  // 5. Grand Manager Suite Glass Enclosure along x = 18.0 (wide open doorway z = -1.6..+2.2)
  addPartition(18.0, -5.5, 7.8, Math.PI / 2, 'glass');
  addPartition(18.0,  5.8, 7.2, Math.PI / 2, 'glass');
  box(floor2Group, 0.14, 0.12, 3.85, M.gold, 18.0, 2.22, 0.3);

  // Crisp Floor 2 Division Plaques
  [
    [-6.5, -1.5, 'DIVISI DEVELOPER', '#38bdf8'],
    [-6.8,  0.35,'STUDIO UI/UX',     '#fb923c'],
    [ 3.6, -1.8, 'CYBER SECURITY',   '#22d3ee'],
    [15.6,  2.6, 'RUANG SUPERVISOR', '#f59e0b'],
    [18.0,  0.3, 'RUANG MANAGER',    '#fbbf24']
  ].forEach(([sx, sz, txt, col]) => {
    const sp = Hardware.makeLabelSprite(txt, '#09101d', col);
    sp.scale.set(1.75, 0.25, 1);
    sp.position.set(sx, 2.52, sz);
    floor2Group.add(sp);
  });

  // Distinct Floor 2 Zone Carpets (Different colors & geometry from Floor 1!)
  addFloorZone(-6.5, -5.2, 8.0, 7.4, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#172334', '#213148'), roughness: 0.90 }), '#38bdf8');
  addFloorZone(-6.7,  5.0, 7.6, 7.4, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#2b2628', '#3c3437'), roughness: 0.90 }), '#fb923c');
  addFloorZone( 4.4, -5.2, 11.4, 7.4, new THREE.MeshStandardMaterial({ map: Textures.raisedServerFloor(), roughness: 0.50, metalness: 0.35 }), '#22d3ee');
  addFloorZone(14.5, -3.5, 6.2, 10.6, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#242b38', '#30394a'), roughness: 0.90 }), '#f59e0b');
  addFloorZone(21.4, -0.2, 6.2, 17.2, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#17362b', '#20493b'), roughness: 0.90 }), '#fbbf24');

  // Developer Zone (NW): Agile Sprint Whiteboard along Far-West Wall
  const devWb = new THREE.Group();
  devWb.position.set(-10.2, 0, -5.2);
  devWb.rotation.y = Math.PI / 2;
  [-0.85, 0.85].forEach(lx => cyl(devWb, 0.035, 1.92, M.darkMetal, lx, 0.96, 0));
  box(devWb, 1.82, 1.18, 0.07, M.darkMetal, 0, 1.48, 0);
  const devWbPl = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.08), new THREE.MeshBasicMaterial({ map: Textures.whiteboardTex() }));
  devWbPl.position.set(0, 1.48, 0.042);
  devWb.add(devWbPl);
  floor2Group.add(devWb);
  addCollider(-10.2, -5.2, 0.32, 0.96, 0, 2);

  // UI/UX Gallery Zone (SW): Framed Inspiration Wall Art + Color Swatch Easel + Beanbag Lounge
  const uxWall = new THREE.Group();
  uxWall.position.set(-10.25, 0, 5.2);
  uxWall.rotation.y = Math.PI / 2;
  box(uxWall, 1.65, 1.18, 0.08, trimDarkMat, 0, 1.56, 0);
  const uxArtPl = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.04), new THREE.MeshBasicMaterial({ map: Textures.wallArtTex(1) }));
  uxArtPl.position.set(0, 1.56, 0.05);
  uxWall.add(uxArtPl);
  floor2Group.add(uxWall);
  addCollider(-10.25, 5.2, 0.30, 0.88, 0, 2);
  // Colorful UI/UX studio pouf stools near gallery edge
  [[-3.4, 7.6, '#ea580c'], [-3.4, 6.2, '#7e22ce']].forEach(([bx, bz, bcol]) => {
    cyl(floor2Group, 0.38, 0.42, pbr(bcol, 0.05, 0.88), bx, 0.21, bz);
    addCollider(bx, bz, 0.42, 0.42, 0, 2);
  });

  // Cyber Security SOC Zone (North-Center): 2 Illuminated Cloud Vault Server Racks tucked at NE corner of SOC
  [7.8, 9.2].forEach((rx, rIdx) => {
    box(floor2Group, 1.14, 2.46, 0.96, rackMetalMat, rx, 1.23, -8.50);
    box(floor2Group, 0.96, 2.20, 0.04, pbr('#0284c7', 0.3, 0.2, { opacity: 0.35 }), rx, 1.23, -8.00);
    for (let u = 0; u < 6; u++) {
      const ledMat = new THREE.MeshBasicMaterial({ color: u % 2 ? '#22d3ee' : '#f59e0b' });
      box(floor2Group, 0.14, 0.045, 0.05, ledMat, rx + 0.26, 0.38 + u * 0.34, -7.99);
      serverRackLeds.push({ mat: ledMat, phase: 4.5 + rIdx * 1.9 + u * 1.1 });
    }
    addCollider(rx, -8.50, 0.64, 0.56, 0, 2);
  });

  // Supervisor Room (Center-East): Credenza & Bookshelf against Back Wall
  const spvShelf = new THREE.Group();
  spvShelf.position.set(14.5, 0, -8.95);
  box(spvShelf, 2.8, 0.82, 0.56, pbr('#2d2520', 0.1, 0.5), 0, 0.41, 0);
  box(spvShelf, 2.84, 0.05, 0.58, pbr('#4a3c32', 0.1, 0.45), 0, 0.84, 0);
  floor2Group.add(spvShelf);
  addCollider(14.5, -8.95, 1.45, 0.34, 0, 2);

  // South-Center-East Mini Lounge & Coffee Corner outside Supervisor/Manager Rooms
  const f2Lounge = new THREE.Group();
  f2Lounge.position.set(14.5, 0, 6.7);
  const emMat = pbr('#14533c', 0.06, 0.82);
  [[-1.1, 0.55, 0.5], [1.1, 0.55, -0.5]].forEach(([ax, az, ary]) => {
    const ch = new THREE.Group();
    ch.position.set(ax, 0, az);
    ch.rotation.y = ary;
    box(ch, 0.90, 0.34, 0.84, emMat, 0, 0.26, 0);
    box(ch, 0.90, 0.52, 0.16, emMat, 0, 0.62, 0.34);
    [-0.41, 0.41].forEach(lx => box(ch, 0.12, 0.44, 0.80, emMat, lx, 0.38, 0));
    box(ch, 0.28, 0.24, 0.10, pbr('#fbbf24', 0.06, 0.85), 0, 0.54, 0.20);
    f2Lounge.add(ch);
  });
  cyl(f2Lounge, 0.60, 0.05, pbr('#e5e0d5', 0.12, 0.30), 0, 0.44, -0.45);
  cyl(f2Lounge, 0.05, 0.42, M.gold, 0, 0.21, -0.45);
  floor2Group.add(f2Lounge);
  addCollider(13.4, 7.25, 0.54, 0.52, 0.5, 2);
  addCollider(15.6, 7.25, 0.54, 0.52, -0.5, 2);
  addCollider(14.5, 6.25, 0.66, 0.66, 0, 2);

  // =========================================================================
  // GRAND EXECUTIVE MANAGER SUITE (FLOOR 2 FAR-EAST: x 18.0..25.0, z -9.5..+9.5)
  // Ultra-complete executive suite: Wood-Slat Cove Wall, North Credenza & Printer,
  // Backlit Mahogany Library, Mini-Bar & Glass Fridge, 65" KPI Smart TV,
  // Art Gallery Wall, Coat Stand, VIP Leather Sofa + Armchair + 2-Tier Marble Table + Arched Brass Lamp!
  // =========================================================================

  // 1. Luxury Back-Wall Wood-Slat Accent Panel + Warm Brass Cove Strip framing the Manager Skyline Window
  const mgrSlatMat = pbr('#593822', 0.08, 0.52);
  for (let sx = 18.45; sx <= 24.55; sx += 0.24) {
    if (sx > 19.0 && sx < 23.8) continue; // Keep panoramic night window clear
    box(floor2Group, 0.09, 2.95, 0.08, mgrSlatMat, sx, 1.68, -OFFICE_D / 2 + 0.05);
  }
  box(floor2Group, 6.2, 0.05, 0.08, new THREE.MeshBasicMaterial({ color: '#fbbf24' }), 21.4, 3.16, -OFFICE_D / 2 + 0.08);

  // 2. North Executive Credenza, Personal Laser Printer, Trophies & Brass Globe (z = -9.0)
  const mgrCred = new THREE.Group();
  mgrCred.position.set(21.4, 0, -9.0);
  box(mgrCred, 3.85, 0.80, 0.58, pbr('#3b2416', 0.08, 0.44), 0, 0.40, 0);
  box(mgrCred, 3.92, 0.05, 0.62, pbr('#e5dfd5', 0.12, 0.30), 0, 0.825, 0); // Ivory marble top!
  [-1.35, -0.45, 0.45, 1.35].forEach(hx => {
    box(mgrCred, 0.025, 0.56, 0.02, pbr('#1f120b', 0.05, 0.6), hx, 0.42, 0.295);
    box(mgrCred, 0.16, 0.025, 0.03, M.gold, hx + 0.20, 0.62, 0.305);
  });
  // Compact Executive Printer/Scanner on left
  box(mgrCred, 0.62, 0.30, 0.42, pbr('#1e293b', 0.25, 0.45), -1.35, 0.99, 0);
  box(mgrCred, 0.42, 0.03, 0.24, pbr('#f1f5f9', 0.05, 0.8), -1.35, 1.15, -0.06);
  // Leather Document Trays & Stacked Executive Reports in center
  box(mgrCred, 0.44, 0.06, 0.34, pbr('#1c1917', 0.1, 0.6), -0.35, 0.88, 0);
  box(mgrCred, 0.38, 0.04, 0.28, pbr('#f8fafc', 0.05, 0.8), -0.35, 0.93, 0);
  box(mgrCred, 0.44, 0.06, 0.34, pbr('#1c1917', 0.1, 0.6),  0.18, 0.88, 0);
  // Golden Executive Globe & Championship Trophies on right
  cyl(mgrCred, 0.11, 0.04, M.gold, 0.88, 0.87, 0);
  cyl(mgrCred, 0.02, 0.14, M.gold, 0.88, 0.95, 0);
  const mgrGlobe = new THREE.Mesh(GEO.sph, pbr('#0f766e', 0.20, 0.32));
  mgrGlobe.scale.setScalar(0.15);
  mgrGlobe.position.set(0.88, 1.12, 0);
  mgrCred.add(mgrGlobe);
  cyl(mgrCred, 0.08, 0.30, M.gold, 1.42, 1.00, -0.06);
  cyl(mgrCred, 0.06, 0.22, M.gold, 1.66, 0.96, 0.05);
  floor2Group.add(mgrCred);
  addCollider(21.4, -9.0, 1.98, 0.36, 0, 2);

  // Executive Suit / Coat Valet Stand (NW corner of Manager Suite)
  const mgrCoat = new THREE.Group();
  mgrCoat.position.set(18.75, 0, -7.45);
  cyl(mgrCoat, 0.24, 0.05, pbr('#3b2416', 0.1, 0.45), 0, 0.025, 0);
  cyl(mgrCoat, 0.032, 1.78, pbr('#3b2416', 0.1, 0.45), 0, 0.90, 0);
  [0, 1.57, 3.14, 4.71].forEach(a => {
    const hk = cyl(mgrCoat, 0.015, 0.24, M.gold, Math.cos(a) * 0.08, 1.72, Math.sin(a) * 0.08);
    hk.rotation.z = -Math.cos(a) * 0.72; hk.rotation.x = Math.sin(a) * 0.72;
  });
  floor2Group.add(mgrCoat);
  addCollider(18.75, -7.45, 0.30, 0.30, 0, 2);

  // 3. Backlit Floor-to-Ceiling Mahogany Library & Display Showcase (East Wall, z = -4.6)
  const mgrShelf = new THREE.Group();
  mgrShelf.position.set(24.25, 0, -4.6);
  box(mgrShelf, 0.64, 2.38, 3.10, pbr('#362013', 0.10, 0.44), 0, 1.19, 0);
  // Brushed brass vertical frame stiles
  [-1.50, 0, 1.50].forEach(sz => box(mgrShelf, 0.04, 2.34, 0.06, M.gold, -0.32, 1.19, sz));
  const bookCols = ['#065f46', '#991b1b', '#1e3a8a', '#b45309', '#4c1d95', '#0f766e'];
  for (let sh = 0; sh < 4; sh++) {
    const sy = 0.42 + sh * 0.54;
    box(mgrShelf, 0.60, 0.05, 2.98, M.gold, -0.03, sy, 0);
    // Warm hidden LED under-shelf glow bar
    box(mgrShelf, 0.04, 0.02, 2.84, new THREE.MeshBasicMaterial({ color: '#fde68a' }), -0.26, sy + 0.47, 0);
    // Rich rows of hardcover books + decorative trophies/sculptures
    for (let b = 0; b < 5; b++) {
      box(mgrShelf, 0.28, 0.28 + ((b + sh) % 2) * 0.06, 0.11, pbr(bookCols[(b + sh * 2) % bookCols.length], 0.08, 0.68), -0.10, sy + 0.18, -1.25 + b * 0.13 + (sh % 2) * 1.45);
    }
    // Decorative brass vase or glass award on opposite half of shelf
    if (sh % 2 === 0) cyl(mgrShelf, 0.08, 0.26, M.gold, -0.08, sy + 0.16, 0.72);
    else box(mgrShelf, 0.26, 0.30, 0.36, pbr('#1e293b', 0.2, 0.5), -0.10, sy + 0.18, -0.78);
  }
  floor2Group.add(mgrShelf);
  addCollider(24.25, -4.6, 0.42, 1.60, 0, 2);

  // 4. Private Executive Mini-Bar, Glass Wine/Drink Fridge & Espresso Station (East Wall, z = 0.2)
  const mgrBar = new THREE.Group();
  mgrBar.position.set(24.25, 0, 0.2);
  box(mgrBar, 0.74, 0.94, 2.25, pbr('#2b1a10', 0.10, 0.46), 0, 0.47, 0);
  box(mgrBar, 0.78, 0.06, 2.32, pbr('#e5dfd5', 0.14, 0.28), 0, 0.97, 0); // Marble counter
  // Built-in illuminated glass-front mini-fridge on south half
  box(mgrBar, 0.04, 0.76, 0.84, pbr('#38bdf8', 0.15, 0.12, { opacity: 0.38 }), -0.37, 0.46, 0.56);
  box(mgrBar, 0.05, 0.04, 0.76, new THREE.MeshBasicMaterial({ color: '#bae6fd' }), -0.34, 0.80, 0.56);
  [-0.20, 0.04, 0.28].forEach((bz, idx) => {
    cyl(mgrBar, 0.05, 0.24, pbr(['#16a34a', '#0284c7', '#d97706'][idx], 0.2, 0.25), -0.22, 0.32, 0.56 + bz);
  });
  // Chrome Espresso Machine + Porcelain Cups + Crystal Decanter on marble top
  box(mgrBar, 0.44, 0.46, 0.46, M.nickel, -0.04, 1.23, -0.62);
  box(mgrBar, 0.06, 0.18, 0.36, M.pvcBlack, -0.26, 1.32, -0.62);
  box(mgrBar, 0.05, 0.03, 0.05, new THREE.MeshBasicMaterial({ color: '#f59e0b' }), -0.27, 1.39, -0.70);
  cyl(mgrBar, 0.055, 0.11, pbr('#f8fafc', 0.08, 0.35), -0.10, 1.05, -0.06);
  cyl(mgrBar, 0.055, 0.11, pbr('#f8fafc', 0.08, 0.35), -0.10, 1.05,  0.14);
  cyl(mgrBar, 0.08, 0.26, pbr('#e0f2fe', 0.1, 0.12, { opacity: 0.75 }), -0.05, 1.13, 0.62);
  // 2 Framed Modern Gallery Artworks above Mini-Bar on East Wall
  [-0.58, 0.58].forEach((az, aIdx) => {
    box(mgrBar, 0.06, 0.78, 0.96, M.gold, 0.36, 1.92, az);
    const artM = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.68), new THREE.MeshBasicMaterial({ map: Textures.wallArtTex(aIdx) }));
    artM.rotation.y = -Math.PI / 2;
    artM.position.set(0.32, 1.92, az);
    mgrBar.add(artM);
  });
  floor2Group.add(mgrBar);
  addCollider(24.25, 0.2, 0.46, 1.20, 0, 2);

  // 5. 65" Executive Wall Smart TV + Soundbar + Media Console facing VIP Lounge (East Wall, z = 4.6)
  const mgrMedia = new THREE.Group();
  mgrMedia.position.set(24.35, 0, 4.6);
  box(mgrMedia, 0.54, 0.54, 2.45, pbr('#362013', 0.1, 0.45), 0, 0.27, 0);
  box(mgrMedia, 0.56, 0.04, 2.50, M.gold, 0, 0.55, 0);
  box(mgrMedia, 0.12, 1.48, 2.48, M.pvcBlack, 0.18, 1.62, 0);
  const mgrTvScr = new THREE.Mesh(new THREE.PlaneGeometry(2.34, 1.34), new THREE.MeshBasicMaterial({ map: Textures.aiClusterTex() }));
  mgrTvScr.rotation.y = -Math.PI / 2;
  mgrTvScr.position.set(0.11, 1.62, 0);
  mgrMedia.add(mgrTvScr);
  box(mgrMedia, 0.14, 0.10, 1.45, M.pvcDark, 0.14, 0.78, 0); // Soundbar
  floor2Group.add(mgrMedia);
  addCollider(24.35, 4.6, 0.36, 1.30, 0, 2);

  // 6. VIP Executive 1-on-1 Lounge (South Half): Raised Layered Rug (yOffset 0.012 -> ZERO Z-fighting!)
  addFloorZone(21.4, 5.7, 4.9, 5.2, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#2c2824', '#3a342e'), roughness: 0.90 }), '#fbbf24', 0.012);

  const mgrLounge = new THREE.Group();
  mgrLounge.position.set(21.4, 0, 5.6);
  const leatherMat = pbr('#2e1f18', 0.16, 0.44);
  const velvetEm = pbr('#0f5132', 0.05, 0.85);
  const velvetGold = pbr('#d97706', 0.05, 0.85);

  // Tufted 3-Seater Leather Sofa along south end (local z = +2.15)
  box(mgrLounge, 2.55, 0.36, 0.88, leatherMat, 0, 0.28, 2.10);
  box(mgrLounge, 2.55, 0.56, 0.20, leatherMat, 0, 0.66, 2.46);
  [-1.22, 1.22].forEach(ax => box(mgrLounge, 0.18, 0.48, 0.88, leatherMat, ax, 0.40, 2.10));
  [[-1.12, 1.74], [1.12, 1.74], [-1.12, 2.46], [1.12, 2.46]].forEach(([lx, lz]) => cyl(mgrLounge, 0.03, 0.12, M.gold, lx, 0.06, lz));
  // Velvet throw pillows on leather sofa
  box(mgrLounge, 0.36, 0.30, 0.12, velvetEm, -0.82, 0.60, 2.26).rotation.z = 0.16;
  box(mgrLounge, 0.36, 0.30, 0.12, velvetGold, 0.82, 0.60, 2.26).rotation.z = -0.14;

  // Matching Executive Leather Armchair angled on west side (local x = -2.15, z = -0.25)
  const mgrArm = new THREE.Group();
  mgrArm.position.set(-2.05, 0, -0.25);
  mgrArm.rotation.y = 1.05;
  box(mgrArm, 0.96, 0.34, 0.88, leatherMat, 0, 0.28, 0);
  box(mgrArm, 0.96, 0.54, 0.18, leatherMat, 0, 0.64, -0.35);
  [-0.44, 0.44].forEach(ax => box(mgrArm, 0.14, 0.46, 0.84, leatherMat, ax, 0.40, 0));
  box(mgrArm, 0.30, 0.26, 0.11, velvetEm, 0, 0.56, -0.20).rotation.z = -0.10;
  mgrLounge.add(mgrArm);

  // Two-Tier Ivory Marble & Brushed-Brass Coffee Table with Serving Tray, Coffee Pot, Cups & Leather Portfolio!
  box(mgrLounge, 1.62, 0.05, 0.86, pbr('#ece6dc', 0.14, 0.26), 0, 0.44, -0.15); // Upper marble top
  box(mgrLounge, 1.48, 0.035, 0.72, pbr('#3b2416', 0.10, 0.45), 0, 0.18, -0.15); // Lower walnut shelf
  [[-0.74, -0.52], [0.74, -0.52], [-0.74, 0.22], [0.74, 0.22]].forEach(([lx, lz]) => cyl(mgrLounge, 0.028, 0.43, M.gold, lx, 0.215, lz));
  // Brass serving tray + silver coffee pot + 2 porcelain cups + open leather folder
  box(mgrLounge, 0.48, 0.02, 0.34, M.gold, -0.38, 0.475, -0.15);
  cyl(mgrLounge, 0.065, 0.18, M.nickel, -0.48, 0.57, -0.18);
  cyl(mgrLounge, 0.042, 0.08, pbr('#f8fafc', 0.08, 0.35), -0.26, 0.52, -0.08);
  cyl(mgrLounge, 0.042, 0.08, pbr('#f8fafc', 0.08, 0.35), -0.26, 0.52, -0.24);
  box(mgrLounge, 0.42, 0.028, 0.30, pbr('#1c1917', 0.12, 0.55), 0.36, 0.48, -0.12).rotation.y = -0.22;
  box(mgrLounge, 0.36, 0.032, 0.24, pbr('#f8fafc', 0.05, 0.8), 0.36, 0.485, -0.12).rotation.y = -0.22;

  // Tall Arched Brushed-Brass Reading Lamp in SE Sofa Corner
  cyl(mgrLounge, 0.24, 0.05, M.gold, 2.05, 0.025, 2.45);
  cyl(mgrLounge, 0.026, 2.05, M.gold, 2.05, 1.04, 2.45);
  const archBrass = cyl(mgrLounge, 0.022, 0.82, M.gold, 1.72, 2.00, 2.25);
  archBrass.rotation.z = 0.82; archBrass.rotation.x = 0.35;
  cyl(mgrLounge, 0.22, 0.20, pbr('#1c1917', 0.2, 0.45), 1.38, 1.86, 2.06);
  cyl(mgrLounge, 0.16, 0.04, new THREE.MeshBasicMaterial({ color: '#fde68a' }), 1.38, 1.77, 2.06);

  floor2Group.add(mgrLounge);
  addCollider(21.4, 7.70, 1.32, 0.50, 0, 2);
  addCollider(19.35, 5.35, 0.54, 0.52, 1.05, 2);
  addCollider(21.4, 5.45, 0.88, 0.48, 0, 2);
  addCollider(23.45, 8.05, 0.28, 0.28, 0, 2);

  // Lush Executive Plants (Fiddle-Leaf Fig in brass planter + Monstera + Palm) & Descending 3D Staircase
  addOfficePlant(-10.1, -8.6, 0.96, true, 0);
  addOfficePlant(-10.1,  8.6, 1.00, true, 2);
  addOfficePlant( 11.6, -8.6, 0.88, true, 1);
  addOfficePlant( 18.8, -8.6, 0.96, true, 3);
  addOfficePlant( 24.1,  8.6, 1.08, true, 3);
  buildStaircase3D(floor2Group, 2);

  // Restore buildTarget defaults
  buildFloorNum = 1;
  buildTarget = floor1Group;

  // 20 Workstations across BOTH Floors with Varied Random Computer Setups (desktop, dual_desktop, laptop_only, laptop_dock)!
  const OFFICE_LAYOUT = [
    // ===== LANTAI 1 - SAYAP BARAT: DIVISI IT & INFRASTRUKTUR (PC 1 - 9) =====
    // Manager Lt.1 (Pak Hendra) faces SOUTH-EAST directly toward the glass doorway (frontStand: true)!
    { floor: 1, divGroup: 'it',       setup: 'laptop_dock',  frontStand: true, screenRole: 'exec',    screenRole2: 'finance', x: -7.4, z: -6.7, ry: Math.PI - 0.28, w: 2.85, d: 1.38, finish: 'espresso', style: 'l_exec',           prop: 'lamp' },
    { floor: 1, divGroup: 'it',       setup: 'laptop_only',  screenRole: 'finance', screenRole2: 'exec',    x:  0.0, z: -6.6, ry: 0.0,   w: 2.40, d: 1.24, finish: 'oak',      style: 'classic_drawer',   prop: 'folders' },
    { floor: 1, divGroup: 'it',       setup: 'dual_desktop', screenRole: 'dev',     screenRole2: 'cyber',   x:  6.3, z: -6.3, ry: -0.35, w: 2.75, d: 1.34, finish: 'slate',    style: 'u_ops',            prop: 'tablet' },
    { floor: 1, divGroup: 'creative', setup: 'laptop_only',  screenRole: 'design',  screenRole2: 'video',   x: -7.4, z: -0.2, ry: 1.57,  w: 2.45, d: 1.26, finish: 'walnut',   style: 'pod_glass',        prop: 'folders' },
    { floor: 1, divGroup: 'it',       setup: 'dual_desktop', screenRole: 'dev',     screenRole2: 'ai',      x: -1.4, z: -0.2, ry: 0.0,   w: 2.65, d: 1.30, finish: 'slate',    style: 'standing_shelf',   prop: 'mug' },
    { floor: 1, divGroup: 'creative', setup: 'laptop_dock',  screenRole: 'design',  screenRole2: 'exec',    x:  6.4, z: -1.8, ry: 0.0,   w: 2.55, d: 1.28, finish: 'oak',      style: 'creative_trestle', prop: 'plant' },
    { floor: 1, divGroup: 'creative', setup: 'desktop',      screenRole: 'finance', screenRole2: 'support', x: -6.8, z:  5.8, ry: 0.32,  w: 2.35, d: 1.24, finish: 'teak',     style: 'classic_drawer',   prop: 'printer' },
    { floor: 1, divGroup: 'it',       setup: 'laptop_only',  screenRole: 'support', screenRole2: 'exec',    x: -0.2, z:  5.9, ry: 0.0,   w: 2.50, d: 1.26, finish: 'walnut',   style: 'pod_glass',        prop: 'mug' },
    { floor: 1, divGroup: 'it',       setup: 'dual_desktop', screenRole: 'support', screenRole2: 'cyber',   x:  7.5, z:  5.9, ry: -0.20, w: 2.60, d: 1.30, finish: 'slate',    style: 'counter_cs',       prop: 'notes' },
    // ===== LANTAI 1 - SAYAP TIMUR: DIVISI KREATIF & BISNIS (PC 10 - 12) =====
    { floor: 1, divGroup: 'creative', setup: 'dual_desktop', screenRole: 'video',   screenRole2: 'design',  x: 14.8, z:  0.9, ry: 0.0,   w: 2.75, d: 1.32, finish: 'walnut',   style: 'standing_shelf',   prop: 'studio_audio' },
    { floor: 1, divGroup: 'creative', setup: 'laptop_dock',  screenRole: 'finance', screenRole2: 'exec',    x: 20.6, z:  0.4, ry: -0.32, w: 2.55, d: 1.28, finish: 'oak',      style: 'classic_drawer',   prop: 'folders' },
    { floor: 1, divGroup: 'creative', setup: 'laptop_only',  screenRole: 'exec',    screenRole2: 'support', x: 20.6, z:  6.0, ry: -0.38, w: 2.60, d: 1.30, finish: 'teak',     style: 'creative_trestle', prop: 'tablet' },
    // ===== LANTAI 2 - DIVISI DEVELOPER (NW Agile Cluster: PC 13 - 14) =====
    { floor: 2, divGroup: 'it',       setup: 'dual_desktop', screenRole: 'dev',     screenRole2: 'cyber',   x: -6.2, z: -6.8, ry: 0.12,  w: 2.75, d: 1.32, finish: 'slate',    style: 'standing_shelf',   prop: 'mug' },
    { floor: 2, divGroup: 'it',       setup: 'laptop_dock',  screenRole: 'dev',     screenRole2: 'ai',      x: -5.8, z: -2.4, ry: Math.PI - 0.12, w: 2.65, d: 1.30, finish: 'walnut', style: 'pod_glass', prop: 'tablet' },
    // ===== LANTAI 2 - DIVISI UI/UX (SW Creative Gallery: PC 15 - 16) =====
    { floor: 2, divGroup: 'creative', setup: 'laptop_only',  screenRole: 'design',  screenRole2: 'video',   x: -7.2, z:  3.2, ry: 0.48,  w: 2.55, d: 1.28, finish: 'oak',      style: 'creative_trestle', prop: 'plant' },
    { floor: 2, divGroup: 'creative', setup: 'laptop_dock',  screenRole: 'design',  screenRole2: 'video',   x: -6.8, z:  7.2, ry: 0.22,  w: 2.60, d: 1.30, finish: 'teak',     style: 'classic_drawer',   prop: 'studio_audio' },
    // ===== LANTAI 2 - DIVISI CYBER SECURITY (North-Center SOC War-Room: PC 17 - 18) =====
    { floor: 2, divGroup: 'cyber',    setup: 'dual_desktop', screenRole: 'cyber',   screenRole2: 'dev',     x:  1.4, z: -5.2, ry: 0.24,  w: 2.80, d: 1.35, finish: 'slate',    style: 'u_ops',            prop: 'tablet' },
    { floor: 2, divGroup: 'cyber',    setup: 'laptop_dock',  screenRole: 'cyber',   screenRole2: 'exec',    x:  6.2, z: -4.6, ry: -0.28, w: 2.65, d: 1.30, finish: 'espresso', style: 'pod_glass',        prop: 'mug' },
    // ===== LANTAI 2 - RUANG SUPERVISOR KHUSUS (Center-East: PC 19, faces south doorway!) =====
    { floor: 2, divGroup: 'rnd',      setup: 'laptop_dock',  frontStand: true, screenRole: 'exec',    screenRole2: 'support', x: 14.5, z: -5.4, ry: Math.PI + 0.14, w: 2.65, d: 1.30, finish: 'walnut',   style: 'classic_drawer',   prop: 'folders' },
    // ===== LANTAI 2 - RUANG MANAGER KHUSUS (Far-East Suite: PC 20, faces west doorway & lounge!) =====
    { floor: 2, divGroup: 'rnd',      setup: 'laptop_dock',  frontStand: true, screenRole: 'exec',    screenRole2: 'finance', x: 21.3, z: -5.5, ry: Math.PI + 0.34, w: 2.90, d: 1.38, finish: 'espresso', style: 'l_exec',           prop: 'lamp' }
  ];

  const desks = [];

  OFFICE_LAYOUT.forEach((cfg, i) => {
    const fl = cfg.floor || 1;
    const floorGrp = fl === 2 ? floor2Group : floor1Group;
    const workerMeta = Characters.OFFICE_WORKERS[i];
    const g = new THREE.Group();
    g.position.set(cfg.x, 0, cfg.z);
    g.rotation.y = cfg.ry;

    const topMat = deskFinishes[cfg.finish] || deskFinishes.walnut;

    // Contact shadow plane
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.w + 0.6, cfg.d + 0.9),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.012, 0.24);
    g.add(sh);

    // Desk Tabletop + 7 Distinct Desk Silhouettes!
    const top = box(g, cfg.w, 0.11, cfg.d, topMat, 0, 0.88, 0);
    top.receiveShadow = true;

    if (cfg.style === 'l_exec') {
      // Grand Executive L-Desk with Return Wing, Brass Inlay Modesty Panel, Drawer Pedestal, Nameplate & Pen Cup!
      const wing = box(g, 1.05, 0.11, 1.50, topMat, -cfg.w * 0.5 - 0.36, 0.88, 0.42);
      wing.receiveShadow = true;
      box(g, 0.10, 0.86, 1.32, M.darkMetal, -cfg.w * 0.5 - 0.80, 0.43, 0.42);
      box(g, cfg.w - 0.2, 0.56, 0.06, topMat, 0, 0.52, -cfg.d * 0.45);
      box(g, cfg.w - 0.24, 0.04, 0.075, M.gold, 0, 0.78, -cfg.d * 0.45); // Brushed brass trim bar
      box(g, 0.56, 0.84, cfg.d - 0.16, M.pvcDark, cfg.w * 0.36, 0.42, 0);
      [0.22, 0.46, 0.68].forEach(dy => box(g, 0.20, 0.025, 0.04, M.gold, cfg.w * 0.36, dy, cfg.d * 0.43));
      // Executive brass nameplate + pen holder cup + ring binder stack on L-wing
      box(g, 0.38, 0.09, 0.06, M.gold, 0.45, 0.975, -cfg.d * 0.38);
      cyl(g, 0.048, 0.12, pbr('#1c1917', 0.15, 0.45), -cfg.w * 0.5 - 0.18, 0.99, 0.72);
      box(g, 0.34, 0.06, 0.42, pbr('#065f46', 0.08, 0.65), -cfg.w * 0.5 - 0.38, 0.96, 0.84);
      box(g, 0.32, 0.05, 0.40, pbr('#991b1b', 0.08, 0.65), -cfg.w * 0.5 - 0.36, 1.015, 0.82).rotation.y = 0.14;
      const wingOff = new THREE.Vector3(-cfg.w * 0.5 - 0.36, 0, 0.42).applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.ry);
      addCollider(cfg.x + wingOff.x, cfg.z + wingOff.z, 0.62, 0.82, cfg.ry, fl);
    } else if (cfg.style === 'u_ops') {
      // Wrap-Around U-Corner Tech/Ops Station with Two Side Wings
      box(g, 0.65, 0.10, 1.15, topMat, -cfg.w * 0.5 + 0.18, 0.88, 0.55);
      box(g, 0.65, 0.10, 1.15, topMat, cfg.w * 0.5 - 0.18, 0.88, 0.55);
      box(g, 0.10, 0.86, cfg.d - 0.16, M.darkMetal, -cfg.w * 0.45, 0.43, 0.2);
      box(g, 0.10, 0.86, cfg.d - 0.16, M.darkMetal, cfg.w * 0.45, 0.43, 0.2);
    } else if (cfg.style === 'creative_trestle') {
      // Minimalist A-Frame Trestle Drafting Table (angled wooden legs + crossbar)
      [-cfg.w * 0.40, cfg.w * 0.40].forEach(lx => {
        const legF = box(g, 0.09, 0.90, 0.09, topMat, lx, 0.44, 0.38); legF.rotation.x = -0.18;
        const legB = box(g, 0.09, 0.90, 0.09, topMat, lx, 0.44, -0.38); legB.rotation.x = 0.18;
        box(g, 0.07, 0.06, 0.85, M.darkMetal, lx, 0.30, 0);
      });
    } else if (cfg.style === 'standing_shelf') {
      // Industrial Tech Desk with Overhead Steel Shelf Rack
      box(g, 0.08, 1.72, 0.08, M.darkMetal, -cfg.w * 0.46, 0.86, -cfg.d * 0.44);
      box(g, 0.08, 1.72, 0.08, M.darkMetal, cfg.w * 0.46, 0.86, -cfg.d * 0.44);
      box(g, 0.08, 0.86, 0.08, M.darkMetal, -cfg.w * 0.46, 0.43, cfg.d * 0.44);
      box(g, 0.08, 0.86, 0.08, M.darkMetal, cfg.w * 0.46, 0.43, cfg.d * 0.44);
      box(g, cfg.w, 0.06, 0.34, topMat, 0, 1.72, -cfg.d * 0.38); // Overhead shelf
      // Books/boxes on overhead shelf
      box(g, 0.38, 0.22, 0.24, pbr('#0f766e', 0.1, 0.6), -0.65, 1.86, -cfg.d * 0.38);
      box(g, 0.26, 0.26, 0.22, pbr('#b45309', 0.1, 0.6), -0.25, 1.88, -cfg.d * 0.38);
    } else if (cfg.style === 'counter_cs') {
      // Stepped CS Reception Counter with Raised Front Transaction Shelf!
      box(g, cfg.w, 0.86, 0.10, pbr('#1e293b', 0.15, 0.6), 0, 0.43, -cfg.d * 0.48);
      box(g, cfg.w + 0.08, 0.34, 0.10, pbr('#0f766e', 0.2, 0.5), 0, 1.04, -cfg.d * 0.48);
      box(g, cfg.w + 0.10, 0.07, 0.36, topMat, 0, 1.24, -cfg.d * 0.42); // Countertop ledge
      box(g, 0.10, 0.86, cfg.d - 0.16, M.darkMetal, -cfg.w * 0.45, 0.43, 0);
      box(g, 0.10, 0.86, cfg.d - 0.16, M.darkMetal, cfg.w * 0.45, 0.43, 0);
    } else if (cfg.style === 'pod_glass') {
      // Modern Coworking Desk with Frosted-Glass Back Privacy Screen
      box(g, 0.10, 0.86, cfg.d - 0.16, M.darkMetal, -cfg.w * 0.44, 0.43, 0);
      box(g, 0.10, 0.86, cfg.d - 0.16, M.darkMetal, cfg.w * 0.44, 0.43, 0);
      box(g, cfg.w - 0.06, 0.48, 0.04, glassPaneMat, 0, 1.18, -cfg.d * 0.48);
      box(g, cfg.w - 0.04, 0.04, 0.06, frameAlumMat, 0, 1.43, -cfg.d * 0.48);
    } else {
      // Classic Oak Workstation with 3-Drawer Rolling Pedestal
      box(g, 0.10, 0.86, cfg.d - 0.16, M.darkMetal, -cfg.w * 0.44, 0.43, 0);
      box(g, 0.52, 0.82, cfg.d - 0.18, M.pvcDark, cfg.w * 0.35, 0.41, 0);
      for (let dIdx = 0; dIdx < 3; dIdx++) {
        box(g, 0.44, 0.03, 0.04, M.nickel, cfg.w * 0.35, 0.22 + dIdx * 0.24, cfg.d * 0.42);
      }
    }

    // Realistic Varied Computer Setup: 'desktop' | 'dual_desktop' | 'laptop_only' | 'laptop_dock'
    const setup = cfg.setup || 'desktop';
    const okMat = okScreenMats[cfg.screenRole] || okScreenMats.dev;
    const okMat2 = okScreenMats[cfg.screenRole2] || okScreenMats.exec;
    let screen = null;
    let towerLed = null;

    function buildLaptopOnDesk(lx, ly, lz, lry, scrMat, scale = 1.0) {
      const lg = new THREE.Group();
      lg.position.set(lx, ly, lz);
      lg.rotation.y = lry;
      lg.scale.setScalar(scale);
      const bodyMat = pbr('#94a3b8', 0.65, 0.30);
      // Slim aluminum base + chiclet keyboard deck + trackpad
      box(lg, 0.56, 0.024, 0.38, bodyMat, 0, 0.012, 0);
      box(lg, 0.48, 0.008, 0.18, kbTopMat, 0, 0.026, -0.04);
      box(lg, 0.16, 0.006, 0.10, pbr('#64748b', 0.45, 0.35), 0, 0.025, 0.11);
      // Status power LED on side rim
      const led = box(lg, 0.045, 0.016, 0.018, new THREE.MeshBasicMaterial({ color: '#22c55e' }), 0.23, 0.016, 0.188);
      // Angled thin-bezel aluminum lid + glowing LCD display
      const lid = new THREE.Group();
      lid.position.set(0, 0.024, -0.185);
      lid.rotation.x = -0.24;
      box(lid, 0.56, 0.37, 0.018, bodyMat, 0, 0.185, 0);
      box(lid, 0.53, 0.34, 0.012, M.pvcBlack, 0, 0.185, 0.006);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.31), scrMat);
      scr.position.set(0, 0.185, 0.014);
      lid.add(scr);
      lg.add(lid);
      g.add(lg);
      return { screen: scr, led };
    }

    // Extended Desk Pad
    box(g, 1.46, 0.010, 0.48, pbr('#141e2e', 0.06, 0.85), -0.08, 0.942, 0.27);

    if (setup === 'laptop_only') {
      // Sleek Standalone Laptop on Ergonomic Riser Stand + Wireless Mouse (NO PC Tower!)
      box(g, 0.42, 0.05, 0.30, M.darkMetal, -0.16, 0.96, 0.16);
      const lap = buildLaptopOnDesk(-0.16, 0.985, 0.19, 0.0, okMat, 1.18);
      screen = lap.screen;
      towerLed = lap.led;
      box(g, 0.26, 0.012, 0.24, pbr('#0f766e', 0.05, 0.8), 0.34, 0.948, 0.28);
      const mouse = new THREE.Mesh(GEO.sph, M.pvcDark);
      mouse.scale.set(0.058, 0.038, 0.09);
      mouse.position.set(0.34, 0.966, 0.28);
      g.add(mouse);
    } else if (setup === 'laptop_dock') {
      // Modern Docked Laptop on Side + Wide External IPS Monitor + Wireless Keyboard/Mouse (NO PC Tower!)
      box(g, 1.24, 0.74, 0.07, M.pvcBlack, -0.06, 1.48, -0.24);
      cyl(g, 0.05, 0.26, M.darkMetal, -0.06, 1.04, -0.26);
      box(g, 0.40, 0.03, 0.26, M.darkMetal, -0.06, 0.95, -0.24);
      screen = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.64), okMat);
      screen.position.set(-0.06, 1.48, -0.20);
      g.add(screen);
      // Open docked laptop angled neatly on the right side of the desk
      const lap = buildLaptopOnDesk(cfg.w * 0.30, 0.945, 0.04, -0.45, okMat2, 0.98);
      towerLed = lap.led;
      // Wireless keyboard & mouse positioned right under employee's typing hands
      box(g, 0.78, 0.032, 0.26, kbTopMat, -0.14, 0.956, 0.31);
      box(g, 0.24, 0.012, 0.22, pbr('#0f766e', 0.05, 0.8), 0.34, 0.948, 0.31);
      const mouse = new THREE.Mesh(GEO.sph, M.pvcDark);
      mouse.scale.set(0.056, 0.036, 0.088);
      mouse.position.set(0.34, 0.965, 0.31);
      g.add(mouse);
    } else {
      // Desktop / Dual-Desktop Setup with ATX Mid-Tower PC
      const towerX = cfg.w * 0.34;
      box(g, 0.36, 0.76, 0.68, M.pvcBlack, towerX, 1.32, -0.10);
      towerLed = box(g, 0.08, 0.04, 0.03, new THREE.MeshBasicMaterial({ color: '#22c55e' }), towerX, 1.60, 0.245);

      box(g, 1.16, 0.74, 0.08, M.pvcBlack, -0.18, 1.48, -0.24);
      cyl(g, 0.05, 0.26, M.darkMetal, -0.18, 1.04, -0.26);
      box(g, 0.40, 0.03, 0.26, M.darkMetal, -0.18, 0.95, -0.24);
      screen = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.64), okMat);
      screen.position.set(-0.18, 1.48, -0.195);
      g.add(screen);

      if (setup === 'dual_desktop') {
        const m2 = new THREE.Group();
        m2.position.set(-0.98, 1.46, -0.06);
        m2.rotation.y = 0.42;
        box(m2, 0.78, 0.58, 0.07, M.pvcBlack, 0, 0, 0);
        const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.50), okMat2);
        s2.position.set(0, 0, 0.04);
        m2.add(s2);
        g.add(m2);
      }

      box(g, 0.80, 0.036, 0.28, kbTopMat, -0.18, 0.958, 0.31);
      box(g, 0.26, 0.012, 0.24, pbr('#0f766e', 0.05, 0.8), 0.34, 0.948, 0.31);
      const mouse = new THREE.Mesh(GEO.sph, M.pvcDark);
      mouse.scale.set(0.058, 0.038, 0.09);
      mouse.position.set(0.34, 0.966, 0.31);
      g.add(mouse);
    }

    // Unique Desk Props per Workstation!
    if (cfg.prop === 'mug' || cfg.prop === 'lamp') {
      cyl(g, 0.075, 0.16, pbr(['#d97706', '#0284c7', '#be123c'][i % 3], 0.15, 0.35), -0.82, 1.02, 0.26);
    }
    if (cfg.prop === 'lamp') {
      // Sleek warm executive desk lamp on left return wing
      cyl(g, 0.12, 0.04, M.darkMetal, -1.55, 0.955, 0.18);
      cyl(g, 0.025, 0.46, M.nickel, -1.55, 1.18, 0.18);
      const shade = cyl(g, 0.14, 0.14, pbr('#1e293b', 0.2, 0.5), -1.46, 1.42, 0.18);
      shade.rotation.z = 0.42;
      cyl(g, 0.09, 0.03, new THREE.MeshBasicMaterial({ color: '#fde68a' }), -1.43, 1.36, 0.18);
    }
    if (cfg.prop === 'folders') {
      box(g, 0.36, 0.05, 0.46, pbr('#b91c1c', 0.1, 0.7), -0.86, 0.96, 0.12);
      box(g, 0.34, 0.05, 0.44, pbr('#eab308', 0.1, 0.7), -0.84, 1.01, 0.14).rotation.y = 0.12;
    }
    if (cfg.prop === 'plant') {
      // Detailed mini succulent desk planter (open-top ceramic cup + rosette leaves, zero Z-fighting!)
      const mp = new THREE.Group();
      mp.position.set(-0.88, 0.94, -0.18);
      const mpWall = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.14, 14, 1, true), pbr('#d6cfc2', 0.08, 0.65));
      mpWall.position.y = 0.07;
      mp.add(mpWall);
      const mpSoil = new THREE.Mesh(new THREE.CircleGeometry(0.092, 14), PLANT_MATS.soil);
      mpSoil.rotation.x = -Math.PI / 2;
      mpSoil.position.y = 0.125;
      mp.add(mpSoil);
      for (let k = 0; k < 6; k++) {
        const la = (k / 6) * Math.PI * 2;
        const sl = new THREE.Mesh(PLANT_GEO.palmBlade, k % 2 ? PLANT_MATS.emeraldLite : PLANT_MATS.emeraldMid);
        sl.position.set(0, 0.125, 0);
        sl.rotation.set(0.55 + (k % 2) * 0.22, la, 0);
        sl.scale.set(0.45, 0.36, 1);
        mp.add(sl);
      }
      g.add(mp);
      box(g, 0.38, 0.02, 0.28, M.pvcBlack, -0.84, 0.948, 0.24);
    }
    if (cfg.prop === 'printer') {
      box(g, 0.48, 0.26, 0.38, pbr('#94a3b8', 0.12, 0.5), -0.78, 1.06, -0.12);
    }
    if (cfg.prop === 'tablet' || cfg.prop === 'notes') {
      box(g, 0.32, 0.02, 0.22, M.pvcBlack, -0.84, 0.948, 0.26);
      box(g, 0.26, 0.022, 0.17, new THREE.MeshBasicMaterial({ color: '#0ea5e9' }), -0.84, 0.951, 0.26);
    }
    if (cfg.prop === 'studio_audio') {
      // Studio reference monitor speakers & audio interface mixer for Multimedia desk!
      [-1.18, 0.56].forEach(sx => {
        box(g, 0.20, 0.30, 0.22, M.pvcBlack, sx, 1.09, -0.24);
        cyl(g, 0.055, 0.02, pbr('#eab308', 0.2, 0.4), sx, 1.04, -0.125).rotation.x = Math.PI / 2;
        cyl(g, 0.032, 0.02, M.nickel, sx, 1.15, -0.125).rotation.x = Math.PI / 2;
      });
      box(g, 0.26, 0.055, 0.18, pbr('#1e293b', 0.35, 0.4), -0.82, 0.965, 0.26);
      box(g, 0.06, 0.02, 0.02, new THREE.MeshBasicMaterial({ color: '#22c55e' }), -0.76, 0.995, 0.32);
    }

    // Ergonomic Office Swivel Chair (tucked closer & ergonomic seat height so forearms rest cleanly over keyboard!)
    const chairColor = ['#1e293b', '#273549', '#312e81', '#14532d', '#3f3f46'][i % 5];
    const chairPivot = new THREE.Group();
    chairPivot.position.set(-0.14, 0, 0.82);
    g.add(chairPivot);

    box(chairPivot, 0.64, 0.09, 0.60, pbr(chairColor, 0.1, 0.7), 0, 0.62, 0);
    box(chairPivot, 0.60, 0.66, 0.08, pbr(chairColor, 0.1, 0.75), 0, 0.99, 0.28);
    // Ergonomic armrests
    [-0.34, 0.34].forEach(ax => {
      box(chairPivot, 0.05, 0.22, 0.05, M.pvcDark, ax, 0.73, 0.04);
      box(chairPivot, 0.07, 0.04, 0.34, M.pvcBlack, ax, 0.85, 0.04);
    });
    cyl(chairPivot, 0.045, 0.54, M.nickel, 0, 0.33, 0);
    box(chairPivot, 0.62, 0.04, 0.08, M.pvcBlack, 0, 0.06, 0);
    box(chairPivot, 0.08, 0.04, 0.62, M.pvcBlack, 0, 0.06, 0);

    const worker = Characters.buildOfficeWorker(i);
    worker.position.set(0, 0, -0.02);
    chairPivot.add(worker);

    // Solid OBB Collider covering Desk + Seated Chair/Employee on its specific floor!
    const localCenterOffset = new THREE.Vector3(0, 0, 0.34).applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.ry);
    addCollider(cfg.x + localCenterOffset.x, cfg.z + localCenterOffset.z, cfg.w * 0.52, cfg.d * 0.52 + 0.52, cfg.ry, fl);

    // Red Fault Diamond Beacon + Employee & PC Name Tag
    const mark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.30, 0),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', roughness: 0.2, metalness: 0.3 })
    );
    mark.position.set(-0.14, 2.82, 0.10);
    g.add(mark);

    const numTag = Hardware.makeLabelSprite(`PC ${i + 1} | ${workerMeta.name}`, '#0f172a', fl === 2 ? '#38bdf8' : '#475569');
    numTag.scale.set(1.50, 0.25, 1);
    numTag.position.set(-0.14, 2.30, 0.10);
    g.add(numTag);

    const hitBox = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
    hitBox.scale.set(cfg.w + 0.3, 2.4, cfg.d + 1.0);
    hitBox.position.set(0, 1.2, 0.35);
    hitBox.userData.deskIdx = i;
    g.add(hitBox);
    floorDeskHits[fl].push(hitBox);

    // World-space approach spot cleanly outside the desk/chair collider (front of desk for Manager/Supervisor!)
    const localStand = cfg.frontStand
      ? new THREE.Vector3(0, 0, -(cfg.d * 0.5 + 1.18))
      : new THREE.Vector3(0, 0, cfg.d * 0.5 + 1.38);
    localStand.applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.ry);
    const standPos = new THREE.Vector3(cfg.x + localStand.x, 0, cfg.z + localStand.z);
    resolveOfficeCollision(standPos, 0.52, fl);

    floorGrp.add(g);
    desks.push({
      idx: i,
      floor: fl,
      divGroup: cfg.divGroup || 'it',
      x: cfg.x,
      z: cfg.z,
      ry: cfg.ry,
      standX: standPos.x,
      standZ: standPos.z,
      workerMeta,
      worker,
      chairPivot,
      group: g,
      screen,
      okMat,
      towerLed,
      mark,
      nextWispAt: 0
    });
  });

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

  // Rich Walnut Workbench Tabletop + Brushed Steel Edge Frame + Apron + Technician Props
  const benchTable = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({
      map: woodMaps.map,
      bumpMap: woodMaps.bump,
      bumpScale: 0.022,
      roughness: 0.50,
      metalness: 0.05
    })
  );
  benchTable.scale.set(12.2, 0.34, 7.2);
  benchTable.position.set(0, -0.17, 0);
  benchTable.receiveShadow = true;
  benchRig.add(benchTable);

  // Dark anodized steel perimeter trim & heavy-duty under-frame apron
  box(benchRig, 12.34, 0.12, 0.10, M.darkMetal, 0, -0.06, 3.62);
  box(benchRig, 12.34, 0.12, 0.10, M.darkMetal, 0, -0.06, -3.62);
  box(benchRig, 0.10, 0.12, 7.30, M.darkMetal, -6.12, -0.06, 0);
  box(benchRig, 0.10, 0.12, 7.30, M.darkMetal, 6.12, -0.06, 0);
  box(benchRig, 11.4, 0.42, 6.2, pbr('#11161f', 0.4, 0.7), 0, -0.55, 0);

  // Anti-static ESD Repair Mat with raised rubber lip
  const esdMatMesh = new THREE.Mesh(
    GEO.box,
    new THREE.MeshStandardMaterial({
      map: Textures.esdMat(),
      roughness: 0.72,
      metalness: 0.04
    })
  );
  esdMatMesh.scale.set(7.8, 0.032, 2.38);
  esdMatMesh.position.set(0, 0.016, 1.85);
  esdMatMesh.receiveShadow = true;
  benchRig.add(esdMatMesh);

  // Brass ESD Grounding Snap Stud on top-right corner of the ESD workmat
  cyl(benchRig, 0.075, 0.04, M.gold, 3.65, 0.04, 0.85);
  box(benchRig, 0.18, 0.03, 0.12, M.pvcBlack, 3.74, 0.045, 0.85);

  // Subtle Workshop Props (tucked cleanly on right-front corner, zero collision with parts!)
  const toolTray = new THREE.Group();
  toolTray.position.set(4.85, 0, 1.75);
  // Magnetic stainless screw bowl + tiny screws
  cyl(toolTray, 0.34, 0.05, M.nickel, 0, 0.025, -0.35);
  cyl(toolTray, 0.27, 0.04, M.darkMetal, 0, 0.045, -0.35);
  [[-0.08, -0.30], [0.06, -0.40], [0.02, -0.28], [-0.04, -0.42]].forEach(([sx, sz]) => {
    cyl(toolTray, 0.022, 0.04, M.gold, sx, 0.065, sz);
  });
  // Precision insulated screwdriver resting flat beside the dish
  const sdHandle = cyl(toolTray, 0.055, 0.42, pbr('#0f766e', 0.15, 0.45), -0.18, 0.055, 0.42);
  sdHandle.rotation.z = Math.PI / 2;
  sdHandle.rotation.y = 0.35;
  const sdShaft = cyl(toolTray, 0.016, 0.46, M.nickel, 0.22, 0.055, 0.27);
  sdShaft.rotation.z = Math.PI / 2;
  sdShaft.rotation.y = 0.35;
  // Compact matte coil of Velcro cable ties
  const tieCoil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 20), pbr('#1e293b', 0.1, 0.75));
  tieCoil.rotation.x = Math.PI / 2;
  tieCoil.position.set(0.32, 0.035, 0.75);
  toolTray.add(tieCoil);
  benchRig.add(toolTray);

  // Subtle recessed LED cable-management back channel on bench
  box(benchRig, 10.6, 0.06, 0.28, M.pvcBlack, 0, 0.03, -2.95);
  box(benchRig, 16, 7.2, 0.2, pbr('#111824', 0.15, 0.8), 0, 2.6, -4.45);

  const stationGroup = new THREE.Group();
  const partsGroup = new THREE.Group();
  const cablesGroup = new THREE.Group();
  benchRig.add(stationGroup, partsGroup, cablesGroup);

  // 1st-Person Technician Hands (anchored naturally to off-screen left & right shoulders!)
  const fpHands = [-1, 1].map(side => {
    const h = new THREE.Group();
    const home = new THREE.Vector3(side * 1.48, 0.68, 3.25);
    h.userData.home = home;
    h.userData.shoulder = new THREE.Vector3(side * 2.35, 1.55, 5.45);
    h.position.copy(home);
    h.visible = false;
    benchScene.add(h);
    return h;
  });

  function applyQuality() {
    const maxDpr = highQuality ? 1.5 : 1.0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    officeLights.sun.castShadow = true;
    benchLights.sun.castShadow = true;
    const mapRes = highQuality ? 2048 : 1024;
    if (officeLights.sun.shadow.mapSize.width !== mapRes) {
      officeLights.sun.shadow.mapSize.set(mapRes, mapRes);
      if (officeLights.sun.shadow.map) { officeLights.sun.shadow.map.dispose(); officeLights.sun.shadow.map = null; }
      benchLights.sun.shadow.mapSize.set(mapRes, mapRes);
      if (benchLights.sun.shadow.map) { benchLights.sun.shadow.map.dispose(); benchLights.sun.shadow.map = null; }
    }
    officeDust.points.visible = true;
    benchDust.points.visible = true;
    $('lbl-gfx').textContent = highQuality ? 'Tinggi' : 'Ringan';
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
    if (silent) {
      part.group.position.copy(pos);
      part.group.rotation.set(0, 0, 0);
      part.snapAnim = null;
    } else {
      // Smooth tactile insertion slide straight along +Z -> socket depth
      part.snapAnim = {
        fromPos: part.group.position.clone(),
        toPos: pos.clone(),
        t: 0
      };
      part.group.rotation.set(0, 0, 0);
      SFX.snap();
      benchFX.emitSparks(pos, 20, 'snap');
    }
    part.tag.visible = false;
    part.hit.userData.sub = 'Seret keluar untuk cabut';
    if (part.isCable) updateFlexibleCable(part);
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
    part.snapAnim = null;
    part.group.position.copy(part.homePos);
    restPoseForPart(part);
    part.tag.visible = true;
    part.hit.userData.sub = 'Seret ke port';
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
    benchState.triggerReaction = builtStation.triggerReaction;

    // Place loose & installed parts in distinct ESD bays so cables NEVER cut through loose modules!
    const totalParts = caseObj.bench.parts.length;
    const baySlots = totalParts === 1 ? [0] : totalParts === 2 ? [-2.2, 2.2] : [-2.45, 0, 2.45];

    caseObj.bench.parts.forEach((pCfg, idx) => {
      const built = createPlugModel(pCfg.kind);
      const g = built.group;
      const matX = baySlots[idx % baySlots.length];
      const restY = pCfg.kind === 'ram' ? 0.66 : pCfg.kind === 'ssd' ? 0.14 : 0.20;
      const homePos = new THREE.Vector3(matX, restY, 1.82);
      // Route cable anchor neatly from its own bay edge (installed cables route to far-left/right channel!)
      const anchorX = pCfg.installedIn ? (idx % 2 === 0 ? -2.95 : 2.95) : matX;
      const anchorPos = new THREE.Vector3(anchorX, 0.05, 3.35);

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
        sub: 'Seret ke port'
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

  let stairCooldownUntil = 0;

  function switchFloor(targetFloor, viaStairs = false) {
    const fl = targetFloor === 2 ? 2 : 1;
    if (activeFloor === fl && !viaStairs) return;
    activeFloor = fl;
    floor1Group.visible = (fl === 1);
    floor2Group.visible = (fl === 2);
    player.target = null;
    player.lastNear = -1;
    if (viaStairs) {
      // Arrive cleanly right outside the staircase entrance on the target floor!
      techGroup.position.set(STAIR.cx, 0, 5.85);
      player.yaw = Math.PI;
      stairCooldownUntil = performance.now() + 900;
    } else {
      techGroup.position.y = 0;
    }
    resolveOfficeCollision(techGroup.position, 0.48, activeFloor);
    updateCameraMode();
    updateHUD();
    if (mode === 'office') {
      SFX.ok();
      showToast(fl === 2 ? 'Lantai 2: Dev, UI/UX, Cyber, SPV & Manager' : 'Lantai 1: IT & Kreatif', 'ok');
    }
  }

  function updateHUD() {
    const brokenCount = pcs.filter(Boolean).length;
    let bOther = 0;
    pcs.forEach((c, idx) => {
      if (c && desks[idx] && desks[idx].floor !== activeFloor) bOther++;
    });
    const stFl = $('st-floor');
    if (stFl) {
      stFl.textContent = bOther > 0 ? `${activeFloor} (+${bOther} Lt.${activeFloor === 1 ? 2 : 1})` : String(activeFloor);
      stFl.className = 'stat-val ' + (bOther > 0 ? 'warn' : '');
    }
    $('st-level').textContent = level;
    $('st-left').textContent = mode === 'menu' ? '-' : brokenCount;
    $('st-left').className = 'stat-val ' + (brokenCount > 0 ? 'warn' : 'ok');
    $('st-time').textContent = timeLeft + 's';
    $('st-time').className = 'stat-val ' + (timeLeft <= 20 && timeLeft > 0 ? 'bad' : timeLeft <= 45 && timeLeft > 0 ? 'warn' : '');
    $('st-score').textContent = score;
    $('st-best').textContent = best;
    $('lbl-cam').textContent = fpView ? 'FPS' : 'Atas';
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
    officeCam.fov = fpView ? 68 : 45;
    officeCam.updateProjectionMatrix();
    floorSideWalls[1].forEach(w => (w.visible = fpView));
    floorSideWalls[2].forEach(w => (w.visible = fpView));

    benchCam.fov = fpView ? 58 : 43;
    benchCam.updateProjectionMatrix();
    fpHands.forEach(h => (h.visible = fpView && mode === 'bench'));
    updateHUD();
  }

  let menuView = 'main'; // 'main' | 'levels' | 'guide' | 'settings'

  function setHudVisible(show) {
    $('hud-bar').style.display = show ? 'flex' : 'none';
  }

  function showMainMenu() {
    clearInterval(timerId);
    closeTerminal();
    mode = 'menu';
    menuView = 'main';
    timeLeft = 0;
    activeTicketIdx = -1;
    $('bench-tools').classList.remove('show');
    setBottomHint('');
    setHudVisible(false);
    updateHUD();

    const charObj = Characters.LIST[chosenChar] || Characters.LIST[0];
    const layer = $('card-layer');
    layer.className = 'main-menu';
    layer.innerHTML = `
      <section class="menu-shell" role="dialog" aria-label="Menu Utama">
        <h1 class="menu-brand" style="margin-bottom:12px">SERVER DOWN! <span>3D</span></h1>

        <div class="menu-meta">
          <div>
            <div>Teknisi</div>
            <strong>${charObj.name}</strong>
          </div>
          <div style="text-align:right">
            <div>Rekor</div>
            <strong style="color:var(--warn)">${best}</strong>
          </div>
        </div>

        <nav class="menu-nav" aria-label="Menu utama">
          <button class="primary" id="mm-play">
            <span>${room ? `Mulai Bareng (Level ${level})` : `Main (Level ${level})`}</span>
          </button>
          <button id="mm-coop">
            <span>Main Bareng (Co-Op)</span>
            <span style="color:${room ? 'var(--ok)' : 'var(--muted)'};font-family:var(--font-mono);font-size:12px">${room ? room.code : 'Room'}</span>
          </button>
          <button id="mm-levels">
            <span>Karakter & Level</span>
            <span style="color:var(--muted);font-size:12px">1-10</span>
          </button>
          <button id="mm-guide">
            <span>Kontrol</span>
          </button>
          <button id="mm-settings">
            <span>Pengaturan</span>
            <span style="color:var(--muted);font-size:12px">${highQuality ? 'Tinggi' : 'Ringan'}</span>
          </button>
        </nav>

        <div id="mp-panel" hidden></div>
      </section>
    `;

    $('mm-play').onclick = () => {
      SFX.click();
      score = 0;
      if (room) newRound(level);
      else startLevel();
    };
    $('mm-coop').onclick = () => { SFX.click(); showCoopCard(); };
    $('mm-levels').onclick = () => { SFX.click(); showMenuCard(); };
    $('mm-guide').onclick = () => { SFX.click(); showGuideCard(); };
    $('mm-settings').onclick = () => { SFX.click(); showSettingsCard(); };
    $('mm-play').focus();
    renderMultiplayerPanel();
  }

  let mpNick = 'Teknisi';
  try { mpNick = localStorage.getItem('sd-nick') || 'Teknisi'; } catch (e) {}

  function showCoopCard() {
    mode = 'menu';
    menuView = 'coop';
    setHudVisible(false);
    const layer = $('card-layer');
    layer.className = 'center';

    if (room) {
      const members = room.peers().filter(q => q.kind !== 'agent');
      layer.innerHTML = `
        <section class="card card-menu" role="dialog" aria-label="Room Main Bareng">
          <div class="card-header">
            <h2 class="card-title">Room: <span style="color:var(--accent);font-family:var(--font-mono)">${room.code}</span></h2>
            <button class="ghost" id="btn-coop-back" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali</button>
          </div>

          <div class="setting-row">
            <div>
              <div style="font-weight:700">${room.mode}</div>
              <div style="font-size:12px;color:var(--muted)">${room.status}</div>
            </div>
            <button id="btn-copy-code">Salin Kode</button>
          </div>

          <div class="section-label">Tim Online (${members.length})</div>
          <div class="ticket-box" style="margin-bottom:12px">
            ${members.map(q => `
              <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13.5px">
                <span><strong>${peerName(q.presence)}</strong>${q.sameTab ? ' (Anda)' : ''}</span>
                <span style="font-family:var(--font-mono);color:var(--muted)">Lt.${q.presence.floor || 1} | Skor ${clampNum(q.presence.score, 0, 1e7)}</span>
              </div>
            `).join('')}
          </div>

          <div style="display:flex;gap:8px;justify-content:space-between">
            <button class="danger" id="btn-coop-leave">Keluar Room</button>
            <button class="primary" id="btn-coop-start">Mulai Bareng (Level ${level})</button>
          </div>
        </section>
      `;

      $('btn-coop-back').onclick = () => { SFX.click(); showMainMenu(); };
      $('btn-copy-code').onclick = () => {
        SFX.click();
        navigator.clipboard?.writeText(room.code).catch(() => {});
        showToast('Kode ' + room.code + ' disalin!', 'ok');
      };
      $('btn-coop-start').onclick = () => {
        SFX.click();
        score = 0;
        newRound(level);
      };
      $('btn-coop-leave').onclick = () => {
        SFX.click();
        if (offPeers) offPeers();
        room.leave().catch(() => {});
        room = null; round = null; offPeers = null;
        updateGhostPeers(performance.now());
        showCoopCard();
      };
      return;
    }

    layer.innerHTML = `
      <section class="card card-menu" role="dialog" aria-label="Main Bareng Co-Op">
        <div class="card-header">
          <h2 class="card-title">Main Bareng (Co-Op)</h2>
          <button class="ghost" id="btn-coop-back" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali</button>
        </div>

        <div class="section-label" style="margin-top:4px">Nama Teknisi</div>
        <div class="mp-row" style="margin-bottom:12px">
          <input id="coop-nick" maxlength="12" value="${mpNick}" placeholder="Nama Anda">
        </div>

        <div class="setting-row">
          <div style="font-weight:700">Buat Room Baru</div>
          <button class="primary" id="btn-coop-create">Buat Room</button>
        </div>

        <div class="section-label">Gabung Room Teman</div>
        <div class="mp-row">
          <input id="coop-code" maxlength="10" placeholder="Kode Room (mis. K4M9)" style="text-transform:uppercase;font-family:var(--font-mono)">
          <button id="btn-coop-join">Gabung</button>
        </div>
      </section>
    `;

    $('btn-coop-back').onclick = () => { SFX.click(); showMainMenu(); };

    const readNick = () => {
      mpNick = ($('coop-nick').value || '').trim().slice(0, 12) || 'Teknisi';
      try { localStorage.setItem('sd-nick', mpNick); } catch (e) {}
      return mpNick;
    };

    const bindJoinedRoom = (rObj, nick) => {
      room = rObj;
      clearInterval(timerId);
      round = null;
      sendPresence({ name: nick, char: chosenChar, score: 0, floor: activeFloor, round: null, fixed: null, rid: null });
      offPeers = room.onPeers(syncPeers);
      showToast('Room ' + room.code + ' aktif!', 'ok');
      showCoopCard();
    };

    $('btn-coop-create').onclick = async () => {
      const btn = $('btn-coop-create');
      const nick = readNick();
      btn.disabled = true;
      btn.textContent = 'Membuat...';
      try {
        const rObj = await window.SD.Multiplayer.createRoom();
        bindJoinedRoom(rObj, nick);
      } catch (err) {
        showToast(err.message || 'Gagal membuat room', 'bad');
        btn.disabled = false;
        btn.textContent = 'Buat Room';
      }
    };

    $('btn-coop-join').onclick = async () => {
      const btn = $('btn-coop-join');
      const nick = readNick();
      const code = ($('coop-code').value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!code) { showToast('Isi kode room dulu', 'warn'); return; }
      btn.disabled = true;
      btn.textContent = 'Gabung...';
      try {
        const rObj = await window.SD.Multiplayer.joinRoom(code);
        bindJoinedRoom(rObj, nick);
      } catch (err) {
        showToast(err.message || 'Gagal gabung room', 'bad');
        btn.disabled = false;
        btn.textContent = 'Gabung';
      }
    };
  }

  function showMenuCard() {
    clearInterval(timerId);
    closeTerminal();
    mode = 'menu';
    menuView = 'levels';
    timeLeft = 0;
    activeTicketIdx = -1;
    $('bench-tools').classList.remove('show');
    setBottomHint('');
    setHudVisible(false);
    updateHUD();

    const layer = $('card-layer');
    layer.className = 'center';
    layer.innerHTML = `
      <section class="card card-menu" role="dialog" aria-label="Karakter dan Level">
        <div class="card-header">
          <h2 class="card-title">Karakter & Level</h2>
          <button class="ghost" id="btn-back-mm" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali</button>
        </div>

        <div class="section-label" style="margin-top:6px">Teknisi</div>
        <div class="char-grid">
          ${Characters.LIST.map((c, i) => `
            <button class="char-btn" data-char="${i}" aria-pressed="${i === chosenChar}">
              <img class="char-avatar" src="${Characters.PORTRAITS[i]}" alt="${c.name}">
              <span>${c.name}</span>
            </button>
          `).join('')}
        </div>

        <div class="section-label">Level</div>
        <div class="level-grid">
          ${[1,2,3,4,5,6,7,8,9,10].map(n => `
            <button class="lvl-btn" data-lvl="${n}">
              <span>${n}</span>
              <small>${Cases.TIER[Cases.tierOf(n)]}</small>
            </button>
          `).join('')}
        </div>
      </section>
    `;

    $('btn-back-mm').onclick = () => { SFX.click(); showMainMenu(); };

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
  }

  function showGuideCard() {
    mode = 'menu';
    menuView = 'guide';
    setHudVisible(false);
    const layer = $('card-layer');
    layer.className = 'center';
    layer.innerHTML = `
      <section class="card card-menu" role="dialog" aria-label="Kontrol">
        <div class="card-header">
          <h2 class="card-title">Kontrol</h2>
          <button class="ghost" id="btn-guide-back" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali</button>
        </div>
        <ul class="guide-list">
          <li><strong>Gerak & Pilih PC</strong><span class="kbd">WASD</span> / <span class="kbd">Panah</span> atau klik PC merah</li>
          <li><strong>Pindah Lantai</strong>Jalan naik / turun lewat Tangga 3D</li>
          <li><strong>Meja Perbaikan</strong>Seret komponen ke port, <span class="kbd">Q</span>/<span class="kbd">E</span> putar</li>
          <li><strong>Lainnya</strong><span class="kbd">1-3</span> Jawab | <span class="kbd">V</span> Kamera | <span class="kbd">F</span> Full | <span class="kbd">Esc</span> Tutup</li>
        </ul>
      </section>
    `;
    $('btn-guide-back').onclick = () => { SFX.click(); showMainMenu(); };
    $('btn-guide-back').focus();
  }

  function showSettingsCard() {
    mode = 'menu';
    menuView = 'settings';
    setHudVisible(false);
    const layer = $('card-layer');
    layer.className = 'center';
    layer.innerHTML = `
      <section class="card card-menu" role="dialog" aria-label="Pengaturan">
        <div class="card-header">
          <h2 class="card-title">Pengaturan</h2>
          <button class="ghost" id="btn-set-back" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali</button>
        </div>

        <div class="setting-row">
          <div style="font-weight:700">Grafis</div>
          <button id="set-gfx">${highQuality ? 'Tinggi' : 'Ringan'}</button>
        </div>

        <div class="setting-row">
          <div style="font-weight:700">Suara</div>
          <button id="set-sfx">${SFX.muted ? 'Mati' : 'Aktif'}</button>
        </div>

        <div class="setting-row">
          <div style="font-weight:700">Layar Penuh</div>
          <button id="set-fs">${document.fullscreenElement ? 'Keluar' : 'Aktifkan'}</button>
        </div>

        <div class="setting-row" style="margin-bottom:0">
          <div style="font-weight:700">Rekor (${best})</div>
          <button class="danger" id="set-reset" ${best === 0 ? 'disabled' : ''}>Reset</button>
        </div>
      </section>
    `;

    $('btn-set-back').onclick = () => { SFX.click(); showMainMenu(); };
    $('set-gfx').onclick = () => {
      SFX.click();
      highQuality = !highQuality;
      try { localStorage.setItem('sd-gfx', highQuality ? 'high' : 'low'); } catch (e) {}
      applyQuality();
      showSettingsCard();
    };
    $('set-sfx').onclick = () => { SFX.toggle(); showSettingsCard(); };
    $('set-fs').onclick = () => { SFX.click(); toggleFullscreen(); setTimeout(showSettingsCard, 150); };
    $('set-reset').onclick = () => {
      SFX.click();
      best = 0;
      try { localStorage.removeItem('sd-best'); } catch (e) {}
      showToast('Rekor skor telah direset.', 'ok');
      showSettingsCard();
    };
    $('btn-set-back').focus();
  }

  function startLevel() {
    if (round) rand = seeded(round.seed);
    const t = Cases.tierOf(level);
    const faults = [Math.min(level + 2, 5), Math.min(level, 6), 6][t];
    timeLeft = Math.max(faults * [65, 80, 95][t] - (level - [1, 4, 8][t]) * 8, faults * 60);

    // Distribute broken PCs across BOTH Floor 1 & Floor 2 with division-matched problems!
    const f1Indices = shuffle(desks.filter(d => d.floor === 1).map(d => d.idx));
    const f2Indices = shuffle(desks.filter(d => d.floor === 2).map(d => d.idx));
    const f2Count = Math.min(f2Indices.length, Math.max(1, Math.floor(faults / 2)));
    const f1Count = Math.min(f1Indices.length, faults - f2Count);
    const chosenIndices = [...f1Indices.slice(0, f1Count), ...f2Indices.slice(0, f2Count)];
    pcs = Cases.pickCasesForDesks(t, OFFICE_LAYOUT, chosenIndices, rand);
    rand = Math.random;

    activeFloor = 1;
    floor1Group.visible = true;
    floor2Group.visible = false;
    techGroup.position.set(0, 0, 2.6);
    resolveOfficeCollision(techGroup.position, 0.5, 1);
    player.yaw = Math.PI;
    player.target = null;
    player.lastNear = -1;

    enterOfficeMode();
    startTimer();
    showToast(`Level ${level}: ${f1Count} di Lt. 1, ${f2Count} di Lt. 2`, 'ok');
  }

  function enterOfficeMode() {
    closeTerminal();
    mode = 'office';
    activeTicketIdx = -1;
    setHudVisible(true);
    $('card-layer').className = 'hidden';
    $('card-layer').innerHTML = '';
    $('bench-tools').classList.remove('show');
    updateCameraMode();
    setBottomHint(
      fpView || room
        ? '<span><span class="kbd">WASD</span> Gerak</span> <span>Jalan ke Tangga untuk pindah lantai</span> <span><span class="kbd">V</span> Kamera</span>'
        : '<span><span class="kbd">WASD</span> Jalan</span> <span>Naik/turun lewat Tangga 3D</span> <span><span class="kbd">V</span> Kamera</span>'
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
    const wMeta = desks[idx].workerMeta;
    const optOrder = shuffle([0, 1, 2]);

    const layer = $('card-layer');
    layer.className = 'side-right';
    layer.innerHTML = `
      <section class="card card-ticket" role="dialog" aria-label="Tiket PC ${idx + 1}">
        <div class="card-header">
          <div>
            <h2 class="card-title">PC ${idx + 1} · ${wMeta.name}</h2>
            <p class="card-subtitle">${wMeta.dept}</p>
          </div>
          <span class="tag tier-${t}">${Cases.TIER[t]}</span>
        </div>

        <div class="ticket-box">
          <p class="ticket-quote">"${c.keluhan}"</p>
          <p class="ticket-finding"><strong>Temuan:</strong> ${c.temuan}</p>
        </div>

        <details class="article-box">
          <summary><span>Info Teknis</span></summary>
          <p>${c.artikel}</p>
        </details>

        <div class="section-label" style="margin-top:10px">Tindakan (1-3)</div>
        <div class="opt-list">
          ${optOrder.map((origIdx, displayIdx) => `
            <button class="opt-btn" data-orig="${origIdx}" data-key="${displayIdx + 1}">
              <span class="opt-key">${displayIdx + 1}</span>
              <span>${c.opsi[origIdx]}</span>
            </button>
          `).join('')}
        </div>

        <div style="display:flex;justify-content:flex-end;margin-top:8px">
          <button class="ghost" id="btn-ticket-back">Tutup</button>
        </div>
      </section>
    `;

    $('btn-ticket-back').onclick = () => { SFX.click(); enterOfficeMode(); };

    layer.querySelectorAll('.opt-btn').forEach(btn => {
      btn.onclick = () => {
        if (+btn.dataset.orig !== 0) {
          applyPenalty('Jawaban kurang tepat');
          return;
        }
        SFX.ok();
        timeLeft += 15;
        updateHUD();
        layer.innerHTML = `
          <section class="card card-ticket" role="dialog" aria-label="Diagnosis Tepat">
            <div class="card-header">
              <h2 class="card-title">Benar! (+15s)</h2>
            </div>
            <div class="explain-box">${c.why}</div>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
              <button class="ghost" id="btn-cancel-rep">Batal</button>
              <button class="primary" id="btn-start-rep">Mulai Perbaikan</button>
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
    setBottomHint('<span>Seret komponen ke port</span> <span><span class="kbd">Q/E</span> Putar</span>');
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
    const pct = Math.round((benchState.stepIdx / steps.length) * 100);
    const wMeta = desks[benchState.pcIdx]?.workerMeta;

    const layer = $('card-layer');
    layer.className = 'side-left';
    layer.innerHTML = `
      <section class="card card-task ${benchState.taskCollapsed ? 'task-collapsed' : ''}" role="region" aria-label="Checklist Perbaikan 3D">
        <div class="card-header" style="margin-bottom:8px;padding-bottom:10px">
          <div>
            <h2 class="card-title" style="font-size:17px">Servis PC ${benchState.pcIdx + 1}${wMeta ? ` (${wMeta.name})` : ''}</h2>
            <p class="card-subtitle task-sub">${c.keluhan}</p>
          </div>
          <button class="ghost" id="btn-toggle-task" style="min-height:34px;padding:4px 10px;font-size:12px">
            ${benchState.taskCollapsed ? 'Buka' : 'Perkecil'}
          </button>
        </div>

        <div class="step-progress task-sub" aria-hidden="true">
          <div class="step-progress-fill" style="width:${pct}%"></div>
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
          <summary><span>Info Teknis</span></summary>
          <p>${c.artikel}</p>
        </details>

        <div class="task-actions">
          ${doneAll ? `
            <button class="primary" id="btn-finish-ticket" style="width:100%">Selesai</button>
          ` : `
            <button class="ghost" id="btn-hint-3d" style="flex:1;font-size:13px">Petunjuk</button>
            ${cur.type === 'cmd' ? `<button class="primary" id="btn-open-term" style="flex:1;font-size:13px">Terminal</button>` : ''}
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
    if (benchState.triggerReaction && benchState.activeCase) {
      benchState.triggerReaction(benchState.stepIdx, benchState.activeCase.bench.steps.length);
    }
    SFX.ok();
    showToast(msg || 'Langkah selesai!', 'ok');
    renderTaskCard();
    const next = currentStep();
    if (!next) showToast('Semua langkah selesai!', 'ok');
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
    $('term-title').textContent = st.title;
    $('term-hint-text').textContent = 'Tekan Enter';
    $('cmd-input').value = '';
    $('term-drawer').classList.add('show');
    $('cmd-input').focus();
    $('term-show-hint').onclick = () => {
      if (!info) return;
      $('term-hint-text').innerHTML = `<code>${info[1]}</code>`;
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
      applyPenalty('Perintah salah');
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
      showToast(`${part.label} terpasang`, 'warn');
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
        const vp = benchState.virusMesh.position.clone().add(new THREE.Vector3(0, 1.18, 0));
        benchFX.emitSparks(vp, 38, 'laser');
        if (benchState.virusMesh.userData.clean) benchState.virusMesh.userData.clean();
        else benchState.virusMesh.visible = false;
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
      const leftOnThisFloor = pcs.some((c, i) => c && desks[i] && desks[i].floor === activeFloor);
      const otherFloor = activeFloor === 1 ? 2 : 1;
      showToast(
        leftOnThisFloor
          ? `PC ${idx + 1} online! (+120)`
          : `PC ${idx + 1} online! (+120) Naik/turun tangga ke Lt. ${otherFloor}`,
        'ok'
      );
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
          <h2 class="card-title">Level Selesai!</h2>
          <span class="tag tier-0">Online</span>
        </div>
        <div class="ticket-box" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center">
          <div><div class="stat-label">Bonus</div><div class="stat-val ok">+${bonus}</div></div>
          <div><div class="stat-label">Skor</div><div class="stat-val">${score}</div></div>
          <div><div class="stat-label">Rekor</div><div class="stat-val warn">${best}</div></div>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
          <button class="ghost" id="btn-res-menu">Menu</button>
          <button class="primary" id="btn-res-next">Level ${level}</button>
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
          <h2 class="card-title">Waktu Habis!</h2>
          <span class="tag tier-2">Gagal</span>
        </div>
        <div class="ticket-box" style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;text-align:center">
          <div><div class="stat-label">Skor</div><div class="stat-val">${score}</div></div>
          <div><div class="stat-label">Rekor</div><div class="stat-val warn">${best}</div></div>
        </div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
          <button class="ghost" id="btn-over-menu">Menu</button>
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
  const dragMatPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
  const dragFrontPlane = new THREE.Plane();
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

  // Screen-space + direct raycast socket finder (works accurately at ANY height, including LAN RJ45 & HDMI!)
  function findSocketUnderCursor(part) {
    raycaster.setFromCamera(pointerNDC, benchCam);
    const sockList = [...benchState.sockets.values()];

    // 1. Direct 3D hitbox intersection
    const hitObjs = sockList.map(s => s.hit);
    const directHits = raycaster.intersectObjects(hitObjs, false);
    if (directHits.length > 0) {
      const sock = benchState.sockets.get(directHits[0].object.userData.socketId);
      if (sock && (!sock.occupant || sock.occupant === part)) return sock;
    }

    // 2. Generous 2D screen-space magnetic proximity (prefers compatible sockets)
    let bestCompat = null, bestCompatD = 0.14;
    let bestAny = null, bestAnyD = 0.10;
    const tmp = new THREE.Vector3();

    for (const sock of sockList) {
      if (sock.occupant && sock.occupant !== part) continue;
      tmp.copy(getSocketSnapLocalPos(sock));
      benchRig.localToWorld(tmp);
      tmp.project(benchCam);
      const d = Math.hypot(tmp.x - pointerNDC.x, tmp.y - pointerNDC.y);
      if (socketAcceptsPart(sock, part)) {
        if (d < bestCompatD) { bestCompatD = d; bestCompat = sock; }
      } else if (d < bestAnyD) {
        bestAnyD = d; bestAny = sock;
      }
    }
    return bestCompat || bestAny;
  }

  // Compute ergonomic 3D drag point that stays cleanly IN FRONT of the hardware (never clips behind PC!)
  function computeDragLocalPos() {
    raycaster.setFromCamera(pointerNDC, benchCam);
    // Vertical plane in front of the ports in benchRig local space (z = +0.28)
    const normalWorld = new THREE.Vector3(0, 0, 1).applyQuaternion(benchRig.quaternion).normalize();
    const planePointWorld = new THREE.Vector3(0, 0, 0.28).applyMatrix4(benchRig.matrixWorld);
    dragFrontPlane.setFromNormalAndCoplanarPoint(normalWorld, planePointWorld);

    const ptFront = new THREE.Vector3();
    const hasFront = raycaster.ray.intersectPlane(dragFrontPlane, ptFront);
    const ptMat = new THREE.Vector3();
    const hasMat = raycaster.ray.intersectPlane(dragMatPlane, ptMat);

    let chosenWorld = null;
    if (hasFront && ptFront.y >= 0.45) {
      chosenWorld = ptFront;
    } else if (hasMat) {
      chosenWorld = ptMat;
    } else if (hasFront) {
      chosenWorld = ptFront;
    }
    if (!chosenWorld) return null;

    const localPt = benchRig.worldToLocal(chosenWorld.clone());
    localPt.x = Math.max(-4.5, Math.min(4.5, localPt.x));
    localPt.z = Math.max(0.18, Math.min(2.65, localPt.z));
    localPt.y = Math.max(0.32, Math.min(2.65, localPt.y));
    return localPt;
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
      part.snapAnim = null;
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
        part.tag.visible = false; // Hide floating 3D label while dragging so ports stay 100% clear!
        part.group.rotation.set(0, 0, 0);

        const snapSock = findSocketUnderCursor(part);
        pointerState.hoverSocket = snapSock;

        if (snapSock && socketAcceptsPart(snapSock, part)) {
          // Hover cleanly right in front of the target port ready to lock in!
          const sp = getSocketSnapLocalPos(snapSock);
          part.group.position.set(sp.x, sp.y, sp.z + 0.16);
          setTooltip(e, `Lepas untuk pasang ke ${snapSock.label}`, 'Konektor Cocok (Snap Magnetik)');
        } else {
          const localPt = computeDragLocalPos();
          if (localPt) part.group.position.copy(localPt);
          setTooltip(e, part.label, snapSock ? `Tidak cocok dengan ${snapSock.label}` : 'Arahkan ke port perangkat yang menyala');
        }
        if (part.isCable) updateFlexibleCable(part);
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
      // 1. Click on 3D Staircase -> character walks cleanly to entrance & climbs/descends stairs!
      const sHit = raycaster.intersectObjects(floorLiftHits[activeFloor], false)[0];
      if (sHit) {
        const pNow = techGroup.position;
        const climbTarget = { x: STAIR.cx, z: STAIR.endZ, openIdx: -1 };
        if (pNow.z > 6.1 && Math.abs(pNow.x - STAIR.cx) > 0.65) {
          player.target = { x: STAIR.cx, z: 5.8, openIdx: -1, next: climbTarget };
        } else {
          player.target = climbTarget;
        }
        player.lastNear = -1;
        return;
      }
      // 2. Check Desk / Employee click on active floor
      const dHit = raycaster.intersectObjects(floorDeskHits[activeFloor], false)[0];
      if (dHit) {
        const idx = dHit.object.userData.deskIdx;
        const d = desks[idx];
        player.target = { x: d.standX, z: d.standZ, openIdx: pcs[idx] ? idx : -1 };
        player.lastNear = -1;
        return;
      }
      // 3. Click-to-walk on active floor tiles/planks
      const fHit = raycaster.intersectObjects(floorWalkMeshes[activeFloor], false)[0];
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

      const snapSock = ps.hoverSocket || findSocketUnderCursor(part);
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
      if (mode === 'menu' && menuView !== 'main') { SFX.click(); showMainMenu(); return; }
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
  $('btn-menu').onclick = () => { SFX.click(); showMainMenu(); };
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
          SFX.ok();
          if (mineGone) enterOfficeMode();
          showToast(`${by} selesaikan PC ${last + 1}!`, 'ok');
          updateHUD();
        }
      }
    }
    if (mode === 'menu' && menuView === 'coop') showCoopCard();
    else renderMultiplayerPanel();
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
          g.position.set(clampNum(d.x, OFFICE_MIN_X, OFFICE_MAX_X), clampNum(d.y || 0, -2.5, 2.5), clampNum(d.z, -9, 9));
          officeScene.add(g);
          ghosts.set(q.peer, g);
        }
        const tx = clampNum(d.x, OFFICE_MIN_X, OFFICE_MAX_X);
        const ty = clampNum(d.y || 0, -2.5, 2.5);
        const tz = clampNum(d.z, -9, 9);
        const peerFloor = d.floor === 2 ? 2 : 1;
        g.visible = (peerFloor === activeFloor);
        const moving = Math.hypot(tx - g.position.x, tz - g.position.z) > 0.03;
        g.position.x += (tx - g.position.x) * 0.28;
        g.position.y += (ty - g.position.y) * 0.28;
        g.position.z += (tz - g.position.z) * 0.28;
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
    if (!room) { boxEl.hidden = true; return; }
    boxEl.hidden = false;
    const count = room.peers().filter(q => q.kind !== 'agent').length;
    boxEl.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;font-size:12.5px;color:var(--muted)"><span>Room <strong style="color:var(--accent);font-family:var(--font-mono)">${room.code}</strong> (${count} pemain)</span><button class="danger" id="btn-mp-leave" style="min-height:30px;padding:2px 10px;font-size:11.5px">Keluar</button></div>`;
    $('btn-mp-leave').onclick = () => {
      if (offPeers) offPeers();
      room.leave().catch(() => {});
      room = null; round = null; offPeers = null;
      updateGhostPeers(performance.now());
      showMainMenu();
    };
  }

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

      const camGoal = fpView ? new THREE.Vector3(0, 3.65, 4.95) : new THREE.Vector3(0, 5.15, 6.65);
      benchCam.position.lerp(camGoal, Math.min(1, dt * 8));
      benchCam.lookAt(0, 0.48, -0.05);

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
          sock.guideMat.opacity = 0.36 + Math.sin(now / 210) * 0.18;
          sock.guide.scale.setScalar(0.84 + Math.sin(now / 230) * 0.06);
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
        if (p.snapAnim) {
          p.snapAnim.t = Math.min(1, p.snapAnim.t + dt * 6.5);
          const ease = 1 - Math.pow(1 - p.snapAnim.t, 3);
          p.group.position.lerpVectors(p.snapAnim.fromPos, p.snapAnim.toPos, ease);
          if (p.isCable) updateFlexibleCable(p);
          if (p.snapAnim.t >= 1) p.snapAnim = null;
        } else if (p === benchState.selectedPart && !p.installedIn && p !== benchState.held) {
          p.group.position.y = p.homePos.y + 0.22 + Math.sin(now / 220) * 0.04;
        } else if (!p.installedIn && p !== benchState.held) {
          p.group.position.y += (p.homePos.y - p.group.position.y) * 0.2;
        }
      });

      if (benchState.virusMesh && benchState.virusMesh.userData.animate) {
        benchState.virusMesh.userData.animate(now);
      }

      // 1st-Person Compact Technician Hand Tracking + Ergonomic Pinch Grip (unobstructed view!)
      if (fpView) {
        const lHand = fpHands[0];
        const rHand = fpHands[1];
        const gripping = !!benchState.held;
        const gripOff = new THREE.Vector3(0.12, 0.10, 0.24);
        let goal = rHand.userData.home;
        if (gripping) {
          goal = benchState.held.group.position.clone();
          benchRig.localToWorld(goal);
          goal.add(gripOff);
        } else if (now < benchState.handUntil && benchState.handReach) {
          goal = benchState.handReach.clone();
          benchRig.localToWorld(goal);
          goal.add(gripOff);
        }
        rHand.position.lerp(goal, 0.24);

        // Gentle natural wrist angle (stays compact & never blocks workbench hardware!)
        lHand.position.y = lHand.userData.home.y + Math.sin(now * 0.0022) * 0.015;
        lHand.rotation.set(-0.22, -0.24, 0);
        const rYaw = clampNum(0.24 - rHand.position.x * 0.08, -0.25, 0.55);
        rHand.rotation.set(gripping ? -0.18 : -0.24, rYaw, 0);

        if (rHand.userData.fingers) {
          const curlGoal = gripping ? -0.58 : -0.08;
          rHand.userData.fingers.rotation.x += (curlGoal - rHand.userData.fingers.rotation.x) * 0.25;
        }
        if (rHand.userData.thumb) {
          const thumbGoal = gripping ? -0.52 : -0.26;
          rHand.userData.thumb.rotation.x += (thumbGoal - rHand.userData.thumb.rotation.x) * 0.25;
        }
      }

      renderer.render(benchScene, benchCam);
      return;
    }

    /* ---------------- OFFICE RENDER PATH ---------------- */
    officeDust.update(now, dt);
    officeFX.update(dt);

    // Subtle living server rack telemetry LED blink inside Data Center
    for (let k = 0; k < serverRackLeds.length; k++) {
      const rl = serverRackLeds[k];
      const on = Math.sin(now * 0.0045 + rl.phase) > -0.35;
      rl.mat.color.setHex(on ? (k % 3 === 0 ? 0x38bdf8 : 0x22c55e) : 0x1e293b);
    }

    let firstFaultDesk = null;
    desks.forEach((d, i) => {
      if (d.floor !== activeFloor) return;
      const bad = !!pcs[i];
      const isTalkingNow = (mode === 'ticket' && activeTicketIdx === i);
      if (bad) {
        const ft = Cases.faultVisualOf(pcs[i]);
        d.screen.material = badScreenMats[ft] || badScreenMats.net;
      } else {
        d.screen.material = d.okMat;
      }
      d.towerLed.material.color.set(bad ? '#ef4444' : '#22c55e');

      // Smoothly swivel the employee's chair toward the technician during conversation, or back to desk!
      if (d.chairPivot) {
        let targetRot = 0;
        if (isTalkingNow) {
          const wPos = new THREE.Vector3();
          d.chairPivot.getWorldPosition(wPos);
          const toTechWorld = Math.atan2(techGroup.position.x - wPos.x, techGroup.position.z - wPos.z);
          // Worker faces -Z in local space, so add Math.PI to align face toward technician
          targetRot = toTechWorld - d.ry + Math.PI;
          while (targetRot > Math.PI) targetRot -= Math.PI * 2;
          while (targetRot < -Math.PI) targetRot += Math.PI * 2;
        }
        let diff = targetRot - d.chairPivot.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.chairPivot.rotation.y += diff * Math.min(1, dt * 8);
      }

      if (d.worker && d.worker.userData.animate) {
        d.worker.userData.animate(now, bad && mode !== 'menu', isTalkingNow);
      }
      d.mark.visible = bad && mode !== 'menu' && !isTalkingNow;
      if (bad && mode !== 'menu') {
        if (!firstFaultDesk) firstFaultDesk = d;
        d.mark.rotation.y = now / 400;
        d.mark.position.y = 2.72 + Math.sin(now / 270 + i) * 0.11;
        if (now > d.nextWispAt) {
          d.nextWispAt = now + 260 + Math.random() * 340;
          officeFX.emitFaultWisp(d.x, 1.72, d.z);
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
      // Smooth front-hemisphere architectural glide showcasing BOTH connected divisions!
      const a = now / 8500;
      officeCam.position.set(
        4.2 + Math.sin(a) * 12.5,
        10.6 + Math.sin(a * 0.7) * 1.1,
        15.8 + Math.cos(a * 1.2) * 1.8
      );
      officeCam.lookAt(3.2, 0.85, -0.8);
      techGroup.visible = true;
      if (activeCharRig && activeCharRig.userData.animate) activeCharRig.userData.animate(now, false);
      renderer.render(officeScene, officeCam);
      return;
    }

    if (mode === 'ticket' && activeTicketIdx >= 0) {
      const d = desks[activeTicketIdx];
      // Stage technician at stand spot facing the seated employee face-to-face!
      techGroup.position.x += (d.standX - techGroup.position.x) * Math.min(1, dt * 8);
      techGroup.position.z += (d.standZ - techGroup.position.z) * Math.min(1, dt * 8);

      const workerWorld = new THREE.Vector3();
      d.chairPivot.getWorldPosition(workerWorld);
      const faceAngle = Math.atan2(workerWorld.x - techGroup.position.x, workerWorld.z - techGroup.position.z);
      let rDiff = faceAngle - techGroup.rotation.y;
      while (rDiff > Math.PI) rDiff -= Math.PI * 2;
      while (rDiff < -Math.PI) rDiff += Math.PI * 2;
      techGroup.rotation.y += rDiff * Math.min(1, dt * 10);

      // Two-shot conversation camera framing both technician & employee cleanly on left half of screen!
      const midX = (workerWorld.x + techGroup.position.x) * 0.5;
      const midZ = (workerWorld.z + techGroup.position.z) * 0.5;
      const sideVec = new THREE.Vector3(workerWorld.z - techGroup.position.z, 0, -(workerWorld.x - techGroup.position.x)).normalize();
      const camTarget = new THREE.Vector3(
        midX + sideVec.x * 2.85 + Math.sin(d.ry) * 0.8,
        2.35,
        midZ + sideVec.z * 2.85 + Math.cos(d.ry) * 0.8
      );
      // Offset lookAt slightly right so the conversing pair sits in the left/center open area beside the right Ticket Card
      const lookTarget = new THREE.Vector3(midX + sideVec.z * 0.45, 1.18, midZ - sideVec.x * 0.45);
      officeCam.position.lerp(camTarget, Math.min(1, dt * 6));
      officeCam.lookAt(lookTarget);

      techGroup.visible = true;
      if (activeCharRig && activeCharRig.userData.animate) activeCharRig.userData.animate(now, false, true);
      renderer.render(officeScene, officeCam);
      return;
    }

    // Active Walking & Proximity Check in Office
    const p = techGroup.position;
    let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    let dz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const chase = false;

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
      if (Math.hypot(dx, dz) < 0.22) {
        if (player.target.next) {
          player.target = player.target.next;
          dx = player.target.x - p.x;
          dz = player.target.z - p.z;
        } else {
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
    }

    const len = Math.hypot(dx, dz);
    const isMoving = len > 0.001;
    if (isMoving) {
      const prevX = p.x, prevZ = p.z;
      const speed = 6.8;
      p.x += (dx / len) * speed * dt;
      p.z += (dz / len) * speed * dt;
      resolveOfficeCollision(p, 0.48);
      techGroup.rotation.y = Math.atan2(dx, dz);
      // If click-to-walk is blocked against a desk/partition, gently clear stuck target
      if (player.target && Math.hypot(p.x - prevX, p.z - prevZ) < 0.003) {
        player.stuckTime = (player.stuckTime || 0) + dt;
        if (player.stuckTime > 0.45) { player.target = null; player.stuckTime = 0; }
      } else {
        player.stuckTime = 0;
      }
    }

    // Physical 3D Staircase Elevation & Seamless Floor Transition (Walk up/down directly!)
    if (p.x >= STAIR.minX && p.x <= STAIR.maxX && p.z >= STAIR.entryZ) {
      const prog = clampNum((p.z - STAIR.entryZ) / (STAIR.endZ - STAIR.entryZ), 0, 1);
      const targetY = activeFloor === 1 ? (prog * 2.15) : (-prog * 1.95);
      p.y += (targetY - p.y) * Math.min(1, dt * 16);
      if (prog >= 0.84 && now > stairCooldownUntil) {
        switchFloor(activeFloor === 1 ? 2 : 1, true);
        renderer.render(officeScene, officeCam);
        return;
      }
    } else if (Math.abs(p.y) > 0.005) {
      p.y += (0 - p.y) * Math.min(1, dt * 14);
    } else {
      p.y = 0;
    }

    // Animate articulated arms, legs, knees & head!
    if (activeCharRig && activeCharRig.userData.animate) {
      activeCharRig.userData.animate(now, isMoving);
    }

    let nearIdx = -1;
    for (let i = 0; i < desks.length; i++) {
      if (desks[i].floor === activeFloor && pcs[i] && Math.hypot(p.x - desks[i].standX, p.z - desks[i].standZ) < 1.25) {
        nearIdx = i;
        break;
      }
    }

    if ((fpView || chase) && isMoving && player.target) player.yaw = techGroup.rotation.y;
    if (chase) techGroup.rotation.y = player.yaw;
    techGroup.visible = !fpView;

    if (fpView) {
      officeCam.position.set(p.x, p.y + 1.82, p.z);
      officeCam.lookAt(p.x + Math.sin(player.yaw), p.y + 1.70, p.z + Math.cos(player.yaw));
    } else if (chase) {
      const sx = Math.sin(player.yaw), sz = Math.cos(player.yaw);
      officeCam.position.lerp(new THREE.Vector3(clampNum(p.x - sx * 4.8, OFFICE_MIN_X + 0.8, OFFICE_MAX_X - 0.8), 4.0, clampNum(p.z - sz * 4.8, -8.8, 8.8)), Math.min(1, dt * 8));
      officeCam.lookAt(p.x + sx * 1.5, 1.2, p.z + sz * 1.5);
    } else {
      // 1:1 horizontal tracking all the way to both far-left & far-right walls so character is ALWAYS framed!
      const camX = clampNum(p.x, OFFICE_MIN_X + 3.0, OFFICE_MAX_X - 3.0);
      officeCam.position.lerp(new THREE.Vector3(camX, 15.2, 14.8 + p.z * 0.42), Math.min(1, dt * 7));
      officeCam.lookAt(camX, 0.30, p.z * 0.35);
    }

    if (room && now - player.sentAt > 110) {
      player.sentAt = now;
      sendPresence({
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        ry: Math.round(techGroup.rotation.y * 100) / 100,
        floor: activeFloor,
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
     BOOTSTRAP & SPLASH SCREEN SEQUENCE
     ========================================================================= */
  function runSplashScreen() {
    const splash = $('splash-screen');
    const fill = $('splash-fill');
    const status = $('splash-status');
    const skip = $('splash-skip');
    if (!splash) { showMainMenu(); return; }

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(autoTimer);
      window.removeEventListener('keydown', onSplashKey);
      splash.classList.add('done');
      showMainMenu();
    };
    const onSplashKey = e => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') finish();
    };

    const steps = [
      [35, 'Memuat...'],
      [75, 'Memuat...'],
      [100, 'Siap!']
    ];
    steps.forEach(([pct, msg], idx) => {
      setTimeout(() => {
        if (finished) return;
        if (fill) fill.style.width = pct + '%';
        if (status) status.textContent = msg;
        if (pct >= 100 && skip) skip.hidden = false;
      }, 220 + idx * 380);
    });

    const autoTimer = setTimeout(finish, 1550);
    window.addEventListener('keydown', onSplashKey);
    splash.addEventListener('click', finish);
    if (skip) skip.onclick = e => { e.stopPropagation(); finish(); };
  }

  setCharacter(chosenChar);
  applyQuality();
  onResize();
  setHudVisible(false);
  requestAnimationFrame(animate);
  runSplashScreen();
})();
