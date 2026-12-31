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
     2. REALISTIC 3D OFFICE SCENE
     ========================================================================= */
  const officeScene = new THREE.Scene();
  officeScene.background = new THREE.Color('#0c1322');
  officeScene.fog = new THREE.Fog('#0c1322', 26, 58);
  if (studioEnv) officeScene.environment = studioEnv;

  const officeCam = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  officeCam.position.set(0, 16.2, 16.8);
  officeCam.lookAt(0, 0, 0.4);

  const officeLights = Environment.setupOfficeLights(officeScene);
  const officeDust = Environment.createAmbientDust(officeScene, 90, { x: 21, y: 3.6, z: 18, size: 0.08 });
  const officeFX = Environment.createFXEmitter(officeScene, 95);

  // Expanded Spacious Office Floor (22 x 19 units!)
  const OFFICE_W = 22.0, OFFICE_D = 19.0;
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

  // Outer Architectural Walls, Baseboards, Upper Trim & Structural Pilasters
  const wallMat = pbr('#313e52', 0.04, 0.84);
  const sideWallMat = pbr('#283446', 0.04, 0.86);
  const trimDarkMat = pbr('#182130', 0.28, 0.52);
  box(officeScene, OFFICE_W, 3.35, 0.32, wallMat, 0, 1.675, -OFFICE_D / 2 - 0.16).receiveShadow = true;
  box(officeScene, OFFICE_W, 0.20, 0.38, trimDarkMat, 0, 0.10, -OFFICE_D / 2 - 0.13);
  box(officeScene, OFFICE_W, 0.14, 0.38, trimDarkMat, 0, 3.32, -OFFICE_D / 2 - 0.13);
  const sideWalls = [
    box(officeScene, 0.32, 3.35, OFFICE_D, sideWallMat, -OFFICE_W / 2 - 0.16, 1.675, 0),
    box(officeScene, 0.32, 3.35, OFFICE_D, sideWallMat, OFFICE_W / 2 + 0.16, 1.675, 0),
    box(officeScene, OFFICE_W, 3.35, 0.32, sideWallMat, 0, 1.675, OFFICE_D / 2 + 0.16)
  ];
  sideWalls.forEach(w => (w.visible = false));

  // Architectural Structural Pilasters along Back Wall aligned with Glass Partitions
  [-10.75, -3.4, 3.4, 10.75].forEach(cx => {
    box(officeScene, 0.42, 3.35, 0.38, pbr('#243042', 0.14, 0.72), cx, 1.675, -OFFICE_D / 2 + 0.04);
    box(officeScene, 0.06, 2.2, 0.05, new THREE.MeshBasicMaterial({ color: '#e6c28b' }), cx, 1.75, -OFFICE_D / 2 + 0.24);
  });

  // Panoramic City-Skyline Office Windows with Aluminum Mullions, Sills & Warm Light Beams
  const skylineMat = new THREE.MeshBasicMaterial({ map: Textures.windowSkyline() });
  [-7.1, 7.1].forEach(wx => {
    // Deep recessed frame + window sill + overhead blind pelmet
    box(officeScene, 4.35, 1.78, 0.12, trimDarkMat, wx, 1.84, -OFFICE_D / 2 + 0.04);
    box(officeScene, 4.50, 0.09, 0.26, pbr('#475569', 0.35, 0.48), wx, 0.94, -OFFICE_D / 2 + 0.10);
    box(officeScene, 4.35, 0.16, 0.18, trimDarkMat, wx, 2.74, -OFFICE_D / 2 + 0.07);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(4.12, 1.56), skylineMat);
    pane.position.set(wx, 1.84, -OFFICE_D / 2 + 0.108);
    officeScene.add(pane);
    // Vertical aluminum mullions
    [-1.35, 0, 1.35].forEach(mx => {
      box(officeScene, 0.06, 1.58, 0.08, M.darkMetal, wx + mx, 1.84, -OFFICE_D / 2 + 0.11);
    });
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 4.2),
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
  // 2D ORIENTED BOUNDING BOX COLLISION SYSTEM (Zero clipping through desks/walls!)
  // =========================================================================
  const officeColliders = [];
  function addCollider(x, z, hx, hz, ry = 0) {
    officeColliders.push({ x, z, hx, hz, ry, cos: Math.cos(-ry), sin: Math.sin(-ry) });
  }

  function resolveOfficeCollision(pos, radius = 0.46) {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < officeColliders.length; i++) {
        const c = officeColliders[i];
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        // Transform player center into collider local frame
        const lx = dx * c.cos - dz * c.sin;
        const lz = dx * c.sin + dz * c.cos;

        const cx = Math.max(-c.hx, Math.min(c.hx, lx));
        const cz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ox = lx - cx;
        let oz = lz - cz;
        const distSq = ox * ox + oz * oz;

        if (distSq < radius * radius) {
          if (distSq < 1e-6) {
            // Center is inside box: push out along nearest edge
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
          // Rotate push vector back to world space
          const invCos = c.cos, invSin = -c.sin;
          pos.x += ox * invCos - oz * invSin;
          pos.z += ox * invSin + oz * invCos;
        }
      }
      // Keep cleanly inside expanded outer walls
      pos.x = Math.max(-OFFICE_W / 2 + 0.75, Math.min(OFFICE_W / 2 - 0.75, pos.x));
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

    officeScene.add(pg);
    addCollider(x, z, len / 2 + 0.06, 0.12, ry);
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

  // 4. Sekat Studio Desain (Tengah-Kanan)
  addPartition(4.8, 0.2, 3.8, Math.PI / 2, 'cubicle');

  // 5. Sekat Kayu Modern Front-Office (Sisi Kiri-Depan & Kanan-Depan)
  addPartition(-3.1, 6.2, 3.4, Math.PI / 2, 'slat');
  addPartition(3.1, 6.2, 3.4, Math.PI / 2, 'slat');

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
  function addFloorZone(x, z, w, d, mat, borderHex = null) {
    if (borderHex) {
      const border = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.16, d + 0.16), pbr(borderHex, 0.2, 0.7));
      border.rotation.x = -Math.PI / 2;
      border.position.set(x, 0.004, z);
      border.receiveShadow = true;
      officeScene.add(border);
    }
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(x, 0.008, z);
    zone.receiveShadow = true;
    officeScene.add(zone);
  }

  // Executive Room Carpet (Back-Left), Data Center Anti-Static Raised Floor (Back-Right)
  addFloorZone(-7.1, -6.5, 6.4, 5.2, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#1e2c3e', '#2a3d54'), roughness: 0.92 }), '#475569');
  addFloorZone( 7.2, -6.5, 6.8, 5.6, new THREE.MeshStandardMaterial({ map: Textures.raisedServerFloor(), roughness: 0.55, metalness: 0.30 }), '#0d9488');
  // Middle Cubicle & Design Studio Carpet Pads + Front Reception Rug
  addFloorZone(-7.8, -0.2, 5.2, 4.3, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#213042', '#2d4057'), roughness: 0.92 }), '#334155');
  addFloorZone( 7.7, -0.1, 5.2, 4.3, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#233140', '#314559'), roughness: 0.92 }), '#334155');
  addFloorZone( 0.0,  5.9, 5.4, 3.8, new THREE.MeshStandardMaterial({ map: Textures.officeCarpet('#1d2e3d', '#294052'), roughness: 0.92 }), '#0f766e');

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

  // Executive Credenza & Bookshelf against Back-Left Wall (well clear of Manager Desk!)
  const credenza = new THREE.Group();
  credenza.position.set(-7.1, 0, -9.05);
  box(credenza, 2.95, 0.78, 0.54, pbr('#3b281c', 0.08, 0.46), 0, 0.39, 0);
  box(credenza, 2.84, 0.04, 0.56, pbr('#5c3d28', 0.08, 0.44), 0, 0.79, 0);
  // Books & Award Plaque on Credenza
  ['#0f766e', '#b91c1c', '#1d4ed8', '#d97706'].forEach((bc, bIdx) => {
    box(credenza, 0.11, 0.32, 0.24, pbr(bc, 0.08, 0.7), -1.05 + bIdx * 0.13, 0.96, -0.04);
  });
  cyl(credenza, 0.09, 0.28, M.gold, 0.85, 0.94, 0);
  officeScene.add(credenza);
  addCollider(-7.1, -9.05, 1.52, 0.34, 0);

  // Layered Modern Office Plants (Ceramic Planter + Wood Stem + Clustered Foliage!)
  function addOfficePlant(px, pz, scale = 1.0, withCollider = true) {
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    pg.scale.setScalar(scale);
    // Ceramic pot + dark soil + rim
    cyl(pg, 0.32, 0.52, pbr('#d6cfc2', 0.06, 0.65), 0, 0.26, 0);
    cyl(pg, 0.34, 0.06, pbr('#b8b0a0', 0.06, 0.60), 0, 0.51, 0);
    cyl(pg, 0.29, 0.04, pbr('#2e1f14', 0.04, 0.92), 0, 0.52, 0);
    // Multi-stem woody trunk + lush clustered foliage layers
    cyl(pg, 0.045, 0.52, pbr('#5c3a21', 0.05, 0.85), 0, 0.74, 0);
    const leafMat1 = pbr('#1b6b43', 0.06, 0.72);
    const leafMat2 = pbr('#248252', 0.06, 0.68);
    [[0, 1.18, 0, 0.42, leafMat1], [-0.22, 0.98, 0.16, 0.30, leafMat2], [0.22, 1.02, -0.14, 0.32, leafMat2], [0.14, 1.28, 0.18, 0.26, leafMat1], [-0.16, 1.24, -0.16, 0.28, leafMat1]].forEach(([lx, ly, lz, lr, lm]) => {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(lr, 1), lm);
      puff.position.set(lx, ly, lz);
      puff.scale.set(1.08, 0.82, 1.08);
      puff.castShadow = true;
      pg.add(puff);
    });
    officeScene.add(pg);
    if (withCollider) addCollider(px, pz, 0.42 * scale, 0.42 * scale, 0);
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
  const scrOkMats = [0, 1, 2].map(v => new THREE.MeshBasicMaterial({ map: Textures.pcScreenTex(false, v) }));
  const scrBadMat = new THREE.MeshBasicMaterial({ map: Textures.pcScreenTex(true) });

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

  // Print & Filing Hub (Right Wall: Steel Filing Cabinet + Enterprise Multifunction Copier)
  const printHub = new THREE.Group();
  printHub.position.set(10.20, 0, 3.3);
  box(printHub, 0.74, 1.56, 1.02, M.darkMetal, 0, 0.78, -0.58);
  for (let dr = 0; dr < 3; dr++) box(printHub, 0.05, 0.36, 0.84, M.nickel, -0.37, 0.32 + dr * 0.46, -0.58);
  // Multifunction Office Copier/Printer
  box(printHub, 0.78, 0.96, 0.86, pbr('#94a3b8', 0.12, 0.52), 0, 0.48, 0.58);
  box(printHub, 0.74, 0.16, 0.82, M.pvcDark, 0, 1.04, 0.58);
  box(printHub, 0.06, 0.14, 0.28, new THREE.MeshBasicMaterial({ color: '#38bdf8' }), -0.39, 0.96, 0.42);
  officeScene.add(printHub);
  addCollider(10.20, 3.3, 0.50, 1.10, 0);

  // Mobile Agile / Network Topology Whiteboard near Design Studio (Right-Mid)
  const wbGroup = new THREE.Group();
  wbGroup.position.set(9.85, 0, -2.55);
  wbGroup.rotation.y = -0.52;
  [-0.78, 0.78].forEach(lx => {
    cyl(wbGroup, 0.035, 1.92, M.darkMetal, lx, 0.96, 0);
    box(wbGroup, 0.08, 0.06, 0.48, M.pvcDark, lx, 0.03, 0);
  });
  box(wbGroup, 1.66, 1.14, 0.07, M.darkMetal, 0, 1.48, 0);
  const wbPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.04), new THREE.MeshBasicMaterial({ map: Textures.whiteboardTex() }));
  wbPlane.position.set(0, 1.48, 0.042);
  wbGroup.add(wbPlane);
  officeScene.add(wbGroup);
  addCollider(9.85, -2.55, 0.88, 0.30, -0.52);

  // Guest Waiting Lounge Sofas (Front-Left & Front-Right corners, cleanly out of walkways!)
  [[-9.55, 7.25, 0.55, '#1e3a5f'], [9.55, 7.25, -0.55, '#1b4332']].forEach(([sx, sz, sry, scol]) => {
    const sofa = new THREE.Group();
    sofa.position.set(sx, 0, sz);
    sofa.rotation.y = sry;
    const fabMat = pbr(scol, 0.04, 0.86);
    box(sofa, 1.56, 0.34, 0.74, fabMat, 0, 0.25, 0);
    box(sofa, 1.56, 0.52, 0.16, fabMat, 0, 0.62, -0.29);
    [-0.72, 0.72].forEach(ax => box(sofa, 0.14, 0.46, 0.74, fabMat, ax, 0.38, 0));
    // Accent cushion + sleek walnut legs
    box(sofa, 0.30, 0.26, 0.12, pbr('#d97706', 0.04, 0.88), -0.44, 0.54, -0.14).rotation.z = 0.16;
    [[-0.66, -0.28], [0.66, -0.28], [-0.66, 0.28], [0.66, 0.28]].forEach(([lx, lz]) => {
      cyl(sofa, 0.03, 0.10, M.darkMetal, lx, 0.05, lz);
    });
    officeScene.add(sofa);
    addCollider(sx, sz, 0.84, 0.44, sry);
  });

  const OFFICE_LAYOUT = [
    // Back Row (3 distinct rooms: Ruang Manajer, Area HRD Tengah, Ruang Server & Ops)
    { x: -7.1, z: -6.7, ry: 0.20,  w: 2.85, d: 1.38, finish: 'espresso', style: 'l_exec',         dual: true,  prop: 'lamp' },
    { x:  0.0, z: -6.6, ry: 0.0,   w: 2.40, d: 1.24, finish: 'oak',      style: 'classic_drawer', dual: false, prop: 'folders' },
    { x:  6.3, z: -6.3, ry: -0.35, w: 2.75, d: 1.34, finish: 'slate',    style: 'u_ops',          dual: true,  prop: 'tablet' },
    // Middle Row (Kubikel Keuangan, Pod Developer, Studio Desain)
    { x: -7.4, z: -0.2, ry: 1.57,  w: 2.45, d: 1.26, finish: 'walnut',   style: 'pod_glass',      dual: false, prop: 'folders' },
    { x: -1.4, z: -0.2, ry: 0.0,   w: 2.65, d: 1.30, finish: 'slate',    style: 'standing_shelf', dual: true,  prop: 'mug' },
    { x:  7.3, z: -0.1, ry: -1.57, w: 2.65, d: 1.32, finish: 'oak',      style: 'creative_trestle', dual: false, prop: 'plant' },
    // Front Row (Admin Printer, Marketing Island, Front-Office CS Reception Counter)
    { x: -6.8, z:  5.8, ry: 0.32,  w: 2.35, d: 1.24, finish: 'teak',     style: 'classic_drawer', dual: false, prop: 'printer' },
    { x:  0.0, z:  5.9, ry: 0.0,   w: 2.55, d: 1.28, finish: 'walnut',   style: 'pod_glass',      dual: false, prop: 'mug' },
    { x:  6.8, z:  5.8, ry: -0.36, w: 2.70, d: 1.34, finish: 'slate',    style: 'counter_cs',     dual: true,  prop: 'notes' }
  ];

  const desks = [];
  const deskClickTargets = [];

  OFFICE_LAYOUT.forEach((cfg, i) => {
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
      // Grand Executive L-Desk with Return Wing, Modesty Panel & Drawer Pedestal
      const wing = box(g, 1.05, 0.11, 1.50, topMat, -cfg.w * 0.5 - 0.36, 0.88, 0.42);
      wing.receiveShadow = true;
      box(g, 0.10, 0.86, 1.32, M.darkMetal, -cfg.w * 0.5 - 0.80, 0.43, 0.42);
      box(g, cfg.w - 0.2, 0.56, 0.06, topMat, 0, 0.52, -cfg.d * 0.45);
      box(g, 0.56, 0.84, cfg.d - 0.16, M.pvcDark, cfg.w * 0.36, 0.42, 0);
      addCollider(cfg.x - 1.55, cfg.z + 0.35, 0.62, 0.82, cfg.ry);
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

    // ATX Mid-Tower PC
    const towerX = cfg.w * 0.34;
    box(g, 0.36, 0.76, 0.68, M.pvcBlack, towerX, 1.32, -0.10);
    const towerLed = box(g, 0.08, 0.04, 0.03, new THREE.MeshBasicMaterial({ color: '#22c55e' }), towerX, 1.60, 0.245);

    // Primary IPS Monitor + Optional Secondary Monitor (Dual Setup!)
    const okMat = scrOkMats[i % scrOkMats.length];
    box(g, 1.16, 0.74, 0.08, M.pvcBlack, -0.18, 1.48, -0.24);
    cyl(g, 0.05, 0.26, M.darkMetal, -0.18, 1.04, -0.26);
    box(g, 0.40, 0.03, 0.26, M.darkMetal, -0.18, 0.95, -0.24);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.64), okMat);
    screen.position.set(-0.18, 1.48, -0.195);
    g.add(screen);

    if (cfg.dual) {
      const m2 = new THREE.Group();
      m2.position.set(-0.98, 1.46, -0.06);
      m2.rotation.y = 0.42;
      box(m2, 0.78, 0.58, 0.07, M.pvcBlack, 0, 0, 0);
      const s2 = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.50), scrOkMats[(i + 1) % scrOkMats.length]);
      s2.position.set(0, 0, 0.04);
      m2.add(s2);
      g.add(m2);
    }

    // Extended Desk Pad + Realistic Keyboard + Mouse
    box(g, 1.46, 0.010, 0.48, pbr('#141e2e', 0.06, 0.85), -0.08, 0.942, 0.22);
    box(g, 0.80, 0.036, 0.28, kbTopMat, -0.20, 0.958, 0.24);
    box(g, 0.26, 0.012, 0.24, pbr('#0f766e', 0.05, 0.8), 0.36, 0.948, 0.24);
    const mouse = new THREE.Mesh(GEO.sph, M.pvcDark);
    mouse.scale.set(0.058, 0.038, 0.09);
    mouse.position.set(0.36, 0.966, 0.24);
    g.add(mouse);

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
      cyl(g, 0.11, 0.16, pbr('#d6cfc2', 0.08, 0.68), -0.88, 1.01, -0.18);
      const suc = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), pbr('#15803d', 0.05, 0.7));
      suc.position.set(-0.88, 1.15, -0.18);
      g.add(suc);
      box(g, 0.38, 0.02, 0.28, M.pvcBlack, -0.84, 0.948, 0.24);
    }
    if (cfg.prop === 'printer') {
      box(g, 0.48, 0.26, 0.38, pbr('#94a3b8', 0.12, 0.5), -0.78, 1.06, -0.12);
    }
    if (cfg.prop === 'tablet' || cfg.prop === 'notes') {
      box(g, 0.32, 0.02, 0.22, M.pvcBlack, -0.84, 0.948, 0.26);
      box(g, 0.26, 0.022, 0.17, new THREE.MeshBasicMaterial({ color: '#0ea5e9' }), -0.84, 0.951, 0.26);
    }

    // Ergonomic Office Swivel Chair (with Armrests & Casters) + Seated Unique Office Worker
    const chairColor = ['#1e293b', '#273549', '#312e81', '#14532d', '#3f3f46'][i % 5];
    const chairPivot = new THREE.Group();
    chairPivot.position.set(-0.14, 0, 0.96);
    g.add(chairPivot);

    box(chairPivot, 0.64, 0.09, 0.60, pbr(chairColor, 0.1, 0.7), 0, 0.56, 0);
    box(chairPivot, 0.60, 0.66, 0.08, pbr(chairColor, 0.1, 0.75), 0, 0.93, 0.28);
    // Ergonomic armrests
    [-0.34, 0.34].forEach(ax => {
      box(chairPivot, 0.05, 0.22, 0.05, M.pvcDark, ax, 0.67, 0.04);
      box(chairPivot, 0.07, 0.04, 0.34, M.pvcBlack, ax, 0.79, 0.04);
    });
    cyl(chairPivot, 0.045, 0.48, M.nickel, 0, 0.30, 0);
    box(chairPivot, 0.62, 0.04, 0.08, M.pvcBlack, 0, 0.06, 0);
    box(chairPivot, 0.08, 0.04, 0.62, M.pvcBlack, 0, 0.06, 0);

    const worker = Characters.buildOfficeWorker(i);
    worker.position.set(0, 0, -0.02);
    chairPivot.add(worker);

    // Solid OBB Collider covering Desk + Seated Chair/Employee so player NEVER walks through them!
    const localCenterOffset = new THREE.Vector3(0, 0, 0.34).applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.ry);
    addCollider(cfg.x + localCenterOffset.x, cfg.z + localCenterOffset.z, cfg.w * 0.52, cfg.d * 0.52 + 0.52, cfg.ry);

    // Red Fault Diamond Beacon + Employee & PC Name Tag
    const mark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.30, 0),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', roughness: 0.2, metalness: 0.3 })
    );
    mark.position.set(-0.14, 2.82, 0.10);
    g.add(mark);

    const numTag = Hardware.makeLabelSprite(`PC ${i + 1} | ${workerMeta.name}`, '#0f172a', '#475569');
    numTag.scale.set(1.50, 0.25, 1);
    numTag.position.set(-0.14, 2.30, 0.10);
    g.add(numTag);

    const hitBox = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
    hitBox.scale.set(cfg.w + 0.3, 2.4, cfg.d + 1.0);
    hitBox.position.set(0, 1.2, 0.35);
    hitBox.userData.deskIdx = i;
    g.add(hitBox);
    deskClickTargets.push(hitBox);

    // World-space approach spot cleanly outside the desk/chair collider
    const localStand = new THREE.Vector3(0, 0, cfg.d * 0.5 + 1.38);
    localStand.applyAxisAngle(new THREE.Vector3(0, 1, 0), cfg.ry);
    const standPos = new THREE.Vector3(cfg.x + localStand.x, 0, cfg.z + localStand.z);
    resolveOfficeCollision(standPos, 0.52);

    officeScene.add(g);
    desks.push({
      idx: i,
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
    part.hit.userData.sub = `Terpasang di ${sock.label} (seret keluar untuk mencabut)`;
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
      <section class="menu-shell" role="dialog" aria-label="Menu Utama Server Down 3D">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
          <span class="tag tier-0">Three.js WebGL</span>
          <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--muted)">10 Level | 30 Kasus IT</span>
        </div>
        <h1 class="menu-brand">SERVER DOWN! <span>3D</span></h1>
        <p class="menu-tagline">Tangani tiket gangguan jaringan, pasang komponen keras ke port 3D, dan pulihkan seluruh PC kantor.</p>

        <div class="menu-meta">
          <div>
            <div>Teknisi Aktif</div>
            <strong>${charObj.name}</strong>
          </div>
          <div style="text-align:right">
            <div>Rekor Tertinggi</div>
            <strong style="color:var(--warn)">${best}</strong>
          </div>
        </div>

        <nav class="menu-nav" aria-label="Navigasi menu utama">
          <button class="primary" id="mm-play">
            <span>Mulai Bermain (Level ${level})</span>
            <span style="font-family:var(--font-mono);font-size:12px">PLAY</span>
          </button>
          <button id="mm-levels">
            <span>Pilih Karakter & Level</span>
            <span style="color:var(--muted);font-size:12px">1-10</span>
          </button>
          <button id="mm-guide">
            <span>Panduan & Kontrol</span>
            <span style="color:var(--muted);font-size:12px">Info</span>
          </button>
          <button id="mm-settings">
            <span>Pengaturan Grafis & Suara</span>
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
    $('mm-levels').onclick = () => { SFX.click(); showMenuCard(); };
    $('mm-guide').onclick = () => { SFX.click(); showGuideCard(); };
    $('mm-settings').onclick = () => { SFX.click(); showSettingsCard(); };
    $('mm-play').focus();
    renderMultiplayerPanel();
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
      <section class="card card-menu" role="dialog" aria-label="Pilih Karakter dan Level">
        <div class="card-header">
          <div>
            <h2 class="card-title">Pilih Karakter & Level</h2>
            <p class="card-subtitle">Tentukan teknisi pilihan Anda dan tingkat kesulitan kasus IT.</p>
          </div>
          <button class="ghost" id="btn-back-mm" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali (Esc)</button>
        </div>

        <div class="section-label" style="margin-top:6px">Karakter Teknisi</div>
        <div class="char-grid">
          ${Characters.LIST.map((c, i) => `
            <button class="char-btn" data-char="${i}" aria-pressed="${i === chosenChar}">
              <img class="char-avatar" src="${Characters.PORTRAITS[i]}" alt="${c.name}">
              <span>${c.name}</span>
            </button>
          `).join('')}
        </div>

        <div class="section-label">Level Permainan</div>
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
      <section class="card card-menu" role="dialog" aria-label="Panduan dan Kontrol">
        <div class="card-header">
          <div>
            <h2 class="card-title">Panduan & Kontrol</h2>
            <p class="card-subtitle">Alur kerja teknisi IT di ruang kantor dan meja perbaikan 3D</p>
          </div>
          <button class="ghost" id="btn-guide-back" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali (Esc)</button>
        </div>
        <ul class="guide-list">
          <li><strong>1. Datangi Karyawan di Kantor 3D</strong>Gunakan <span class="kbd">WASD</span> / <span class="kbd">Panah</span> atau klik langsung PC bertanda merah yang karyawannya melambai.</li>
          <li><strong>2. Diagnosis Tiket Percakapan</strong>Baca keluhan karyawan, temuan lapangan, dan artikel referensi teknis, lalu pilih tindakan yang tepat (atau tekan <span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span>).</li>
          <li><strong>3. Pasang & Cabut Komponen di Meja Servis 3D</strong>Seret kabel/RAM/SSD dari alas ESD langsung ke port yang cocok (atau klik komponen lalu klik port). Untuk mencabut kabel, tarik keluar dari port.</li>
          <li><strong>4. Pintasan Cepat Keyboard</strong><span class="kbd">V</span> Ubah Kamera | <span class="kbd">Q</span>/<span class="kbd">E</span> Putar Meja Servis | <span class="kbd">F</span> Layar Penuh | <span class="kbd">Esc</span> Tutup Kartu</li>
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
      <section class="card card-menu" role="dialog" aria-label="Pengaturan Game">
        <div class="card-header">
          <div>
            <h2 class="card-title">Pengaturan</h2>
            <p class="card-subtitle">Sesuaikan performa WebGL dan preferensi audio perangkat Anda</p>
          </div>
          <button class="ghost" id="btn-set-back" style="min-height:36px;padding:4px 12px;font-size:12.5px">Kembali (Esc)</button>
        </div>

        <div class="setting-row">
          <div>
            <div style="font-weight:700">Kualitas Grafis WebGL</div>
            <div style="font-size:12px;color:var(--muted)">Ringan optimal untuk laptop; Tinggi untuk bayangan 2K & DPR tajam</div>
          </div>
          <button id="set-gfx">${highQuality ? 'Tinggi' : 'Ringan'}</button>
        </div>

        <div class="setting-row">
          <div>
            <div style="font-weight:700">Efek Suara Mekanik</div>
            <div style="font-size:12px;color:var(--muted)">Bunyi klik konektor, kunci port, dan notifikasi</div>
          </div>
          <button id="set-sfx">${SFX.muted ? 'Mati' : 'Aktif'}</button>
        </div>

        <div class="setting-row">
          <div>
            <div style="font-weight:700">Mode Layar Penuh</div>
            <div style="font-size:12px;color:var(--muted)">Tampilkan simulasi 3D penuh satu layar</div>
          </div>
          <button id="set-fs">${document.fullscreenElement ? 'Keluar' : 'Aktifkan'}</button>
        </div>

        <div class="setting-row" style="margin-bottom:0">
          <div>
            <div style="font-weight:700">Rekor Skor Tersimpan (${best})</div>
            <div style="font-size:12px;color:var(--muted)">Hapus rekor skor lokal di browser ini</div>
          </div>
          <button class="danger" id="set-reset" ${best === 0 ? 'disabled' : ''}>Reset Rekor</button>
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
    const picked = shuffle(Cases.DATA[t]).slice(0, faults);
    pcs = shuffle([...picked, ...Array(9 - faults).fill(null)]);
    rand = Math.random;

    techGroup.position.set(0, 0, 2.6);
    resolveOfficeCollision(techGroup.position, 0.5);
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
    setHudVisible(true);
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
    const wMeta = desks[idx].workerMeta;
    const optOrder = shuffle([0, 1, 2]);

    const layer = $('card-layer');
    layer.className = 'side-right';
    layer.innerHTML = `
      <section class="card card-ticket" role="dialog" aria-label="Tiket Perbaikan PC ${idx + 1}">
        <div class="card-header">
          <div>
            <h2 class="card-title">Tiket PC ${idx + 1}: ${wMeta.name}</h2>
            <p class="card-subtitle">Divisi ${wMeta.dept} | Analisis keluhan & temuan teknis</p>
          </div>
          <span class="tag tier-${t}">${Cases.TIER[t]}</span>
        </div>

        <div class="ticket-box">
          <div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:4px">${wMeta.name} (${wMeta.dept}) berkata:</div>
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
    if (benchState.triggerReaction && benchState.activeCase) {
      benchState.triggerReaction(benchState.stepIdx, benchState.activeCase.bench.steps.length);
    }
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
      const dHit = raycaster.intersectObjects(deskClickTargets, false)[0];
      if (dHit) {
        const idx = dHit.object.userData.deskIdx;
        const d = desks[idx];
        player.target = { x: d.standX, z: d.standZ, openIdx: pcs[idx] ? idx : -1 };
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

    // Subtle living server rack telemetry LED blink inside Data Center
    for (let k = 0; k < serverRackLeds.length; k++) {
      const rl = serverRackLeds[k];
      const on = Math.sin(now * 0.0045 + rl.phase) > -0.35;
      rl.mat.color.setHex(on ? (k % 3 === 0 ? 0x38bdf8 : 0x22c55e) : 0x1e293b);
    }

    let firstFaultDesk = null;
    desks.forEach((d, i) => {
      const bad = !!pcs[i];
      const isTalkingNow = (mode === 'ticket' && activeTicketIdx === i);
      d.screen.material = bad ? scrBadMat : d.okMat;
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
      // Smooth front-hemisphere architectural glide showcasing windows, NOC wall & glass rooms!
      const a = now / 7500;
      officeCam.position.set(
        Math.sin(a) * 10.8,
        9.4 + Math.sin(a * 0.7) * 1.0,
        14.2 + Math.cos(a * 1.2) * 1.6
      );
      officeCam.lookAt(-1.4, 0.85, -0.8);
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

    // Animate articulated arms, legs, knees & head!
    if (activeCharRig && activeCharRig.userData.animate) {
      activeCharRig.userData.animate(now, isMoving);
    }

    let nearIdx = -1;
    for (let i = 0; i < desks.length; i++) {
      if (pcs[i] && Math.hypot(p.x - desks[i].standX, p.z - desks[i].standZ) < 1.25) {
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
      officeCam.position.lerp(new THREE.Vector3(clampNum(p.x - sx * 4.8, -10.2, 10.2), 4.0, clampNum(p.z - sz * 4.8, -8.8, 8.8)), Math.min(1, dt * 8));
      officeCam.lookAt(p.x + sx * 1.5, 1.2, p.z + sz * 1.5);
    } else {
      officeCam.position.lerp(new THREE.Vector3(p.x * 0.38, 15.6, 15.2 + p.z * 0.35), Math.min(1, dt * 6));
      officeCam.lookAt(p.x * 0.32, 0.25, 0.2 + p.z * 0.25);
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
      [28, 'Mengompilasi refleksi studio Three.js...'],
      [64, 'Membangun ruang kantor & karakter 3D...'],
      [100, 'Siap dimainkan']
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
