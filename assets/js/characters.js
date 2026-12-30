/* =========================================================================
   ARTICULATED 3D TECHNICIAN CHARACTERS & 1ST-PERSON ESD WORKBENCH HANDS
   - Anatomically proportioned limbs with shoulder/hip/knee pivots
   - Real walk cycle (opposite arm-leg swing + knee bend + head bob) & idle breathing
   - Technician details: ID lanyard badge, tool belt, headset/glasses, sneakers
   - 1st-person hands with wristwatch & coiled ESD anti-static wrist strap!
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Characters = (() => {
  const { GEO, pbr, box, cyl } = SD.Connectors;

  const LIST = [
    {
      name: 'Super IT',
      role: 'Lead Engineer',
      shirt: '#b8432a',
      jacket: '#96341f',
      pants: '#1f2937',
      skin: '#c88d65',
      hair: '#1f1b18',
      accent: '#f59e0b',
      shoe: '#111827',
      style: 'hero'
    },
    {
      name: 'Budi',
      role: 'SysAdmin',
      shirt: '#2563eb',
      jacket: '#1d4ed8',
      pants: '#1e293b',
      skin: '#c98e62',
      hair: '#181512',
      accent: '#38bdf8',
      shoe: '#0f172a',
      style: 'glasses'
    },
    {
      name: 'Rina',
      role: 'NetSec Specialist',
      shirt: '#0d9488',
      jacket: '#0f766e',
      pants: '#1e293b',
      skin: '#dca882',
      hair: '#581c87',
      accent: '#2dd4bf',
      shoe: '#1e1b4b',
      style: 'long'
    },
    {
      name: 'Robo',
      role: 'Diagnostic Bot',
      shirt: '#94a3b8',
      jacket: '#64748b',
      pants: '#475569',
      skin: '#cbd5e1',
      hair: '#334155',
      accent: '#22c55e',
      shoe: '#1e293b',
      style: 'robo'
    },
    {
      name: 'Ninja IT',
      role: 'Incident Responder',
      shirt: '#18181b',
      jacket: '#09090b',
      pants: '#0f172a',
      skin: '#c98e62',
      hair: '#09090b',
      accent: '#ef4444',
      shoe: '#09090b',
      style: 'ninja'
    }
  ];

  function sph(p, rx, ry, rz, mat, x, y, z) {
    const m = new THREE.Mesh(GEO.sph, mat);
    m.scale.set(rx, ry, rz);
    m.position.set(x, y, z);
    m.castShadow = true;
    p.add(m);
    return m;
  }

  function buildCharacterRig(idx) {
    const c = LIST[idx] || LIST[0];
    const root = new THREE.Group();

    // Soft contact shadow disc on floor
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    root.add(shadowDisc);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const mShirt = pbr(c.shirt, c.style === 'robo' ? 0.75 : 0.08, c.style === 'robo' ? 0.28 : 0.65);
    const mJacket = pbr(c.jacket, c.style === 'robo' ? 0.8 : 0.1, 0.58);
    const mPants = pbr(c.pants, c.style === 'robo' ? 0.7 : 0.06, 0.72);
    const mSkin = pbr(c.skin, c.style === 'robo' ? 0.78 : 0.05, c.style === 'robo' ? 0.25 : 0.55);
    const mHair = pbr(c.hair, 0.1, 0.65);
    const mAccent = pbr(c.accent, 0.3, 0.35, { emissive: c.style === 'robo' ? c.accent : '#000000' });
    const mShoe = pbr(c.shoe, 0.15, 0.5);
    const mWhite = pbr('#f8fafc', 0.05, 0.4);
    const mDark = pbr('#0f172a', 0.2, 0.4);

    // 1. ARTICULATED LEGS (Hip -> Thigh -> Knee -> Calf -> Sneaker with white sole)
    const legs = [-1, 1].map(side => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.155, 0.78, 0);
      bodyPivot.add(hip);

      // Thigh
      cyl(hip, 0.105, 0.38, mPants, 0, -0.18, 0);
      sph(hip, 0.105, 0.09, 0.105, mPants, 0, -0.37, 0);

      // Knee pivot
      const knee = new THREE.Group();
      knee.position.set(0, -0.37, 0);
      hip.add(knee);

      cyl(knee, 0.092, 0.34, mPants, 0, -0.17, 0);
      // Sneaker shoe + white sole + accent stripe
      box(knee, 0.19, 0.10, 0.32, mShoe, 0, -0.35, 0.045);
      box(knee, 0.20, 0.035, 0.34, mWhite, 0, -0.395, 0.045);
      box(knee, 0.202, 0.03, 0.09, mAccent, 0, -0.34, 0.03);

      return { hip, knee, side };
    });

    // 2. PELVIS, TOOL BELT & SCULPTED TORSO
    box(bodyPivot, 0.50, 0.16, 0.30, mPants, 0, 0.82, 0);
    // Technician utility belt with buckle & side tool pouch!
    box(bodyPivot, 0.53, 0.07, 0.33, mDark, 0, 0.88, 0);
    box(bodyPivot, 0.10, 0.08, 0.04, pbr('#eab308', 0.85, 0.2), 0, 0.88, 0.17);
    box(bodyPivot, 0.09, 0.16, 0.14, pbr('#78350f', 0.1, 0.7), 0.29, 0.84, 0.02); // Crimper pouch

    const torso = new THREE.Group();
    torso.position.set(0, 0.90, 0);
    bodyPivot.add(torso);

    if (c.style === 'robo') {
      box(torso, 0.64, 0.62, 0.38, mShirt, 0, 0.31, 0);
      box(torso, 0.38, 0.24, 0.04, mDark, 0, 0.36, 0.195);
      box(torso, 0.30, 0.16, 0.045, mAccent, 0, 0.36, 0.20);
    } else {
      // Tapered chest + jacket sides + inner shirt placket + collar
      cyl(torso, 0.27, 0.58, mJacket, 0, 0.29, 0).scale.set(0.29, 0.58, 0.20);
      box(torso, 0.16, 0.56, 0.36, mShirt, 0, 0.29, 0.02);
      // Collar lapels
      box(torso, 0.28, 0.08, 0.26, mJacket, 0, 0.57, -0.01);
      // Technician ID Lanyard Strap + White ID Card Badge!
      const strapL = box(torso, 0.025, 0.28, 0.02, mAccent, -0.06, 0.45, 0.19);
      strapL.rotation.z = 0.22;
      const strapR = box(torso, 0.025, 0.28, 0.02, mAccent, 0.06, 0.45, 0.19);
      strapR.rotation.z = -0.22;
      box(torso, 0.13, 0.17, 0.02, mWhite, 0, 0.27, 0.205);
      box(torso, 0.10, 0.04, 0.025, mAccent, 0, 0.32, 0.21);
    }

    // 3. ARTICULATED ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand & Thumb)
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.34, 0.52, 0);
      torso.add(shoulder);

      sph(shoulder, 0.095, 0.095, 0.095, mJacket, 0, 0, 0);
      cyl(shoulder, 0.082, 0.30, mJacket, 0, -0.16, 0);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.31, 0);
      shoulder.add(elbow);

      cyl(elbow, 0.072, 0.26, c.style === 'ninja' ? mJacket : mSkin, 0, -0.13, 0);
      // ESD wrist strap on right wrist
      if (side === 1) cyl(elbow, 0.078, 0.045, mAccent, 0, -0.23, 0);
      // Hand + Thumb
      sph(elbow, 0.075, 0.085, 0.065, mSkin, 0, -0.29, 0.01);
      sph(elbow, 0.03, 0.045, 0.03, mSkin, -side * 0.055, -0.28, 0.04);

      return { shoulder, elbow, side };
    });

    // 4. HEAD, EXPRESSIVE FACE & CHARACTER ACCESSORIES
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0);
    torso.add(headGroup);

    if (c.style === 'robo') {
      cyl(headGroup, 0.10, 0.10, mDark, 0, 0.04, 0);
      box(headGroup, 0.50, 0.42, 0.44, mSkin, 0, 0.27, 0);
      // Glossy dark visor + glowing LED eyes
      box(headGroup, 0.42, 0.18, 0.04, mDark, 0, 0.28, 0.215);
      [-0.11, 0.11].forEach(ex => box(headGroup, 0.10, 0.065, 0.045, mAccent, ex, 0.28, 0.22));
      // Ear pods & top antenna
      [-0.27, 0.27].forEach(ex => cyl(headGroup, 0.07, 0.06, mJacket, ex, 0.27, 0).rotation.z = Math.PI / 2);
      cyl(headGroup, 0.022, 0.20, mJacket, 0, 0.56, 0);
      sph(headGroup, 0.055, 0.055, 0.055, pbr('#ef4444', 0.2, 0.2, { emissive: '#ef4444' }), 0, 0.67, 0);
    } else {
      // Neck
      cyl(headGroup, 0.095, 0.12, mSkin, 0, 0.05, 0);
      // Sculpted Head & Ears & Nose
      sph(headGroup, 0.235, 0.255, 0.235, mSkin, 0, 0.28, 0);
      [-0.23, 0.23].forEach(ex => sph(headGroup, 0.045, 0.065, 0.035, mSkin, ex, 0.27, -0.01));
      sph(headGroup, 0.032, 0.038, 0.045, mSkin, 0, 0.255, 0.235);

      // Expressive Eyes (sclera + dark iris + white catchlight) & Eyebrows
      [-0.088, 0.088].forEach(ex => {
        sph(headGroup, 0.038, 0.042, 0.02, mWhite, ex, 0.295, 0.215);
        sph(headGroup, 0.024, 0.028, 0.022, mDark, ex, 0.295, 0.226);
        box(headGroup, 0.075, 0.018, 0.02, mHair, ex, 0.355, 0.218);
      });

      // Hair & Character Signature Gear
      const hairCap = sph(headGroup, 0.25, 0.20, 0.255, mHair, 0, 0.36, -0.025);
      hairCap.rotation.x = -0.15;
      // Front hair fringe
      box(headGroup, 0.36, 0.08, 0.12, mHair, 0, 0.44, 0.15);

      if (c.style === 'hero') {
        // IT Support Headset with earcups & boom microphone!
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.022, 8, 20, Math.PI), mAccent);
        band.position.set(0, 0.29, 0);
        headGroup.add(band);
        [-0.245, 0.245].forEach(ex => cyl(headGroup, 0.07, 0.05, mDark, ex, 0.27, 0).rotation.z = Math.PI / 2);
        const mic = cyl(headGroup, 0.012, 0.22, mDark, -0.18, 0.20, 0.14);
        mic.rotation.x = Math.PI / 3;
        mic.rotation.z = -0.35;
      } else if (c.style === 'glasses') {
        // Crisp eyeglasses frames + bridge
        [-0.09, 0.09].forEach(gx => {
          box(headGroup, 0.11, 0.075, 0.02, mDark, gx, 0.295, 0.232);
          box(headGroup, 0.085, 0.052, 0.024, pbr('#bae6fd', 0.2, 0.1, { opacity: 0.55 }), gx, 0.295, 0.234);
        });
        box(headGroup, 0.05, 0.016, 0.02, mDark, 0, 0.30, 0.232);
      } else if (c.style === 'long') {
        // Side locks + back ponytail
        [-0.21, 0.21].forEach(lx => box(headGroup, 0.08, 0.28, 0.14, mHair, lx, 0.22, 0.02));
        sph(headGroup, 0.11, 0.18, 0.11, mHair, 0, 0.24, -0.27);
        cyl(headGroup, 0.045, 0.04, mAccent, 0, 0.31, -0.23).rotation.x = Math.PI / 2;
      } else if (c.style === 'ninja') {
        // Tactical face mask + red headband with trailing tails
        box(headGroup, 0.38, 0.16, 0.26, mDark, 0, 0.20, 0.12);
        cyl(headGroup, 0.248, 0.065, mAccent, 0, 0.39, -0.01);
        box(headGroup, 0.06, 0.18, 0.03, mAccent, 0.08, 0.32, -0.26).rotation.z = 0.25;
      }
    }

    // Procedural Animation Controller (Walk cycle + Idle breathing!)
    root.userData.animate = (now, isMoving) => {
      if (isMoving) {
        const t = now * 0.011;
        const swing = Math.sin(t) * 0.62;
        legs[0].hip.rotation.x = swing;
        legs[1].hip.rotation.x = -swing;
        legs[0].knee.rotation.x = Math.max(0, -Math.cos(t) * 0.55);
        legs[1].knee.rotation.x = Math.max(0, Math.cos(t) * 0.55);

        arms[0].shoulder.rotation.x = -swing * 0.75;
        arms[1].shoulder.rotation.x = swing * 0.75;
        arms[0].elbow.rotation.x = -0.28 - Math.max(0, swing) * 0.25;
        arms[1].elbow.rotation.x = -0.28 - Math.max(0, -swing) * 0.25;

        bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.075;
        torso.rotation.z = Math.cos(t) * 0.035;
        torso.rotation.x = 0.06;
        headGroup.rotation.y = Math.sin(t * 0.5) * 0.05;
      } else {
        const br = Math.sin(now * 0.0025);
        legs[0].hip.rotation.x *= 0.82;
        legs[1].hip.rotation.x *= 0.82;
        legs[0].knee.rotation.x *= 0.82;
        legs[1].knee.rotation.x *= 0.82;
        arms[0].shoulder.rotation.x = br * 0.03;
        arms[1].shoulder.rotation.x = -br * 0.03;
        arms[0].elbow.rotation.x = -0.12;
        arms[1].elbow.rotation.x = -0.12;
        bodyPivot.position.y = br * 0.012;
        torso.rotation.z = 0;
        torso.rotation.x = 0;
        headGroup.rotation.y = Math.sin(now * 0.0011) * 0.08;
      }
    };

    return root;
  }

  /* Detailed 1st-Person Workbench Hands (with Smartwatch & Anti-Static ESD Wristband!) */
  function populateFirstPersonHands(fpHands, idx) {
    const c = LIST[idx] || LIST[0];
    const mSleeve = pbr(c.jacket, c.style === 'robo' ? 0.78 : 0.1, 0.55);
    const mCuff = pbr(c.shirt, 0.1, 0.5);
    const mSkin = pbr(c.skin, c.style === 'robo' ? 0.78 : 0.05, 0.5);
    const mAccent = pbr(c.accent, 0.3, 0.35);
    const mDark = pbr('#0f172a', 0.3, 0.35);

    fpHands.forEach((h, i) => {
      const side = i ? 1 : -1;
      h.clear();

      // Forearm sleeve & cuff
      cyl(h, 0.165, 1.25, mSleeve, 0, -0.04, 0.95).rotation.x = Math.PI / 2;
      cyl(h, 0.175, 0.12, mCuff, 0, -0.02, 0.32).rotation.x = Math.PI / 2;
      cyl(h, 0.13, 0.24, mSkin, 0, -0.01, 0.16).rotation.x = Math.PI / 2;

      if (side < 0) {
        // Left wrist: Technician Digital Smartwatch
        cyl(h, 0.142, 0.08, mDark, 0, -0.01, 0.18).rotation.x = Math.PI / 2;
        box(h, 0.16, 0.04, 0.14, pbr('#38bdf8', 0.2, 0.2, { emissive: '#0284c7' }), 0, 0.13, 0.18);
      } else {
        // Right wrist: Authentic Blue/Yellow ESD Anti-Static Grounding Strap!
        cyl(h, 0.142, 0.075, pbr('#0284c7', 0.15, 0.4), 0, -0.01, 0.18).rotation.x = Math.PI / 2;
        box(h, 0.08, 0.04, 0.08, pbr('#eab308', 0.7, 0.25), 0.08, 0.12, 0.18);
      }

      // Sculpted Palm + Articulated Fingers Group (curls when holding a connector!)
      box(h, 0.34, 0.13, 0.32, mSkin, 0, 0, -0.04);
      const fingersGroup = new THREE.Group();
      fingersGroup.position.set(0, 0, -0.18);
      h.add(fingersGroup);

      for (let f = 0; f < 4; f++) {
        const fx = -0.115 + f * 0.077;
        const len = (f === 1 || f === 2) ? 0.26 : 0.22;
        cyl(fingersGroup, 0.035, len, mSkin, fx, 0, -len * 0.5).rotation.x = Math.PI / 2;
        sph(fingersGroup, 0.036, 0.036, 0.036, mSkin, fx, 0, -len);
      }
      const thumb = cyl(h, 0.04, 0.22, mSkin, -side * 0.20, -0.02, -0.12);
      thumb.rotation.x = Math.PI / 2;
      thumb.rotation.z = -side * 0.52;

      h.userData.fingers = fingersGroup;
      if (side > 0) h.userData.accent = mAccent;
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

    // Jacket & Shirt
    g.fillStyle = c.jacket;
    g.beginPath(); g.roundRect(18, 66, 76, 50, 20); g.fill();
    g.fillStyle = c.shirt;
    g.fillRect(45, 68, 22, 44);
    // Lanyard strap
    g.strokeStyle = c.accent;
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(44, 68); g.lineTo(56, 92); g.lineTo(68, 68); g.stroke();

    if (c.style === 'robo') {
      g.fillStyle = c.skin;
      g.beginPath(); g.roundRect(28, 22, 56, 44, 10); g.fill();
      g.fillStyle = '#0f172a';
      g.beginPath(); g.roundRect(35, 34, 42, 16, 5); g.fill();
      g.fillStyle = c.accent;
      g.fillRect(41, 39, 11, 6);
      g.fillRect(60, 39, 11, 6);
      g.fillStyle = '#64748b';
      g.fillRect(54, 10, 4, 12);
      g.fillStyle = '#ef4444';
      g.beginPath(); g.arc(56, 9, 5, 0, Math.PI * 2); g.fill();
    } else {
      // Neck & Head
      g.fillStyle = c.skin;
      g.fillRect(49, 56, 14, 14);
      g.beginPath(); g.arc(56, 42, 21, 0, Math.PI * 2); g.fill();

      // Long hair back
      if (c.style === 'long') {
        g.fillStyle = c.hair;
        g.fillRect(32, 36, 10, 32);
        g.fillRect(70, 36, 10, 32);
      }

      // Hair top
      g.fillStyle = c.hair;
      g.beginPath(); g.arc(56, 37, 22, Math.PI, Math.PI * 2); g.fill();
      g.fillRect(36, 22, 40, 10);

      if (c.style === 'hero') {
        // Headset arc + mic
        g.strokeStyle = c.accent; g.lineWidth = 4;
        g.beginPath(); g.arc(56, 41, 23, Math.PI, Math.PI * 2); g.stroke();
        g.fillStyle = '#0f172a';
        g.fillRect(30, 37, 6, 12); g.fillRect(76, 37, 6, 12);
      }
      if (c.style === 'ninja') {
        g.fillStyle = '#09090b';
        g.beginPath(); g.roundRect(35, 44, 42, 18, 6); g.fill();
        g.fillStyle = c.accent;
        g.fillRect(34, 27, 44, 7);
      }

      // Eyes + Catchlights
      g.fillStyle = '#0f172a';
      g.beginPath(); g.arc(48, 42, 3, 0, Math.PI * 2); g.arc(64, 42, 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(49, 40, 1.8, 1.8); g.fillRect(65, 40, 1.8, 1.8);

      if (c.style === 'glasses') {
        g.strokeStyle = '#0f172a'; g.lineWidth = 2.5;
        g.strokeRect(40, 37, 15, 10); g.strokeRect(57, 37, 15, 10);
        g.beginPath(); g.moveTo(55, 41); g.lineTo(57, 41); g.stroke();
      }
    }
    return cv.toDataURL();
  }

  const PORTRAITS = LIST.map(makePortrait);

  return {
    LIST,
    PORTRAITS,
    buildCharacterRig,
    populateFirstPersonHands
  };
})();
