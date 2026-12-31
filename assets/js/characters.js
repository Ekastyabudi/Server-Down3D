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

  const MESH = {
    // Organic contoured human head (chin -> jaw -> cheeks -> rounded cranium)
    head: lathe([
      [0.01, -0.21], [0.08, -0.19], [0.145, -0.13], [0.185, -0.05],
      [0.195, 0.03], [0.192, 0.11], [0.165, 0.18], [0.10, 0.22], [0.01, 0.235]
    ], 22),

    // Mathematically exact offset hair shell (+0.026 clearance above forehead -> ZERO clipping ever!)
    hairCap: lathe([
      [0.214, 0.065], [0.222, 0.115], [0.198, 0.192], [0.132, 0.242], [0.01, 0.262]
    ], 22),

    // Mathematically exact offset Hijab shell covering head cleanly down to neck
    hijabShell: lathe([
      [0.218, -0.11], [0.224, 0.03], [0.222, 0.12], [0.196, 0.195], [0.128, 0.245], [0.01, 0.264]
    ], 22),

    // Neck cylinder with subtle trapezius flare at base
    neck: lathe([
      [0.105, 0.0], [0.075, 0.04], [0.072, 0.11], [0.076, 0.14]
    ], 14),

    // Sculpted Male Torso (tapered waist -> broad chest/shoulders -> collar)
    torsoM: lathe([
      [0.01, 0.0], [0.185, 0.01], [0.195, 0.12], [0.215, 0.28],
      [0.255, 0.44], [0.245, 0.53], [0.14, 0.58], [0.01, 0.59]
    ], 20),

    // Sculpted Female Torso (natural waist contour -> soft shoulders)
    torsoF: lathe([
      [0.01, 0.0], [0.195, 0.01], [0.165, 0.16], [0.205, 0.34],
      [0.22, 0.46], [0.20, 0.53], [0.125, 0.57], [0.01, 0.58]
    ], 20),

    // Smooth Pelvis / Hips
    pelvis: lathe([
      [0.01, -0.09], [0.17, -0.08], [0.205, 0.0], [0.19, 0.08], [0.01, 0.09]
    ], 18),

    // Sculpted Upper Arm (deltoid cap -> bicep -> tapered elbow)
    upperArm: lathe([
      [0.01, 0.03], [0.078, 0.01], [0.074, -0.08], [0.068, -0.18],
      [0.058, -0.27], [0.052, -0.30], [0.01, -0.31]
    ], 14),

    // Sculpted Forearm (rounded elbow -> forearm muscle -> slim wrist)
    forearm: lathe([
      [0.01, 0.02], [0.058, 0.0], [0.062, -0.07], [0.052, -0.17],
      [0.042, -0.25], [0.01, -0.26]
    ], 14),

    // Sculpted Thigh (hip -> quad -> knee)
    thigh: lathe([
      [0.01, 0.02], [0.105, 0.0], [0.102, -0.12], [0.090, -0.26],
      [0.076, -0.36], [0.01, -0.38]
    ], 16),

    // Sculpted Calf (knee -> gastrocnemius curve -> slim ankle)
    calf: lathe([
      [0.01, 0.02], [0.074, 0.0], [0.082, -0.10], [0.070, -0.22],
      [0.052, -0.33], [0.050, -0.36], [0.01, -0.37]
    ], 16),

    // Smooth Rounded Hand, Joint Caps & Shoe
    hand: new THREE.SphereGeometry(0.052, 14, 12),
    joint: new THREE.SphereGeometry(0.048, 12, 10),
    shoeUpper: new THREE.SphereGeometry(0.10, 16, 12),
    nose: new THREE.ConeGeometry(0.022, 0.048, 10),
    eye: new THREE.SphereGeometry(1, 12, 10),
    // Open-ended curved hair back-drape (theta 0.35*PI..1.65*PI = BACK of head around -Z, face stays 100% open!)
    hairDrapeLong: new THREE.CylinderGeometry(0.212, 0.232, 0.34, 18, 1, true, Math.PI * 0.38, Math.PI * 1.24),
    hairDrapeBob: new THREE.CylinderGeometry(0.212, 0.198, 0.20, 18, 1, true, Math.PI * 0.38, Math.PI * 1.24),
    hijabDrape: lathe([
      [0.245, 0.0], [0.225, 0.12], [0.195, 0.24], [0.17, 0.31]
    ], 20)
  };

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
    { name: 'Bambang',    dept: 'Operasional', gender: 'M', scale: 1.03, top: '#166534', inner: '#dcfce7', pants: '#1f2937', skin: '#9a6341', hair: '#1a1a1a', accent: '#4ade80', hairStyle: 'cap',      glasses: false, outfit: 'shirt' }
  ];

  // Shared helper to sculpt realistic facial features & smooth hair facing `dirZ` (+1 for player, -1 for seated worker)
  function buildSculptedHead(headGroup, opts, dirZ = 1) {
    const mSkin = pbr(opts.skin, 0.04, 0.58);
    const mHair = new THREE.MeshStandardMaterial({
      color: opts.hair,
      metalness: 0.10,
      roughness: 0.52,
      side: THREE.DoubleSide
    });
    const mAccent = pbr(opts.accent, 0.25, 0.40);
    const mDark = pbr('#111827', 0.15, 0.35);
    const mWhite = pbr('#f1f5f9', 0.04, 0.35);

    // Neck & Contoured Head
    addMesh(headGroup, MESH.neck, mSkin, 0, -0.02, 0, 1, 1, 1);
    addMesh(headGroup, MESH.head, mSkin, 0, 0.24, 0, 1.02, 1.0, 1.06);

    // Sculpted Ears
    [-0.195, 0.195].forEach(ex => {
      addMesh(headGroup, MESH.eye, mSkin, ex, 0.24, -0.01 * dirZ, 0.032, 0.055, 0.026);
    });

    // Subtle Nose & Expressive Eyes (recessed naturally into face!)
    const nose = addMesh(headGroup, MESH.nose, mSkin, 0, 0.225, 0.198 * dirZ, 1, 1, 1);
    nose.rotation.x = dirZ * 1.15;

    [-0.072, 0.072].forEach(ex => {
      addMesh(headGroup, MESH.eye, mWhite, ex, 0.262, 0.174 * dirZ, 0.030, 0.032, 0.016);
      addMesh(headGroup, MESH.eye, mDark, ex, 0.262, 0.185 * dirZ, 0.019, 0.021, 0.014);
      const brow = addMesh(headGroup, MESH.eye, mHair, ex, 0.308, 0.182 * dirZ, 0.040, 0.010, 0.012);
      brow.rotation.z = ex > 0 ? -0.08 * dirZ : 0.08 * dirZ;
    });

    // Subtle Mouth
    addMesh(headGroup, MESH.eye, pbr('#8c5347', 0.05, 0.65), 0, 0.155, 0.178 * dirZ, 0.040, 0.010, 0.011);

    // Hairstyles / Hijab / Cap (exact-offset LatheGeometry = 0% skull clipping, face 100% open!)
    const hs = opts.hairStyle || 'short';
    if (hs === 'hijab') {
      // Hijab wraps cleanly around back/top/sides without covering face
      addMesh(headGroup, MESH.hairCap, mHair, 0, 0.24, -0.008 * dirZ, 1.04, 1.02, 1.08);
      const hWrap = addMesh(headGroup, MESH.hairDrapeBob, mHair, 0, 0.20, -0.005 * dirZ, 1.04, 1.18, 1.08);
      hWrap.rotation.y = dirZ > 0 ? 0 : Math.PI;
      addMesh(headGroup, MESH.hijabDrape, mHair, 0, -0.06, -0.008 * dirZ, 1.02, 1.0, 0.90);
    } else if (hs === 'cap') {
      addMesh(headGroup, MESH.hairCap, mAccent, 0, 0.245, 0, 1.04, 1.02, 1.08);
      const visor = addMesh(headGroup, MESH.eye, mAccent, 0, 0.325, 0.18 * dirZ, 0.165, 0.018, 0.125);
      visor.rotation.x = dirZ * 0.12;
    } else {
      // Exact-offset hair cap sits cleanly above eyebrows with zero z-fighting!
      addMesh(headGroup, MESH.hairCap, mHair, 0, 0.24, -0.006 * dirZ, 1.02, 1.0, 1.06);
      // Clean back-of-head hair coverage (open in front, wraps nape smoothly)
      const backHair = addMesh(headGroup, MESH.hairDrapeBob, mHair, 0, 0.255, -0.006 * dirZ, 0.99, 0.72, 1.04);
      backHair.rotation.y = dirZ > 0 ? 0 : Math.PI;

      if (hs === 'parted' || hs === 'pompadour') {
        addMesh(headGroup, MESH.eye, mHair, 0.02, 0.455, 0.045 * dirZ, 0.175, 0.065, 0.155);
      } else if (hs === 'messy') {
        [-0.08, 0, 0.08].forEach((tx, k) => {
          addMesh(headGroup, MESH.eye, mHair, tx, 0.445 + (k % 2) * 0.02, (0.06 - k * 0.01) * dirZ, 0.095, 0.055, 0.115);
        });
      } else if (hs === 'bob' || hs === 'long') {
        // Open-front curved hair drape wrapping cleanly around the BACK & SIDES of head!
        const drapeGeo = hs === 'long' ? MESH.hairDrapeLong : MESH.hairDrapeBob;
        const drapeY = hs === 'long' ? 0.145 : 0.21;
        const drape = addMesh(headGroup, drapeGeo, mHair, 0, drapeY, -0.008 * dirZ, 1.02, 1.0, 1.06);
        drape.rotation.y = dirZ > 0 ? 0 : Math.PI;
        // Soft forehead side-swept bangs above eyebrows
        const bangs = addMesh(headGroup, MESH.eye, mHair, 0.04, 0.375, 0.125 * dirZ, 0.145, 0.042, 0.082);
        bangs.rotation.z = -0.16;
      } else if (hs === 'bun') {
        addMesh(headGroup, MESH.eye, mHair, 0, 0.465, -0.12 * dirZ, 0.092, 0.082, 0.092);
        addMesh(headGroup, MESH.eye, mAccent, 0, 0.435, -0.095 * dirZ, 0.096, 0.018, 0.096);
      } else if (hs === 'ponytail') {
        const tail = addMesh(headGroup, MESH.calf, mHair, 0, 0.30, -0.22 * dirZ, 0.95, 0.72, 0.95);
        tail.rotation.x = dirZ * 0.35;
        addMesh(headGroup, MESH.eye, mAccent, 0, 0.32, -0.20 * dirZ, 0.05, 0.03, 0.05);
      }
    }

    // Accessories (Glasses / Headset)
    if (opts.glasses) {
      [-0.075, 0.075].forEach(gx => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 8, 18), mDark);
        rim.position.set(gx, 0.265, 0.208 * dirZ);
        headGroup.add(rim);
      });
      box(headGroup, 0.045, 0.012, 0.012, mDark, 0, 0.27, 0.208 * dirZ);
    }
    if (opts.headset) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.015, 8, 22, Math.PI), mAccent);
      band.position.set(0, 0.27, 0);
      headGroup.add(band);
      [-0.215, 0.215].forEach(ex => {
        const cup = cyl(headGroup, 0.055, 0.04, mDark, ex, 0.245, 0);
        cup.rotation.z = Math.PI / 2;
      });
      const mic = cyl(headGroup, 0.009, 0.19, mDark, -0.15, 0.19, 0.12 * dirZ);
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
    const mSkin = pbr(c.skin, isRobo ? 0.76 : 0.04, isRobo ? 0.26 : 0.58);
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

    // 3. SMOOTH SCULPTED ARMS (Deltoid Shoulder -> Tapered Upper -> Forearm -> Rounded Hand)
    const armX = c.gender === 'F' ? 0.245 : 0.28;
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * armX, 0.49, 0);
      torso.add(shoulder);

      addMesh(shoulder, MESH.upperArm, mJacket, 0, 0, 0, 1, 1, 1);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.30, 0);
      shoulder.add(elbow);

      const armSkinMat = c.style === 'ninja' ? mJacket : mSkin;
      addMesh(elbow, MESH.joint, armSkinMat, 0, 0, 0, 1.0, 1.0, 1.0);
      addMesh(elbow, MESH.forearm, armSkinMat, 0, 0, 0, 1, 1, 1);
      if (side === 1) cyl(elbow, 0.048, 0.04, mAccent, 0, -0.22, 0); // ESD wrist strap
      addMesh(elbow, MESH.hand, mSkin, 0, -0.28, 0.01, 0.88, 1.08, 0.72);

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
        // Active IT consultation posture: attentive head nod & conversational hand gesture!
        const t = now * 0.0038;
        legs[0].hip.rotation.x *= 0.85;
        legs[1].hip.rotation.x *= 0.85;
        legs[0].knee.rotation.x *= 0.85;
        legs[1].knee.rotation.x *= 0.85;

        arms[1].shoulder.rotation.x = -0.62 + Math.sin(t * 1.4) * 0.14;
        arms[1].shoulder.rotation.z = -0.15;
        arms[1].elbow.rotation.x = -0.82 + Math.cos(t * 1.4) * 0.16;
        arms[0].shoulder.rotation.x = -0.22;
        arms[0].shoulder.rotation.z = 0.12;
        arms[0].elbow.rotation.x = -0.45;

        bodyPivot.position.y = Math.sin(t * 0.7) * 0.01;
        torso.rotation.x = 0.04;
        torso.rotation.z = 0;
        headGroup.rotation.x = 0.06 + Math.sin(t * 1.1) * 0.09; // Friendly listening nod!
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
    const mSkin = pbr(w.skin, 0.04, 0.58);
    const mAccent = pbr(w.accent, 0.22, 0.44);
    const mDark = pbr('#111827', 0.16, 0.45);
    const mWhite = pbr('#e2e8f0', 0.04, 0.5);

    // Smooth Seated Hips + Thighs + Calves + Sneakers (facing -Z toward monitor)
    addMesh(root, MESH.pelvis, mPants, 0, 0.65, 0, 1.02, 0.92, 0.85);
    [-0.125, 0.125].forEach(lx => {
      const thigh = addMesh(root, MESH.thigh, mPants, lx, 0.64, -0.04, 0.95, 1.05, 0.95);
      thigh.rotation.x = Math.PI / 2;
      addMesh(root, MESH.calf, mPants, lx, 0.62, -0.41, 0.95, 1.35, 0.95);
      addMesh(root, MESH.shoeUpper, mDark, lx, 0.10, -0.45, 0.78, 0.44, 1.35);
    });

    // Smooth Contoured Torso (distinct M/F silhouette!)
    const torso = new THREE.Group();
    torso.position.set(0, 0.68, 0.01);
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

    // Smooth Articulated Arms
    const armX = w.gender === 'F' ? 0.235 : 0.265;
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * armX, 0.46, 0);
      torso.add(shoulder);

      const sleeveMat = w.outfit === 'vest' ? mInner : mTop;
      addMesh(shoulder, MESH.upperArm, sleeveMat, 0, 0, 0, 0.95, 0.95, 0.95);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);

      const foreMat = (w.outfit === 'polo' || w.outfit === 'shirt') ? mSkin : sleeveMat;
      addMesh(elbow, MESH.joint, foreMat, 0, 0, 0, 0.96, 0.96, 0.96);
      addMesh(elbow, MESH.forearm, foreMat, 0, 0, 0, 0.95, 0.95, 0.95);
      addMesh(elbow, MESH.hand, mSkin, 0, -0.26, 0, 0.85, 1.0, 0.7);

      shoulder.rotation.x = 0.72;
      elbow.rotation.x = 0.78;
      return { shoulder, elbow, side };
    });

    // Smooth Sculpted Head facing -Z
    const head = new THREE.Group();
    head.position.set(0, 0.56, 0);
    torso.add(head);
    buildSculptedHead(head, w, -1);

    const phase = idx * 1.43;
    root.userData.animate = (now, isBroken, isTalking = false) => {
      if (isTalking) {
        // Face-to-face lively explanation gesture while talking to the IT technician!
        const t = now * 0.0062 + phase;
        arms[0].shoulder.rotation.x = 0.85 + Math.sin(t) * 0.26;
        arms[0].shoulder.rotation.z = -0.22;
        arms[0].elbow.rotation.x = 0.85 + Math.cos(t) * 0.24;

        arms[1].shoulder.rotation.x = 0.95 + Math.cos(t * 1.15) * 0.28;
        arms[1].shoulder.rotation.z = 0.24;
        arms[1].elbow.rotation.x = 0.78 + Math.sin(t * 1.15) * 0.25;

        head.rotation.y = Math.sin(t * 0.55) * 0.16;
        head.rotation.x = -0.05 + Math.sin(t * 0.9) * 0.08;
        torso.rotation.x = -0.04;
      } else if (isBroken) {
        // Visibly waving right arm for IT support!
        const wave = Math.sin(now * 0.0085 + phase);
        arms[1].shoulder.rotation.x = 2.62;
        arms[1].shoulder.rotation.z = -0.24 + wave * 0.36;
        arms[1].elbow.rotation.x = 0.24;
        arms[0].shoulder.rotation.x = 0.55;
        arms[0].shoulder.rotation.z = 0;
        arms[0].elbow.rotation.x = 0.72;
        head.rotation.y = Math.sin(now * 0.0032 + phase) * 0.42;
        head.rotation.x = -0.10;
        torso.rotation.x = -0.04;
      } else {
        // Calm keyboard typing & subtle screen reading
        const typeL = Math.sin(now * 0.014 + phase) * 0.085;
        const typeR = Math.cos(now * 0.016 + phase) * 0.085;
        arms[0].shoulder.rotation.x = 0.72 + typeL;
        arms[0].shoulder.rotation.z = 0;
        arms[0].elbow.rotation.x = 0.78 - typeL * 0.6;
        arms[1].shoulder.rotation.x = 0.72 + typeR;
        arms[1].shoulder.rotation.z = 0;
        arms[1].elbow.rotation.x = 0.78 - typeR * 0.6;
        head.rotation.y = Math.sin(now * 0.0012 + phase) * 0.14;
        head.rotation.x = 0.08 + Math.sin(now * 0.002 + phase) * 0.03;
        torso.rotation.x = 0.04;
      }
    };

    return root;
  }

  /* =========================================================================
     1ST-PERSON WORKBENCH HANDS (Smooth Forearm + Smartwatch + ESD Wrist Strap)
     ========================================================================= */
  function populateFirstPersonHands(fpHands, idx) {
    const c = LIST[idx] || LIST[0];
    const mSleeve = pbr(c.jacket, c.style === 'robo' ? 0.75 : 0.08, 0.58);
    const mCuff = pbr(c.shirt, 0.08, 0.55);
    const mSkin = pbr(c.skin, c.style === 'robo' ? 0.75 : 0.04, 0.55);
    const mDark = pbr('#111827', 0.25, 0.4);

    fpHands.forEach((h, i) => {
      const side = i ? 1 : -1;
      h.clear();

      cyl(h, 0.155, 1.22, mSleeve, 0, -0.04, 0.94).rotation.x = Math.PI / 2;
      cyl(h, 0.165, 0.12, mCuff, 0, -0.02, 0.32).rotation.x = Math.PI / 2;
      cyl(h, 0.125, 0.24, mSkin, 0, -0.01, 0.16).rotation.x = Math.PI / 2;

      if (side < 0) {
        cyl(h, 0.136, 0.08, mDark, 0, -0.01, 0.18).rotation.x = Math.PI / 2;
        box(h, 0.15, 0.038, 0.13, pbr('#38bdf8', 0.2, 0.2, { emissive: '#0284c7' }), 0, 0.125, 0.18);
      } else {
        cyl(h, 0.136, 0.075, pbr('#0284c7', 0.15, 0.4), 0, -0.01, 0.18).rotation.x = Math.PI / 2;
        box(h, 0.075, 0.038, 0.075, pbr('#d97706', 0.7, 0.25), 0.075, 0.115, 0.18);
      }

      addMesh(h, MESH.hand, mSkin, 0, 0, -0.05, 3.0, 1.15, 2.8);
      const fingersGroup = new THREE.Group();
      fingersGroup.position.set(0, 0, -0.18);
      h.add(fingersGroup);

      for (let f = 0; f < 4; f++) {
        const fx = -0.112 + f * 0.075;
        const len = (f === 1 || f === 2) ? 0.25 : 0.21;
        cyl(fingersGroup, 0.034, len, mSkin, fx, 0, -len * 0.5).rotation.x = Math.PI / 2;
        addMesh(fingersGroup, MESH.eye, mSkin, fx, 0, -len, 0.035, 0.035, 0.035);
      }
      const thumb = cyl(h, 0.038, 0.21, mSkin, -side * 0.195, -0.02, -0.12);
      thumb.rotation.x = Math.PI / 2;
      thumb.rotation.z = -side * 0.52;

      h.userData.fingers = fingersGroup;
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
