/* =========================================================================
   SMOOTH TRIANGLE-MESH 3D CHARACTERS (Realistic Low-Poly Organic Anatomy)
   - Uses sculpted LatheGeometry triangle meshes with smooth vertex normals
     (zero blocky Roblox boxes, yet super lightweight & shared across rigs!)
   - Distinct male/female silhouettes, heights, skin tones, hairstyles, outfits
   - 5 unique playable technicians + 9 completely unique seated office workers
   - Animations: Walk cycle, Idle, Typing, Waving for help, Talking & Listening!
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Characters = (() => {
  const { pbr, box, cyl } = SD.Connectors;

  /* =========================================================================
     SHARED SMOOTH SCULPTED TRIANGLE-MESH GEOMETRIES (Created once, reused!)
     ========================================================================= */
  function lathe(pts, segs = 18) {
    const v = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
    const g = new THREE.LatheGeometry(v, segs);
    g.computeVertexNormals();
    return g;
  }

  // Smooth hemispherical-capped capsule limb LatheGeometry (ZERO pinched joints or gaps when bent 90 deg!)
  function capsuleLathe(rTop, rMid, rBot, len, segs = 16) {
    const pts = [];
    // Top hemispherical dome (center at y = 0, radius = rTop)
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * (Math.PI / 2);
      pts.push([Math.max(0.001, Math.sin(a) * rTop), Math.cos(a) * rTop]);
    }
    // Contoured mid-limb profile
    pts.push([rMid, -len * 0.46]);
    // Bottom hemispherical dome (center at y = -len, radius = rBot)
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * (Math.PI / 2);
      pts.push([Math.max(0.001, Math.cos(a) * rBot), -len - Math.sin(a) * rBot]);
    }
    return lathe(pts, segs);
  }

  const MESH = {
    // Organic contoured human head (soft chin -> jaw -> cheeks -> rounded cranium)
    head: lathe([
      [0.01, -0.20], [0.085, -0.185], [0.148, -0.125], [0.186, -0.045],
      [0.196, 0.035], [0.193, 0.115], [0.168, 0.182], [0.105, 0.222], [0.01, 0.238]
    ], 24),

    // Mathematically exact offset hair shell (+0.024 clearance above forehead -> ZERO clipping!)
    hairCap: lathe([
      [0.214, 0.068], [0.222, 0.118], [0.198, 0.194], [0.134, 0.244], [0.01, 0.264]
    ], 24),

    // Smooth curved back-hair profile (hugs skull & curves softly inward at nape/shoulders, not a stiff cone)
    hairBackLong: lathe([
      [0.188, -0.32], [0.216, -0.24], [0.222, -0.10], [0.220, 0.05], [0.212, 0.12]
    ], 22),
    hairBackBob: lathe([
      [0.184, -0.15], [0.214, -0.09], [0.220, 0.02], [0.214, 0.11]
    ], 22),

    // Open-back curved hair shells (theta covers back & sides cleanly, face 100% open!)
    hairDrapeLong: new THREE.CylinderGeometry(0.214, 0.202, 0.34, 20, 1, true, Math.PI * 0.44, Math.PI * 1.12),
    hairDrapeBob: new THREE.CylinderGeometry(0.214, 0.196, 0.19, 20, 1, true, Math.PI * 0.44, Math.PI * 1.12),
    hijabDrape: lathe([
      [0.245, 0.0], [0.222, 0.12], [0.192, 0.24], [0.168, 0.31]
    ], 20),

    // Smooth neck with gentle collar flare
    neck: lathe([
      [0.108, 0.0], [0.078, 0.04], [0.074, 0.11], [0.078, 0.15]
    ], 16),

    // Sculpted Male Torso (natural tailored shoulders -> chest -> tapered waist)
    torsoM: lathe([
      [0.01, 0.0], [0.186, 0.01], [0.196, 0.13], [0.218, 0.29],
      [0.252, 0.44], [0.242, 0.53], [0.145, 0.58], [0.01, 0.59]
    ], 22),

    // Sculpted Female Torso (natural waist -> soft shoulders)
    torsoF: lathe([
      [0.01, 0.0], [0.195, 0.01], [0.168, 0.16], [0.206, 0.34],
      [0.222, 0.46], [0.202, 0.53], [0.130, 0.57], [0.01, 0.58]
    ], 22),

    // Smooth Pelvis / Hips
    pelvis: lathe([
      [0.01, -0.09], [0.175, -0.08], [0.208, 0.0], [0.194, 0.08], [0.01, 0.09]
    ], 20),

    // Seamless Hemispherical-Capped Limbs (forearm nests cleanly inside sleeve -> ZERO elbow Z-fighting!)
    upperArm: capsuleLathe(0.075, 0.069, 0.062, 0.28, 16),
    forearm:  capsuleLathe(0.054, 0.050, 0.039, 0.25, 16),
    thigh:    capsuleLathe(0.098, 0.092, 0.078, 0.36, 16),
    calf:     capsuleLathe(0.078, 0.074, 0.052, 0.35, 16),

    // Sculpted Palm, Articulated Finger, Thumb, Soft Button Nose, Shoe & Eye
    hand: new THREE.SphereGeometry(0.052, 14, 12),
    finger: capsuleLathe(0.0105, 0.0095, 0.008, 0.044, 10),
    thumb: capsuleLathe(0.013, 0.0115, 0.0095, 0.038, 10),
    joint: new THREE.SphereGeometry(0.056, 12, 10),
    shoeUpper: new THREE.SphereGeometry(0.10, 16, 12),
    nose: new THREE.SphereGeometry(0.024, 12, 10),
    eye: new THREE.SphereGeometry(1, 12, 10)
  };

  // Sculpted Anatomical 3rd-Person Hand (flat palm + 4 gently curved fingers + seated thumb, zero floating nubs!)
  function buildCharacterHand(parent, mSkin, side, dirZ = 1) {
    const hg = new THREE.Group();
    // Smooth wrist-to-palm contoured oval
    addMesh(hg, MESH.hand, mSkin, 0, -0.036, 0, 0.56, 0.92, 0.86);
    // 4 closely nested graduated fingers with natural relaxed inward curl
    const fSpecs = [
      { z:  dirZ * 0.026, len: 0.96 }, // Index
      { z:  dirZ * 0.009, len: 1.08 }, // Middle
      { z: -dirZ * 0.008, len: 0.98 }, // Ring
      { z: -dirZ * 0.024, len: 0.80 }  // Pinky
    ];
    fSpecs.forEach(fs => {
      const f = addMesh(hg, MESH.finger, mSkin, 0, -0.072, fs.z, 1, fs.len, 1);
      f.rotation.z = -side * 0.22; // Gentle relaxed natural finger curl toward palm
    });
    // Thumb seated flush into front-inner edge of palm (never detached!)
    const th = addMesh(hg, MESH.thumb, mSkin, -side * 0.016, -0.038, dirZ * 0.032, 1, 1, 1);
    th.rotation.x = dirZ * -0.42;
    th.rotation.z = -side * 0.25;
    parent.add(hg);
    return hg;
  }

  function addMesh(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* =========================================================================
     5 UNIQUE PLAYABLE IT TECHNICIANS
     ========================================================================= */
  const LIST = [
    {
      name: 'Super IT', role: 'Lead Engineer', gender: 'M', scale: 1.03,
      shirt: '#b8432a', jacket: '#8f301d', pants: '#1f2937', skin: '#c88d65',
      hair: '#1e1916', accent: '#f59e0b', shoe: '#111827', style: 'hero'
    },
    {
      name: 'Budi', role: 'SysAdmin', gender: 'M', scale: 1.00,
      shirt: '#2563eb', jacket: '#1e40af', pants: '#1e293b', skin: '#be8359',
      hair: '#171411', accent: '#38bdf8', shoe: '#0f172a', style: 'glasses'
    },
    {
      name: 'Rina', role: 'NetSec Specialist', gender: 'F', scale: 0.96,
      shirt: '#0d9488', jacket: '#0f766e', pants: '#1e293b', skin: '#dca882',
      hair: '#4c1d6e', accent: '#2dd4bf', shoe: '#1e1b4b', style: 'long'
    },
    {
      name: 'Robo', role: 'Diagnostic Bot', gender: 'M', scale: 1.02,
      shirt: '#8b99ab', jacket: '#5c6b7d', pants: '#475569', skin: '#b6c2d1',
      hair: '#334155', accent: '#22c55e', shoe: '#1e293b', style: 'robo'
    },
    {
      name: 'Ninja IT', role: 'Incident Responder', gender: 'M', scale: 0.99,
      shirt: '#18181b', jacket: '#0f1117', pants: '#0f172a', skin: '#c4895e',
      hair: '#09090b', accent: '#ef4444', shoe: '#09090b', style: 'ninja'
    }
  ];

  /* =========================================================================
     9 COMPLETELY UNIQUE SEATED OFFICE EMPLOYEES (No duplicates!)
     ========================================================================= */
  const OFFICE_WORKERS = [
    { name: 'Pak Hendra', dept: 'Manajer',     gender: 'M', scale: 1.04, top: '#2b3648', inner: '#bae6fd', pants: '#18202c', skin: '#c28c68', hair: '#64748b', accent: '#0284c7', hairStyle: 'parted',   glasses: true,  outfit: 'blazer' },
    { name: 'Sari',       dept: 'Keuangan',    gender: 'F', scale: 0.95, top: '#881337', inner: '#fecdd3', pants: '#1f2937', skin: '#dfb18d', hair: '#e8dfd3', accent: '#f59e0b', hairStyle: 'hijab',    glasses: false, outfit: 'blouse' },
    { name: 'Dimas',      dept: 'Developer',   gender: 'M', scale: 1.01, top: '#3f6212', inner: '#ecfccb', pants: '#18181b', skin: '#b2774f', hair: '#161311', accent: '#22c55e', hairStyle: 'messy',    glasses: false, outfit: 'hoodie' },
    { name: 'Nadia',      dept: 'Desain UI',   gender: 'F', scale: 0.96, top: '#b45309', inner: '#f8fafc', pants: '#1e293b', skin: '#e6ba98', hair: '#4a2515', accent: '#fbbf24', hairStyle: 'bob',      glasses: false, outfit: 'cardigan' },
    { name: 'Raka',       dept: 'Admin',       gender: 'M', scale: 0.98, top: '#1d4ed8', inner: '#dbeafe', pants: '#334155', skin: '#a36b47', hair: '#111111', accent: '#38bdf8', hairStyle: 'buzz',     glasses: false, outfit: 'polo' },
    { name: 'Dewi',       dept: 'HRD',         gender: 'F', scale: 0.97, top: '#0f766e', inner: '#ccfbf1', pants: '#1e293b', skin: '#d19874', hair: '#231712', accent: '#2dd4bf', hairStyle: 'bun',      glasses: true,  outfit: 'blouse' },
    { name: 'Fajar',      dept: 'Marketing',   gender: 'M', scale: 1.02, top: '#9a3412', inner: '#f1f5f9', pants: '#27272a', skin: '#c98f66', hair: '#362318', accent: '#fb923c', hairStyle: 'pompadour',glasses: false, outfit: 'vest' },
    { name: 'Putri',      dept: 'CS Support',  gender: 'F', scale: 0.94, top: '#6d28d9', inner: '#ede9fe', pants: '#1e1b4b', skin: '#d9a480', hair: '#1c1411', accent: '#a78bfa', hairStyle: 'ponytail', headset: true,  outfit: 'polo' },
    { name: 'Bambang',    dept: 'Operasional', gender: 'M', scale: 1.03, top: '#166534', inner: '#dcfce7', pants: '#1f2937', skin: '#9a6341', hair: '#1a1a1a', accent: '#4ade80', hairStyle: 'cap',      glasses: false, outfit: 'shirt' },
    { name: 'Gilang',     dept: 'Multimedia',     gender: 'M', scale: 1.00, top: '#4d7c0f', inner: '#f7fee7', pants: '#18181b', skin: '#b97e57', hair: '#1e1510', accent: '#a3e635', hairStyle: 'messy',    headset: true,  outfit: 'hoodie' },
    { name: 'Tari',       dept: 'Akuntansi',      gender: 'F', scale: 0.95, top: '#9f1239', inner: '#fff1f2', pants: '#1e293b', skin: '#e0b390', hair: '#2c1810', accent: '#fb7185', hairStyle: 'bob',      glasses: true,  outfit: 'blazer' },
    { name: 'Kevin',      dept: 'Produk & Biz',   gender: 'M', scale: 1.02, top: '#1e3a8a', inner: '#e0f2fe', pants: '#27272a', skin: '#cca07a', hair: '#291d16', accent: '#38bdf8', hairStyle: 'parted',   glasses: false, outfit: 'vest' },
    { name: 'Reza',       dept: 'Developer',      gender: 'M', scale: 1.01, top: '#1e293b', inner: '#38bdf8', pants: '#0f172a', skin: '#b8825c', hair: '#111827', accent: '#38bdf8', hairStyle: 'messy',    glasses: true,  outfit: 'hoodie' },
    { name: 'Bagas',      dept: 'Developer',      gender: 'M', scale: 1.02, top: '#065f46', inner: '#d1fae5', pants: '#18181b', skin: '#c08760', hair: '#2a1d15', accent: '#34d399', hairStyle: 'buzz',     headset: true,  outfit: 'polo' },
    { name: 'Clara',      dept: 'UI/UX',          gender: 'F', scale: 0.95, top: '#c2410c', inner: '#ffedd5', pants: '#1e293b', skin: '#e5bc9c', hair: '#3b2012', accent: '#fb923c', hairStyle: 'ponytail', glasses: false, outfit: 'cardigan' },
    { name: 'Sinta',      dept: 'UI/UX',          gender: 'F', scale: 0.94, top: '#7e22ce', inner: '#f3e8ff', pants: '#1f2937', skin: '#dfb28e', hair: '#261712', accent: '#c084fc', hairStyle: 'bob',      glasses: true,  outfit: 'blouse' },
    { name: 'Ardi',       dept: 'Cyber Security', gender: 'M', scale: 1.00, top: '#0f172a', inner: '#22d3ee', pants: '#090d16', skin: '#a8724e', hair: '#1c1917', accent: '#22d3ee', hairStyle: 'pompadour',headset: true,  outfit: 'hoodie' },
    { name: 'Maya',       dept: 'Cyber Security', gender: 'F', scale: 0.96, top: '#1e40af', inner: '#dbeafe', pants: '#111827', skin: '#dca882', hair: '#0f172a', accent: '#38bdf8', hairStyle: 'hijab',    glasses: true,  outfit: 'blazer' },
    { name: 'Pak Yoga',   dept: 'Supervisor',     gender: 'M', scale: 1.03, top: '#334155', inner: '#fef3c7', pants: '#1e293b', skin: '#b67d58', hair: '#3f3f46', accent: '#f59e0b', hairStyle: 'parted',   glasses: true,  outfit: 'vest' },
    { name: 'Bu Ratna',   dept: 'Manager',        gender: 'F', scale: 0.98, top: '#78350f', inner: '#fef9c3', pants: '#1c1917', skin: '#d8a682', hair: '#3f2e24', accent: '#fbbf24', hairStyle: 'bun',      glasses: true,  outfit: 'blazer' }
  ];

  // Shared helper to sculpt warm, expressive facial features & clean hair facing `dirZ` (+1 player, -1 worker)
  function buildSculptedHead(headGroup, opts, dirZ = 1) {
    const mSkin = pbr(opts.skin, 0.0, 0.68);
    const mHair = new THREE.MeshStandardMaterial({
      color: opts.hair,
      metalness: 0.06,
      roughness: 0.56,
      side: THREE.DoubleSide
    });
    const mAccent = pbr(opts.accent, 0.22, 0.42);
    const mIris = pbr('#1a1615', 0.10, 0.24);
    const mWhite = pbr('#f8fafc', 0.02, 0.30);
    const mCatchlight = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const hs = opts.hairStyle || 'short';
    const earsCovered = (hs === 'long' || hs === 'bob' || hs === 'hijab');

    // Neck & Contoured Head
    addMesh(headGroup, MESH.neck, mSkin, 0, -0.02, 0, 1, 1, 1);
    addMesh(headGroup, MESH.head, mSkin, 0, 0.24, 0, 1.02, 1.0, 1.05);

    // Sculpted Ears (tucked cleanly & omitted when covered by long hair / bob / hijab so ears NEVER poke through hair!)
    if (!earsCovered) {
      [-0.190, 0.190].forEach(ex => {
        addMesh(headGroup, MESH.eye, mSkin, ex, 0.235, -0.015 * dirZ, 0.028, 0.048, 0.022);
      });
    }

    // Soft Rounded Button Nose & Warm Expressive Eyes with Specular Catchlights
    addMesh(headGroup, MESH.nose, mSkin, 0, 0.222, 0.192 * dirZ, 0.92, 0.78, 0.98);

    [-0.068, 0.068].forEach(ex => {
      addMesh(headGroup, MESH.eye, mWhite, ex, 0.262, 0.175 * dirZ, 0.031, 0.033, 0.014);
      addMesh(headGroup, MESH.eye, mIris, ex, 0.261, 0.185 * dirZ, 0.020, 0.022, 0.012);
      // Tiny bright eye catchlight makes characters feel alive & friendly!
      const gl = new THREE.Mesh(MESH.eye, mCatchlight);
      gl.position.set(ex + 0.007, 0.269, 0.194 * dirZ);
      gl.scale.set(0.006, 0.006, 0.004);
      headGroup.add(gl);
      const brow = addMesh(headGroup, MESH.eye, mHair, ex, 0.308, 0.182 * dirZ, 0.038, 0.009, 0.010);
      brow.rotation.z = ex > 0 ? -0.06 * dirZ : 0.06 * dirZ;
    });

    // Subtle Warm Smile (sits softly flush with lower face)
    addMesh(headGroup, MESH.eye, pbr('#9c5a4c', 0.02, 0.65), 0, 0.156, 0.176 * dirZ, 0.036, 0.008, 0.008);

    // Sculpted Hairstyles / Hijab / Cap (zero skull clipping, zero ear poke-through, tapered silhouettes!)
    if (hs === 'hijab') {
      addMesh(headGroup, MESH.hairCap, mHair, 0, 0.24, -0.008 * dirZ, 1.04, 1.02, 1.08);
      const hWrap = addMesh(headGroup, MESH.hairDrapeBob, mHair, 0, 0.20, -0.005 * dirZ, 1.04, 1.18, 1.08);
      hWrap.rotation.y = dirZ > 0 ? 0 : Math.PI;
      addMesh(headGroup, MESH.hijabDrape, mHair, 0, -0.06, -0.008 * dirZ, 1.02, 1.0, 0.90);
    } else if (hs === 'cap') {
      addMesh(headGroup, MESH.hairCap, mAccent, 0, 0.245, 0, 1.04, 1.02, 1.08);
      const visor = addMesh(headGroup, MESH.eye, mAccent, 0, 0.325, 0.18 * dirZ, 0.165, 0.018, 0.125);
      visor.rotation.x = dirZ * 0.12;
    } else {
      // Smooth crown hair cap
      addMesh(headGroup, MESH.hairCap, mHair, 0, 0.24, -0.006 * dirZ, 1.02, 1.0, 1.05);
      // Clean back-of-head nape coverage
      const backHair = addMesh(headGroup, MESH.hairDrapeBob, mHair, 0, 0.258, -0.008 * dirZ, 0.99, 0.68, 1.03);
      backHair.rotation.y = dirZ > 0 ? 0 : Math.PI;

      if (hs === 'parted' || hs === 'pompadour') {
        const wave = addMesh(headGroup, MESH.eye, mHair, 0.02, 0.448, 0.04 * dirZ, 0.172, 0.055, 0.150);
        wave.rotation.z = -0.08;
      } else if (hs === 'messy') {
        // Smooth modern textured swept quiff (no separate bumpy blobs!)
        const quiff = addMesh(headGroup, MESH.eye, mHair, 0.01, 0.442, 0.055 * dirZ, 0.176, 0.056, 0.148);
        quiff.rotation.x = dirZ * 0.12;
        quiff.rotation.z = 0.08;
      } else if (hs === 'bob' || hs === 'long') {
        // Contoured curved hair drape + soft face-framing side locks (replaces stiff cylinder lampshade!)
        const drapeGeo = hs === 'long' ? MESH.hairDrapeLong : MESH.hairDrapeBob;
        const drapeY = hs === 'long' ? 0.14 : 0.215;
        const drape = addMesh(headGroup, drapeGeo, mHair, 0, drapeY, -0.012 * dirZ, 1.02, 1.0, 1.05);
        drape.rotation.y = dirZ > 0 ? 0 : Math.PI;
        // Soft tapered side-locks framing cheeks smoothly
        const lockH = hs === 'long' ? 0.19 : 0.11;
        const lockY = hs === 'long' ? 0.16 : 0.22;
        [-0.178, 0.178].forEach(lx => {
          const lock = addMesh(headGroup, MESH.eye, mHair, lx, lockY, 0.055 * dirZ, 0.055, lockH, 0.072);
          lock.rotation.z = lx > 0 ? 0.08 : -0.08;
        });
        // Soft curved forehead side-swept bangs
        const bangs = addMesh(headGroup, MESH.eye, mHair, 0.03, 0.372, 0.122 * dirZ, 0.155, 0.044, 0.082);
        bangs.rotation.z = -0.14;
      } else if (hs === 'bun') {
        addMesh(headGroup, MESH.eye, mHair, 0, 0.455, -0.11 * dirZ, 0.090, 0.080, 0.090);
        addMesh(headGroup, MESH.eye, mAccent, 0, 0.428, -0.09 * dirZ, 0.094, 0.018, 0.094);
      } else if (hs === 'ponytail') {
        const tail = addMesh(headGroup, MESH.calf, mHair, 0, 0.30, -0.21 * dirZ, 0.90, 0.72, 0.90);
        tail.rotation.x = dirZ * 0.35;
        addMesh(headGroup, MESH.eye, mAccent, 0, 0.32, -0.19 * dirZ, 0.05, 0.03, 0.05);
      }
    }

    // Accessories (Glasses / Headset)
    if (opts.glasses) {
      [-0.072, 0.072].forEach(gx => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 18), mIris);
        rim.position.set(gx, 0.264, 0.206 * dirZ);
        headGroup.add(rim);
      });
      box(headGroup, 0.045, 0.012, 0.012, mIris, 0, 0.268, 0.206 * dirZ);
    }
    if (opts.headset) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.015, 8, 22, Math.PI), mAccent);
      band.position.set(0, 0.27, 0);
      headGroup.add(band);
      [-0.215, 0.215].forEach(ex => {
        const cup = cyl(headGroup, 0.055, 0.04, mIris, ex, 0.245, 0);
        cup.rotation.z = Math.PI / 2;
      });
      const mic = cyl(headGroup, 0.009, 0.19, mIris, -0.15, 0.19, 0.12 * dirZ);
      mic.rotation.x = dirZ * 1.05;
      mic.rotation.z = -0.35;
    }
  }

  /* =========================================================================
     PLAYABLE TECHNICIAN RIG (Smooth Triangle Meshes + Walk/Idle/Listen!)
     ========================================================================= */
  function buildCharacterRig(idx) {
    const c = LIST[idx] || LIST[0];
    const root = new THREE.Group();
    root.scale.setScalar(c.scale || 1.0);

    // Subtle grounded AO contact shadow disc (blends with real PCF directional shadow!)
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.20, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.012;
    root.add(shadowDisc);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const isRobo = c.style === 'robo';
    const mShirt = pbr(c.shirt, isRobo ? 0.72 : 0.06, isRobo ? 0.30 : 0.74);
    const mJacket = pbr(c.jacket, isRobo ? 0.78 : 0.08, isRobo ? 0.28 : 0.68);
    const mPants = pbr(c.pants, isRobo ? 0.68 : 0.05, isRobo ? 0.34 : 0.78);
    const mSkin = pbr(c.skin, isRobo ? 0.76 : 0.0, isRobo ? 0.26 : 0.68);
    const mAccent = pbr(c.accent, 0.28, 0.36, { emissive: isRobo ? c.accent : '#000000' });
    const mShoe = pbr(c.shoe, 0.14, 0.52);
    const mWhite = pbr('#e2e8f0', 0.05, 0.5);
    const mDark = pbr('#111827', 0.2, 0.45);

    // 1. SMOOTH SCULPTED LEGS (Hip -> Tapered Thigh -> Knee -> Curved Calf -> Rounded Sneaker)
    const legs = [-1, 1].map(side => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.135, 0.78, 0);
      bodyPivot.add(hip);

      addMesh(hip, MESH.thigh, mPants, 0, 0, 0, 1, 1, 1);

      const knee = new THREE.Group();
      knee.position.set(0, -0.37, 0);
      hip.add(knee);

      addMesh(knee, MESH.calf, mPants, 0, 0, 0, 1, 1, 1);
      // Rounded ergonomic sneaker + white rubber sole
      addMesh(knee, MESH.shoeUpper, mShoe, 0, -0.36, 0.04, 0.85, 0.48, 1.48);
      addMesh(knee, MESH.shoeUpper, mWhite, 0, -0.39, 0.04, 0.89, 0.22, 1.54);

      return { hip, knee, side };
    });

    // 2. SMOOTH PELVIS, UTILITY BELT & SCULPTED TORSO
    addMesh(bodyPivot, MESH.pelvis, mPants, 0, 0.81, 0, 1.05, 1.0, 0.76);
    cyl(bodyPivot, 0.21, 0.055, mDark, 0, 0.87, 0).scale.set(0.22, 0.055, 0.165);
    box(bodyPivot, 0.08, 0.06, 0.03, pbr('#d97706', 0.8, 0.25), 0, 0.87, 0.165);

    const torso = new THREE.Group();
    torso.position.set(0, 0.87, 0);
    bodyPivot.add(torso);

    const torsoGeo = c.gender === 'F' ? MESH.torsoF : MESH.torsoM;
    addMesh(torso, torsoGeo, mJacket, 0, 0, 0, 1.04, 1.0, 0.72);
    // Inner shirt placket & ID Lanyard Card
    if (isRobo) {
      box(torso, 0.28, 0.18, 0.04, mDark, 0, 0.34, 0.175);
      box(torso, 0.22, 0.11, 0.045, mAccent, 0, 0.34, 0.18);
    } else {
      addMesh(torso, MESH.pelvis, mShirt, 0, 0.34, 0.14, 0.38, 2.2, 0.28);
      box(torso, 0.11, 0.15, 0.018, mWhite, 0.02, 0.28, 0.185);
      box(torso, 0.085, 0.035, 0.022, mAccent, 0.02, 0.325, 0.19);
    }

    // 3. SEAMLESS CAPSULE ARMS (Tailored Sleeve Cuff -> Forearm -> Sculpted 5-Finger Hand, zero elbow Z-fighting!)
    const armX = c.gender === 'F' ? 0.238 : 0.272;
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * armX, 0.485, 0);
      torso.add(shoulder);

      addMesh(shoulder, MESH.upperArm, mJacket, 0, 0, 0, 1, 1, 1);
      // Clean tailored short-sleeve cuff ring at elbow so skin forearm nests inside without Z-fighting
      cyl(shoulder, 0.064, 0.026, mJacket, 0, -0.27, 0);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);

      const armSkinMat = c.style === 'ninja' ? mJacket : mSkin;
      addMesh(elbow, MESH.forearm, armSkinMat, 0, 0, 0, 1, 1, 1);
      if (side === 1) cyl(elbow, 0.043, 0.032, mAccent, 0, -0.21, 0); // ESD wrist strap
      const handGrp = buildCharacterHand(elbow, mSkin, side, 1);
      handGrp.position.set(0, -0.245, 0);

      return { shoulder, elbow, side };
    });

    // 4. HEAD (Smooth Organic Human or Sleek Visor Bot)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.58, 0);
    torso.add(headGroup);

    if (isRobo) {
      addMesh(headGroup, MESH.neck, mDark, 0, -0.02, 0);
      addMesh(headGroup, MESH.head, mSkin, 0, 0.24, 0, 1.12, 0.96, 1.05);
      box(headGroup, 0.34, 0.13, 0.05, mDark, 0, 0.26, 0.18);
      [-0.085, 0.085].forEach(ex => box(headGroup, 0.085, 0.05, 0.055, mAccent, ex, 0.26, 0.185));
      cyl(headGroup, 0.018, 0.18, mJacket, 0, 0.52, 0);
      addMesh(headGroup, MESH.eye, pbr('#ef4444', 0.2, 0.2, { emissive: '#ef4444' }), 0, 0.62, 0, 0.048, 0.048, 0.048);
    } else {
      buildSculptedHead(headGroup, {
        skin: c.skin,
        hair: c.hair,
        accent: c.accent,
        hairStyle: c.style === 'long' ? 'long' : c.style === 'glasses' ? 'parted' : 'short',
        glasses: c.style === 'glasses',
        headset: c.style === 'hero'
      }, 1);

      if (c.style === 'ninja') {
        addMesh(headGroup, MESH.eye, mDark, 0, 0.17, 0.11, 0.185, 0.095, 0.14);
        const hb = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.026, 8, 22), mAccent);
        hb.rotation.x = Math.PI / 2;
        hb.position.set(0, 0.36, -0.005);
        headGroup.add(hb);
      }
    }

    // Procedural Animation Controller: Walk, Idle, and Conversing/Listening!
    root.userData.animate = (now, isMoving, isConversing = false) => {
      if (isMoving) {
        const t = now * 0.011;
        const swing = Math.sin(t) * 0.58;
        legs[0].hip.rotation.x = swing;
        legs[1].hip.rotation.x = -swing;
        legs[0].knee.rotation.x = Math.max(0, -Math.cos(t) * 0.52);
        legs[1].knee.rotation.x = Math.max(0, Math.cos(t) * 0.52);

        arms[0].shoulder.rotation.x = -swing * 0.72;
        arms[0].shoulder.rotation.z = 0.06;
        arms[1].shoulder.rotation.x = swing * 0.72;
        arms[1].shoulder.rotation.z = -0.06;
        arms[0].elbow.rotation.x = -0.26 - Math.max(0, swing) * 0.22;
        arms[1].elbow.rotation.x = -0.26 - Math.max(0, -swing) * 0.22;

        bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.065;
        torso.rotation.z = Math.cos(t) * 0.03;
        torso.rotation.x = 0.05;
        headGroup.rotation.y = Math.sin(t * 0.5) * 0.04;
        headGroup.rotation.x = 0;
      } else if (isConversing) {
        // Relaxed, natural human consultation posture (left arm resting at side, right hand gently gesturing!)
        const t = now * 0.0036;
        legs[0].hip.rotation.x *= 0.85;
        legs[1].hip.rotation.x *= 0.85;
        legs[0].knee.rotation.x *= 0.85;
        legs[1].knee.rotation.x *= 0.85;

        arms[0].shoulder.rotation.x = -0.06;
        arms[0].shoulder.rotation.z = 0.08;
        arms[0].elbow.rotation.x = -0.22;

        arms[1].shoulder.rotation.x = -0.28 + Math.sin(t * 1.2) * 0.09;
        arms[1].shoulder.rotation.z = -0.10;
        arms[1].elbow.rotation.x = -0.82 + Math.cos(t * 1.2) * 0.12;

        bodyPivot.position.y = Math.sin(t * 0.7) * 0.008;
        torso.rotation.x = 0.03;
        torso.rotation.z = 0;
        headGroup.rotation.x = 0.05 + Math.sin(t * 1.1) * 0.08;
        headGroup.rotation.y = Math.sin(t * 0.6) * 0.06;
      } else {
        const br = Math.sin(now * 0.0024);
        legs[0].hip.rotation.x *= 0.82;
        legs[1].hip.rotation.x *= 0.82;
        legs[0].knee.rotation.x *= 0.82;
        legs[1].knee.rotation.x *= 0.82;
        arms[0].shoulder.rotation.x = br * 0.03;
        arms[0].shoulder.rotation.z = 0.06;
        arms[1].shoulder.rotation.x = -br * 0.03;
        arms[1].shoulder.rotation.z = -0.06;
        arms[0].elbow.rotation.x = -0.14;
        arms[1].elbow.rotation.x = -0.14;
        bodyPivot.position.y = br * 0.01;
        torso.rotation.z = 0;
        torso.rotation.x = 0;
        headGroup.rotation.y = Math.sin(now * 0.001) * 0.08;
        headGroup.rotation.x = 0;
      }
    };

    return root;
  }

  /* =========================================================================
     9 UNIQUE SEATED OFFICE WORKERS (Smooth Anatomy + Typing / Waving / Talking!)
     ========================================================================= */
  function buildOfficeWorker(idx) {
    const w = OFFICE_WORKERS[idx % OFFICE_WORKERS.length];
    const root = new THREE.Group();
    root.scale.setScalar(w.scale || 1.0);

    const mTop = pbr(w.top, 0.05, 0.74);
    const mInner = pbr(w.inner, 0.04, 0.68);
    const mPants = pbr(w.pants, 0.05, 0.78);
    const mSkin = pbr(w.skin, 0.0, 0.68);
    const mAccent = pbr(w.accent, 0.22, 0.44);
    const mDark = pbr('#111827', 0.16, 0.45);
    const mWhite = pbr('#e2e8f0', 0.04, 0.5);

    // Seamless Seated Hips + Capsule Thighs + Calves + Grounded Sneakers (ergonomic height so forearms clear desk!)
    addMesh(root, MESH.pelvis, mPants, 0, 0.73, 0.01, 1.02, 0.92, 0.86);
    [-0.125, 0.125].forEach(lx => {
      const thigh = addMesh(root, MESH.thigh, mPants, lx, 0.73, -0.02, 0.96, 1.02, 0.96);
      thigh.rotation.x = Math.PI / 2;
      addMesh(root, MESH.calf, mPants, lx, 0.73, -0.39, 0.96, 1.62, 0.96);
      addMesh(root, MESH.shoeUpper, mDark, lx, 0.08, -0.43, 0.78, 0.44, 1.35);
    });

    // Smooth Contoured Torso (distinct M/F silhouette!)
    const torso = new THREE.Group();
    torso.position.set(0, 0.76, 0.01);
    root.add(torso);

    const torsoGeo = w.gender === 'F' ? MESH.torsoF : MESH.torsoM;
    addMesh(torso, torsoGeo, mTop, 0, 0, 0, 1.02, 0.98, 0.72);

    if (w.outfit === 'blazer' || w.outfit === 'cardigan' || w.outfit === 'vest') {
      addMesh(torso, MESH.pelvis, mInner, 0, 0.34, -0.135, 0.36, 2.0, 0.28);
      if (w.outfit === 'blazer') {
        box(torso, 0.042, 0.26, 0.025, mAccent, 0, 0.28, -0.165);
      }
    } else if (w.outfit === 'hoodie') {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.045, 10, 18), mTop);
      hood.rotation.x = Math.PI / 2;
      hood.position.set(0, 0.51, 0.02);
      torso.add(hood);
    } else {
      box(torso, 0.095, 0.125, 0.018, mWhite, -0.09, 0.31, -0.165);
    }

    // Seamless Articulated Capsule Arms (angled ergonomically ABOVE tabletop onto keyboard!)
    const armX = w.gender === 'F' ? 0.230 : 0.260;
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * armX, 0.47, 0);
      torso.add(shoulder);

      const sleeveMat = w.outfit === 'vest' ? mInner : mTop;
      addMesh(shoulder, MESH.upperArm, sleeveMat, 0, 0, 0, 0.96, 0.96, 0.96);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      shoulder.add(elbow);

      const foreMat = (w.outfit === 'polo' || w.outfit === 'shirt') ? mSkin : sleeveMat;
      if (foreMat !== sleeveMat) cyl(shoulder, 0.062, 0.024, sleeveMat, 0, -0.255, 0);
      addMesh(elbow, MESH.forearm, foreMat, 0, 0, 0, 0.96, 0.96, 0.96);
      if (foreMat === sleeveMat) cyl(elbow, 0.042, 0.022, foreMat, 0, -0.23, 0); // Long-sleeve wrist cuff
      // Sculpted 5-finger hand poised naturally over keyboard / gesturing
      const handPivot = new THREE.Group();
      handPivot.position.set(0, -0.24, 0);
      const hMesh = buildCharacterHand(handPivot, mSkin, side, -1);
      hMesh.rotation.y = side * (Math.PI / 2); // Palm naturally oriented downward when typing!
      elbow.add(handPivot);

      shoulder.rotation.x = 0.44;
      elbow.rotation.x = 1.32;
      return { shoulder, elbow, handPivot, side };
    });

    // Smooth Sculpted Head facing -Z
    const head = new THREE.Group();
    head.position.set(0, 0.56, 0);
    torso.add(head);
    buildSculptedHead(head, w, -1);

    const phase = idx * 1.43;
    root.userData.animate = (now, isBroken, isTalking = false) => {
      if (isTalking) {
        // Natural seated conversation posture: left arm relaxed on lap, right hand gently explaining!
        const t = now * 0.0052 + phase;
        arms[0].shoulder.rotation.x = 0.22;
        arms[0].shoulder.rotation.z = -0.10;
        arms[0].elbow.rotation.x = 1.02;
        arms[0].handPivot.rotation.x = 0;

        arms[1].shoulder.rotation.x = 0.34 + Math.sin(t * 1.1) * 0.14;
        arms[1].shoulder.rotation.z = 0.14;
        arms[1].elbow.rotation.x = 1.05 + Math.cos(t * 1.1) * 0.16;
        arms[1].handPivot.rotation.x = 0;

        head.rotation.y = Math.sin(t * 0.55) * 0.14;
        head.rotation.x = -0.04 + Math.sin(t * 0.9) * 0.07;
        torso.rotation.x = -0.03;
      } else if (isBroken) {
        // Visibly waving right arm for IT support!
        const wave = Math.sin(now * 0.0085 + phase);
        arms[1].shoulder.rotation.x = 2.62;
        arms[1].shoulder.rotation.z = -0.24 + wave * 0.36;
        arms[1].elbow.rotation.x = 0.24;
        arms[1].handPivot.rotation.x = 0;
        arms[0].shoulder.rotation.x = 0.44;
        arms[0].shoulder.rotation.z = -0.08;
        arms[0].elbow.rotation.x = 1.24;
        arms[0].handPivot.rotation.x = 0;
        head.rotation.y = Math.sin(now * 0.0032 + phase) * 0.42;
        head.rotation.x = -0.10;
        torso.rotation.x = -0.04;
      } else {
        // Authentic keyboard typing + occasional right-hand mouse movement cleanly ABOVE desk!
        const t = now * 0.001 + phase;
        const usingMouse = Math.sin(t * 0.55) > 0.58;
        const tapL = Math.abs(Math.sin(t * 13.5)) * 0.055;
        const tapR = usingMouse ? 0 : Math.abs(Math.sin(t * 14.8 + 1.1)) * 0.055;

        // Left arm angled slightly inward over left half of keyboard
        arms[0].shoulder.rotation.x = 0.46;
        arms[0].shoulder.rotation.z = -0.14;
        arms[0].elbow.rotation.x = 1.30 + tapL;
        arms[0].handPivot.rotation.x = -0.15 + tapL * 2.4;

        // Right arm alternates smoothly between keyboard typing and sliding right onto mouse!
        const mouseShift = usingMouse ? -0.14 + Math.sin(t * 2.6) * 0.04 : 0.12;
        arms[1].shoulder.rotation.x = usingMouse ? 0.48 + Math.cos(t * 2.2) * 0.03 : 0.46;
        arms[1].shoulder.rotation.z += (mouseShift - arms[1].shoulder.rotation.z) * 0.12;
        arms[1].elbow.rotation.x = (usingMouse ? 1.26 : 1.30) + tapR;
        arms[1].handPivot.rotation.x = -0.15 + tapR * 2.4;

        head.rotation.y = Math.sin(t * 0.9) * 0.12;
        head.rotation.x = 0.10 + Math.sin(t * 1.6) * 0.025;
        torso.rotation.x = 0.03;
      }
    };

    return root;
  }

  /* =========================================================================
     1ST-PERSON WORKBENCH HANDS (Shoulder-Connected Sleeve + Curved Articulated Fingers!)
     ========================================================================= */
  function populateFirstPersonHands(fpHands, idx) {
    const c = LIST[idx] || LIST[0];
    const isRobo = c.style === 'robo';
    const mSleeve = pbr(c.jacket, isRobo ? 0.72 : 0.06, isRobo ? 0.30 : 0.68);
    const mCuff = pbr(c.shirt, 0.06, 0.62);
    const mSkin = pbr(c.skin, isRobo ? 0.74 : 0.0, isRobo ? 0.28 : 0.66);
    const mDark = pbr('#111827', 0.22, 0.42);

    // Sleek compact tailored wrist cuff (like VR / PC Building Sim hands -> NEVER blocks the screen!)
    const cuffGeo = new THREE.CylinderGeometry(0.095, 0.118, 0.22, 16);
    cuffGeo.rotateX(Math.PI / 2);

    fpHands.forEach((h, i) => {
      const side = i ? 1 : -1;
      h.clear();

      // Natural ergonomic scale & slight pronation roll
      const roll = new THREE.Group();
      roll.scale.setScalar(0.84);
      roll.rotation.z = -side * 0.20;
      h.add(roll);

      // Compact tailored jacket cuff + crisp shirt edge + sculpted wrist (zero broomstick pipe!)
      const cuff = new THREE.Mesh(cuffGeo, mSleeve);
      cuff.position.set(0, -0.01, 0.34);
      cuff.castShadow = true;
      roll.add(cuff);
      cyl(roll, 0.098, 0.06, mCuff, 0, -0.008, 0.22).rotation.x = Math.PI / 2;
      cyl(roll, 0.088, 0.18, mSkin, 0, -0.006, 0.11).rotation.x = Math.PI / 2;

      // Sleek Smartwatch (left) or Grounded ESD Wrist Strap (right) flush on wrist
      if (side < 0) {
        cyl(roll, 0.104, 0.065, mDark, 0, -0.006, 0.14).rotation.x = Math.PI / 2;
        box(roll, 0.11, 0.032, 0.10, pbr('#38bdf8', 0.2, 0.2, { emissive: '#0284c7' }), 0, 0.092, 0.14);
      } else {
        cyl(roll, 0.104, 0.06, pbr('#0284c7', 0.15, 0.45), 0, -0.006, 0.14).rotation.x = Math.PI / 2;
        box(roll, 0.055, 0.028, 0.055, pbr('#d97706', 0.7, 0.25), 0.055, 0.090, 0.14);
      }

      // Contoured ergonomic palm (natural human proportions, zero giant pancake)
      addMesh(roll, MESH.hand, mSkin, 0, 0, -0.07, 2.25, 0.86, 2.45);

      // 4 Closely-Spaced, 2-Jointed Curved Fingers (natural relaxed curl, zero garden-fork gap!)
      const fingersGroup = new THREE.Group();
      fingersGroup.position.set(0, 0.005, -0.175);
      roll.add(fingersGroup);

      const fingerSpecs = [
        // [xOffset, proxLen, distLen, radius] ordered pinky->index or index->pinky by hand side
        { x: -side * 0.082, pLen: 0.105, dLen: 0.085, r: 0.025 }, // Index
        { x: -side * 0.028, pLen: 0.118, dLen: 0.092, r: 0.026 }, // Middle
        { x:  side * 0.026, pLen: 0.108, dLen: 0.084, r: 0.025 }, // Ring
        { x:  side * 0.076, pLen: 0.086, dLen: 0.068, r: 0.022 }  // Pinky
      ];
      fingerSpecs.forEach(fs => {
        const fg = new THREE.Group();
        fg.position.set(fs.x, 0, 0);
        fg.rotation.x = -0.18; // Relaxed knuckle curve
        // Proximal phalanx
        cyl(fg, fs.r, fs.pLen, mSkin, 0, 0, -fs.pLen * 0.5).rotation.x = Math.PI / 2;
        addMesh(fg, MESH.eye, mSkin, 0, 0, -fs.pLen, fs.r * 0.98, fs.r * 0.98, fs.r * 0.98);
        // Distal fingertip segment curved naturally downward
        const tip = new THREE.Group();
        tip.position.set(0, 0, -fs.pLen);
        tip.rotation.x = -0.34;
        cyl(tip, fs.r * 0.88, fs.dLen, mSkin, 0, 0, -fs.dLen * 0.5).rotation.x = Math.PI / 2;
        addMesh(tip, MESH.eye, mSkin, 0, 0, -fs.dLen, fs.r * 0.86, fs.r * 0.86, fs.r * 0.86);
        fg.add(tip);
        fingersGroup.add(fg);
      });

      // Anatomical Opposable Thumb anchored cleanly at palm side (pinches toward index finger!)
      const thumbGroup = new THREE.Group();
      thumbGroup.position.set(-side * 0.115, -0.022, -0.075);
      thumbGroup.rotation.set(-0.28, side * 0.42, -side * 0.35);
      cyl(thumbGroup, 0.028, 0.105, mSkin, 0, 0, -0.052).rotation.x = Math.PI / 2;
      addMesh(thumbGroup, MESH.eye, mSkin, 0, 0, -0.105, 0.027, 0.027, 0.027);
      const tTip = new THREE.Group();
      tTip.position.set(0, 0, -0.105);
      tTip.rotation.set(-0.22, -side * 0.25, 0);
      cyl(tTip, 0.025, 0.075, mSkin, 0, 0, -0.038).rotation.x = Math.PI / 2;
      addMesh(tTip, MESH.eye, mSkin, 0, 0, -0.075, 0.024, 0.024, 0.024);
      thumbGroup.add(tTip);
      roll.add(thumbGroup);

      h.userData.fingers = fingersGroup;
      h.userData.thumb = thumbGroup;
    });
  }

  /* High-Detail 2D Character Avatar Portraits */
  function makePortrait(c) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 112;
    const g = cv.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 112);
    bg.addColorStop(0, '#1e2c45');
    bg.addColorStop(1, '#0f172a');
    g.fillStyle = bg;
    g.fillRect(0, 0, 112, 112);

    g.fillStyle = c.jacket;
    g.beginPath(); g.roundRect(18, 66, 76, 50, 20); g.fill();
    g.fillStyle = c.shirt;
    g.fillRect(45, 68, 22, 44);
    g.strokeStyle = c.accent; g.lineWidth = 3;
    g.beginPath(); g.moveTo(44, 68); g.lineTo(56, 92); g.lineTo(68, 68); g.stroke();

    if (c.style === 'robo') {
      g.fillStyle = c.skin;
      g.beginPath(); g.roundRect(28, 22, 56, 44, 14); g.fill();
      g.fillStyle = '#0f172a';
      g.beginPath(); g.roundRect(35, 34, 42, 16, 6); g.fill();
      g.fillStyle = c.accent;
      g.fillRect(41, 39, 11, 6); g.fillRect(60, 39, 11, 6);
      g.fillStyle = '#64748b'; g.fillRect(54, 10, 4, 12);
      g.fillStyle = '#ef4444'; g.beginPath(); g.arc(56, 9, 5, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = c.skin;
      g.fillRect(49, 56, 14, 14);
      g.beginPath(); g.ellipse(56, 42, 20, 22, 0, 0, Math.PI * 2); g.fill();
      if (c.style === 'long') {
        g.fillStyle = c.hair;
        g.fillRect(32, 36, 10, 32); g.fillRect(70, 36, 10, 32);
      }
      g.fillStyle = c.hair;
      g.beginPath(); g.arc(56, 37, 21, Math.PI, Math.PI * 2); g.fill();
      if (c.style === 'hero') {
        g.strokeStyle = c.accent; g.lineWidth = 4;
        g.beginPath(); g.arc(56, 41, 23, Math.PI, Math.PI * 2); g.stroke();
        g.fillStyle = '#0f172a'; g.fillRect(30, 37, 6, 12); g.fillRect(76, 37, 6, 12);
      }
      if (c.style === 'ninja') {
        g.fillStyle = '#09090b'; g.beginPath(); g.roundRect(35, 44, 42, 18, 6); g.fill();
        g.fillStyle = c.accent; g.fillRect(34, 27, 44, 7);
      }
      g.fillStyle = '#0f172a';
      g.beginPath(); g.arc(48, 42, 3, 0, Math.PI * 2); g.arc(64, 42, 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(49, 40, 1.8, 1.8); g.fillRect(65, 40, 1.8, 1.8);
      if (c.style === 'glasses') {
        g.strokeStyle = '#0f172a'; g.lineWidth = 2.2;
        g.beginPath(); g.arc(48, 42, 6.5, 0, Math.PI * 2); g.arc(64, 42, 6.5, 0, Math.PI * 2); g.stroke();
      }
    }
    return cv.toDataURL();
  }

  const PORTRAITS = LIST.map(makePortrait);

  return {
    LIST,
    PORTRAITS,
    OFFICE_WORKERS,
    buildCharacterRig,
    populateFirstPersonHands,
    buildOfficeWorker
  };
})();
