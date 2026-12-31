/* =========================================================================
   REAL-WORLD 3D CONNECTORS & RECESSED SOCKETS ("COLOKAN SEPERTI DI DUNIA NYATA")
   Authentic silhouettes, gold contact pins, translucent RJ45 latch,
   beveled HDMI trapezoid, USB 3.0 blue tongue, 3.5mm TRS rings,
   3-prong IEC C13/C14 power, DDR4 DIMM with moving locking clips, SATA L-pins!
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Connectors = (() => {
  const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
    sph: new THREE.SphereGeometry(1, 14, 12),
    ring: new THREE.TorusGeometry(0.46, 0.048, 10, 28)
  };

  // True 45-degree beveled HDMI Type-A Trapezoid ExtrudeGeometry
  function makeTrapezoidGeo(topW, botW, h, depth) {
    const sh = new THREE.Shape();
    const hw = topW / 2, bw = botW / 2, hh = h / 2, bevelY = hh * 0.25;
    sh.moveTo(-hw, hh);
    sh.lineTo(hw, hh);
    sh.lineTo(hw, -bevelY);
    sh.lineTo(bw, -hh);
    sh.lineTo(-bw, -hh);
    sh.lineTo(-hw, -bevelY);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  // IEC C13 / C14 House-Shaped Pentagonal Power Connector ExtrudeGeometry
  function makeIECGeo(w, h, depth) {
    const sh = new THREE.Shape();
    const hw = w / 2, hh = h / 2;
    sh.moveTo(-hw * 0.58, hh);
    sh.lineTo(hw * 0.58, hh);
    sh.lineTo(hw, hh * 0.22);
    sh.lineTo(hw, -hh);
    sh.lineTo(-hw, -hh);
    sh.lineTo(-hw, hh * 0.22);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  GEO.hdmiShell = makeTrapezoidGeo(0.40, 0.28, 0.16, 0.28);
  GEO.hdmiPortOuter = makeTrapezoidGeo(0.48, 0.34, 0.22, 0.14);
  GEO.hdmiPortInner = makeTrapezoidGeo(0.42, 0.29, 0.17, 0.15);
  GEO.iecPlug = makeIECGeo(0.54, 0.38, 0.48);
  GEO.iecInletOuter = makeIECGeo(0.64, 0.46, 0.16);
  GEO.iecInletInner = makeIECGeo(0.56, 0.39, 0.17);

  const MATS = new Map();
  function pbr(color, metalness = 0.15, roughness = 0.55, extra = {}) {
    const key = `${color}|${metalness}|${roughness}|${extra.opacity ?? 1}|${extra.emissive || ''}`;
    if (MATS.has(key)) return MATS.get(key);
    const m = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive: extra.emissive || 0x000000,
      transparent: extra.opacity !== undefined && extra.opacity < 1,
      opacity: extra.opacity ?? 1
    });
    MATS.set(key, m);
    return m;
  }

  function box(p, w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(GEO.box, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = true;
    p.add(m);
    return m;
  }

  function cyl(p, r, h, mat, x, y, z) {
    const m = new THREE.Mesh(GEO.cyl, mat);
    m.scale.set(r, h, r);
    m.position.set(x, y, z);
    m.castShadow = true;
    p.add(m);
    return m;
  }

  // Reusable Realistic Materials (calibrated albedo & roughness so highlights stay crisp, never blown out)
  const M = {
    gold: pbr('#e0b322', 0.88, 0.24),
    nickel: pbr('#9aa5b4', 0.82, 0.28),
    darkMetal: pbr('#3b4658', 0.78, 0.36),
    cavity: pbr('#03050a', 0.05, 0.95),
    pvcBlack: pbr('#121721', 0.06, 0.65),
    pvcDark: pbr('#1b2332', 0.08, 0.56),
    usbBlue: pbr('#0369a1', 0.12, 0.38),
    rjCrystal: pbr('#b8d4ee', 0.08, 0.14, { opacity: 0.68 }),
    rjBootBlue: pbr('#1e40af', 0.10, 0.50),
    audioGreen: pbr('#16a34a', 0.15, 0.44),
    latchWhite: pbr('#cbd5e1', 0.08, 0.42)
  };

  /* =========================================================================
     1. TRUE-TO-LIFE PLUGS / COMPONENTS (Facing -Z into the socket!)
     ========================================================================= */
  function createPlugModel(kind) {
    const g = new THREE.Group();
    let isCable = false;
    let cableColor = '#1e293b';
    let cableRadius = 0.044;
    let anchorOffsetZ = 0.38;

    if (kind === 'rj45') {
      isCable = true;
      cableColor = '#2563eb';
      cableRadius = 0.046;
      anchorOffsetZ = 0.46;

      // Clear polycarbonate crystal body
      box(g, 0.30, 0.24, 0.42, M.rjCrystal, 0, 0, 0);
      // 8 Gold contact blades gleaming at front-top of crystal tip!
      for (let i = 0; i < 8; i++) {
        box(g, 0.02, 0.07, 0.12, M.gold, -0.105 + i * 0.03, 0.09, -0.16);
      }
      // Internal twisted-pair colored wires visible through translucent plug!
      const wireColors = ['#ea580c', '#fed7aa', '#16a34a', '#bbf7d0', '#2563eb', '#bfdbfe', '#78350f', '#e7e5e4'];
      for (let i = 0; i < 8; i++) {
        box(g, 0.018, 0.02, 0.24, pbr(wireColors[i], 0.1, 0.5), -0.105 + i * 0.03, 0.02, -0.02);
      }
      // Flexible clear angled locking latch clip on top!
      const latch = box(g, 0.13, 0.035, 0.36, M.rjCrystal, 0, 0.17, -0.02);
      latch.rotation.x = 0.18;
      box(g, 0.15, 0.04, 0.08, M.rjCrystal, 0, 0.13, -0.15); // locking tooth

      // Molded rubber strain-relief boot with ribs
      box(g, 0.33, 0.27, 0.18, M.rjBootBlue, 0, 0, 0.26);
      for (let r = 0; r < 3; r++) {
        const c = cyl(g, 0.11 - r * 0.015, 0.04, M.rjBootBlue, 0, 0, 0.37 + r * 0.05);
        c.rotation.x = Math.PI / 2;
      }
    }

    else if (kind === 'hdmi') {
      isCable = true;
      cableColor = '#111827';
      cableRadius = 0.052;
      anchorOffsetZ = 0.52;

      // Exact beveled trapezoid gold/nickel HDMI male tip!
      const shell = new THREE.Mesh(GEO.hdmiShell, M.gold);
      shell.position.set(0, 0, -0.22);
      shell.castShadow = true;
      g.add(shell);
      // Hollow inner slot + horizontal pin wafer inside HDMI tip
      box(g, 0.28, 0.08, 0.05, M.cavity, 0, 0.01, -0.34);
      box(g, 0.25, 0.025, 0.08, M.pvcBlack, 0, 0.01, -0.33);
      for (let i = 0; i < 7; i++) {
        box(g, 0.02, 0.012, 0.06, M.gold, -0.09 + i * 0.03, 0.025, -0.33);
      }

      // Ergonomic molded grip housing with blue accent bar & thumb grip treads
      box(g, 0.52, 0.24, 0.44, M.pvcBlack, 0, 0, 0.12);
      box(g, 0.46, 0.26, 0.34, M.pvcDark, 0, 0, 0.12);
      box(g, 0.38, 0.03, 0.10, pbr('#38bdf8', 0.2, 0.3), 0, 0.135, 0.02);
      for (let t = 0; t < 3; t++) {
        box(g, 0.34, 0.02, 0.03, M.darkMetal, 0, 0.135, 0.14 + t * 0.06);
      }
      const boot = cyl(g, 0.10, 0.18, M.pvcBlack, 0, 0, 0.42);
      boot.rotation.x = Math.PI / 2;
    }

    else if (kind === 'usb') {
      isCable = true;
      cableColor = '#1e293b';
      cableRadius = 0.044;
      anchorOffsetZ = 0.48;

      // Rectangular satin-nickel USB Type-A metal shield
      box(g, 0.34, 0.15, 0.30, M.nickel, 0, 0, -0.20);
      // Hollow upper half + Blue USB 3.0 tongue wafer inside lower half!
      box(g, 0.29, 0.055, 0.06, M.cavity, 0, 0.025, -0.33);
      box(g, 0.29, 0.05, 0.26, M.usbBlue, 0, -0.028, -0.21);
      // 4 gold contact strips on top of blue tongue
      for (let i = 0; i < 4; i++) {
        box(g, 0.035, 0.014, 0.20, M.gold, -0.09 + i * 0.06, 0.002, -0.23);
      }
      // Two iconic square locking holes on top of USB-A metal shield!
      [-0.08, 0.08].forEach(hx => {
        box(g, 0.065, 0.02, 0.065, M.cavity, hx, 0.072, -0.23);
      });

      // Overmolded grip body + embossed USB badge
      box(g, 0.42, 0.22, 0.42, M.pvcDark, 0, 0, 0.15);
      box(g, 0.18, 0.02, 0.18, M.nickel, 0, 0.115, 0.12);
      const boot = cyl(g, 0.09, 0.16, M.pvcBlack, 0, 0, 0.42);
      boot.rotation.x = Math.PI / 2;
    }

    else if (kind === 'flashdisk') {
      isCable = false;
      // USB-A metal plug tip with top locking holes & blue wafer
      box(g, 0.33, 0.14, 0.28, M.nickel, 0, 0, -0.28);
      box(g, 0.28, 0.048, 0.24, M.usbBlue, 0, -0.025, -0.29);
      [-0.08, 0.08].forEach(hx => box(g, 0.06, 0.02, 0.06, M.cavity, hx, 0.068, -0.30));

      // Sleek anodized red-crimson aluminum thumb drive body + dark cap trim + lanyard ring
      box(g, 0.42, 0.22, 0.62, pbr('#be123c', 0.65, 0.28), 0, 0, 0.16);
      box(g, 0.44, 0.16, 0.12, M.darkMetal, 0, 0, -0.08);
      // Activity LED window
      box(g, 0.08, 0.02, 0.05, pbr('#38bdf8', 0.1, 0.2, { emissive: '#0284c7' }), 0, 0.115, 0.32);
      // Rear lanyard loop
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.025, 8, 18), M.nickel);
      loop.rotation.x = Math.PI / 2;
      loop.position.set(0, 0, 0.50);
      g.add(loop);
    }

    else if (kind === 'audio') {
      isCable = true;
      cableColor = '#15803d';
      cableRadius = 0.036;
      anchorOffsetZ = 0.45;

      // Authentic 3.5mm TRS Stereo Mini-Jack (Sleeve -> Black Ring -> Ring -> Black Ring -> Conical Tip!)
      const sleeve = cyl(g, 0.048, 0.20, M.gold, 0, 0, -0.16);
      sleeve.rotation.x = Math.PI / 2;
      const ins1 = cyl(g, 0.049, 0.024, M.cavity, 0, 0, -0.27);
      ins1.rotation.x = Math.PI / 2;
      const ring = cyl(g, 0.048, 0.08, M.gold, 0, 0, -0.32);
      ring.rotation.x = Math.PI / 2;
      const ins2 = cyl(g, 0.049, 0.024, M.cavity, 0, 0, -0.37);
      ins2.rotation.x = Math.PI / 2;
      // Tapered tip + ball point
      const tipCone = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.052, 0.09, 16), M.gold);
      tipCone.rotation.x = -Math.PI / 2;
      tipCone.position.set(0, 0, -0.43);
      g.add(tipCone);
      const tipBall = new THREE.Mesh(GEO.sph, M.gold);
      tipBall.scale.setScalar(0.032);
      tipBall.position.set(0, 0, -0.475);
      g.add(tipBall);

      // Knurled metal shoulder + lime-green molded PC Line-Out grip barrel
      const collar = cyl(g, 0.11, 0.08, M.nickel, 0, 0, -0.02);
      collar.rotation.x = Math.PI / 2;
      const grip = cyl(g, 0.135, 0.34, M.audioGreen, 0, 0, 0.19);
      grip.rotation.x = Math.PI / 2;
      const boot = cyl(g, 0.085, 0.14, M.pvcBlack, 0, 0, 0.41);
      boot.rotation.x = Math.PI / 2;
    }

    else if (kind === 'power') {
      isCable = true;
      cableColor = '#0f172a';
      cableRadius = 0.068;
      anchorOffsetZ = 0.56;

      // Authentic House-Shaped Pentagonal IEC C13 Female AC Power Plug!
      const head = new THREE.Mesh(GEO.iecPlug, M.pvcBlack);
      head.position.set(0, 0, 0);
      head.castShadow = true;
      g.add(head);

      // 3 Recessed female pin slots at front face (Earth top-center, Live/Neutral bottom)
      box(g, 0.055, 0.12, 0.06, M.cavity, 0, 0.08, -0.23);
      box(g, 0.055, 0.12, 0.06, M.cavity, -0.14, -0.06, -0.23);
      box(g, 0.055, 0.12, 0.06, M.cavity, 0.14, -0.06, -0.23);

      // Heavy-duty molded grip collar & ribbed strain relief
      box(g, 0.58, 0.42, 0.18, M.pvcDark, 0, 0, 0.25);
      const cordBoot = cyl(g, 0.13, 0.24, M.pvcBlack, 0, 0, 0.45);
      cordBoot.rotation.x = Math.PI / 2;
    }

    else if (kind === 'ram') {
      isCable = false;
      // Detailed DDR4 DIMM RAM Module (Vertical orientation to slot into DIMM rails!)
      M.ramPcb = M.ramPcb || new THREE.MeshStandardMaterial({
        map: SD.Textures.ramStickTex(),
        roughness: 0.42,
        metalness: 0.25
      });
      box(g, 0.09, 1.24, 0.40, M.ramPcb, 0, 0, 0);

      // 3D raised black DRAM IC packages on both sides of PCB
      for (let i = 0; i < 4; i++) {
        box(g, 0.125, 0.22, 0.18, M.pvcBlack, 0, -0.42 + i * 0.28, 0.02);
      }
      // Anodized dark-teal aluminum top heatspreader spine
      box(g, 0.14, 1.26, 0.10, pbr('#0f766e', 0.78, 0.26), 0, 0, 0.18);
      // Bottom gold finger contact strip facing -Z into motherboard slot!
      box(g, 0.095, 0.62, 0.07, M.gold, 0, -0.28, -0.19);
      box(g, 0.095, 0.48, 0.07, M.gold, 0, 0.36, -0.19);
      // Side locking notches at top & bottom for the white DIMM clips
      box(g, 0.11, 0.07, 0.08, M.cavity, 0, 0.56, 0.08);
      box(g, 0.11, 0.07, 0.08, M.cavity, 0, -0.56, 0.08);
    }

    else if (kind === 'ssd') {
      isCable = false;
      // Realistic 2.5" SATA III SSD Casing with Top Barcode Spec Sticker!
      M.ssdTop = M.ssdTop || new THREE.MeshStandardMaterial({
        map: SD.Textures.ssdLabelTex(),
        roughness: 0.36,
        metalness: 0.55
      });
      const body = box(g, 1.06, 0.18, 0.74, M.darkMetal, 0, 0, 0.04);
      body.castShadow = true;
      const sticker = box(g, 1.00, 0.02, 0.68, M.ssdTop, 0, 0.095, 0.04);
      sticker.receiveShadow = true;

      // Authentic Dual L-Shaped SATA Data (7-pin) + SATA Power (15-pin) Edge Connectors at -Z!
      box(g, 0.74, 0.10, 0.14, M.pvcBlack, 0, -0.02, -0.36);
      // 7-pin SATA Data gold fingers + L-key
      box(g, 0.22, 0.03, 0.12, M.gold, -0.20, -0.01, -0.38);
      box(g, 0.03, 0.07, 0.12, M.pvcBlack, -0.31, -0.01, -0.38);
      // 15-pin SATA Power gold fingers + L-key
      box(g, 0.38, 0.03, 0.12, M.gold, 0.15, -0.01, -0.38);
      box(g, 0.03, 0.07, 0.12, M.pvcBlack, -0.04, -0.01, -0.38);
    }

    return { group: g, isCable, cableColor, cableRadius, anchorOffsetZ };
  }

  /* =========================================================================
     2. TRUE-TO-LIFE RECESSED SOCKETS / PORTS ON HARDWARE CHASSIS
     ========================================================================= */
  function createSocketModel(cfg) {
    const g = new THREE.Group();
    g.position.set(cfg.x, cfg.y, cfg.z);
    if (cfg.ry) g.rotation.y = cfg.ry;
    if (cfg.rx) g.rotation.x = cfg.rx;

    const portKind = Array.isArray(cfg.accepts) ? cfg.accepts[0] : cfg.accepts;
    let ledMesh = null;
    let activityLedMesh = null;
    let dimmLatches = null;
    let plugDepth = cfg.plugDepth ?? 0.22;

    if (portKind === 'rj45') {
      plugDepth = 0.20;
      // Stainless steel EMI shielded RJ45 Jack Cage (front face at z = 0.09)
      box(g, 0.50, 0.46, 0.18, M.nickel, 0, 0, 0);
      // Stepped T-shaped RJ45 cavity flush inside bezel (no protruding black box!)
      box(g, 0.34, 0.25, 0.10, M.cavity, 0, -0.03, 0.044);
      box(g, 0.16, 0.09, 0.10, M.cavity, 0, 0.11, 0.044);
      // 8 angled gold spring pins inside RJ45 jack!
      for (let i = 0; i < 8; i++) {
        const pin = box(g, 0.018, 0.10, 0.02, M.gold, -0.105 + i * 0.03, -0.03, 0.068);
        pin.rotation.x = -0.32;
      }
      // Dual Authentic RJ45 Corner LEDs: Top-Left (Link Green), Top-Right (Act Amber)
      const linkMat = new THREE.MeshBasicMaterial({ color: cfg.initialLed || '#334155' });
      ledMesh = box(g, 0.085, 0.06, 0.03, linkMat, -0.17, 0.165, 0.088);
      const actMat = new THREE.MeshBasicMaterial({ color: cfg.initialLed === '#22c55e' ? '#d97706' : '#334155' });
      activityLedMesh = box(g, 0.085, 0.06, 0.03, actMat, 0.17, 0.165, 0.088);
      // Color-coded VLAN / Port collar accent strip underneath
      if (cfg.rimColor) box(g, 0.50, 0.04, 0.04, pbr(cfg.rimColor, 0.18, 0.45), 0, -0.24, 0.08);
    }

    else if (portKind === 'hdmi') {
      plugDepth = 0.25;
      // Beveled Trapezoid HDMI Female Receptacle!
      const outer = new THREE.Mesh(GEO.hdmiPortOuter, M.nickel);
      outer.position.set(0, 0, 0.015);
      g.add(outer);
      const inner = new THREE.Mesh(GEO.hdmiPortInner, M.cavity);
      inner.position.set(0, 0, 0.022);
      g.add(inner);
      // Central horizontal contact tongue inside female HDMI port
      box(g, 0.30, 0.035, 0.08, M.pvcDark, 0, 0.01, 0.052);
      for (let i = 0; i < 7; i++) {
        box(g, 0.02, 0.012, 0.07, M.gold, -0.09 + i * 0.03, 0.032, 0.062);
      }
      const ledMat = new THREE.MeshBasicMaterial({ color: cfg.initialLed || '#334155' });
      ledMesh = box(g, 0.07, 0.05, 0.03, ledMat, 0.29, 0.04, 0.082);
    }

    else if (portKind === 'usb' || portKind === 'flashdisk') {
      plugDepth = 0.27;
      // Rectangular metal USB 3.0 Type-A Port (cavity recessed cleanly inside metal shell)
      box(g, 0.46, 0.24, 0.16, M.nickel, 0, 0, 0.01);
      box(g, 0.37, 0.17, 0.10, M.cavity, 0, 0, 0.044);
      // SuperSpeed Blue tongue wafer inside top half of port
      const tongueColor = cfg.rimColor === '#22c55e' ? pbr('#0284c7', 0.15, 0.35) : M.usbBlue;
      box(g, 0.33, 0.046, 0.10, tongueColor, 0, 0.035, 0.052);
      for (let i = 0; i < 4; i++) {
        box(g, 0.035, 0.012, 0.08, M.gold, -0.09 + i * 0.06, 0.008, 0.064);
      }
      const ledMat = new THREE.MeshBasicMaterial({ color: cfg.initialLed || '#334155' });
      ledMesh = box(g, 0.055, 0.055, 0.03, ledMat, 0.28, 0, 0.082);
    }

    else if (portKind === 'audio') {
      plugDepth = 0.23;
      // Circular Lime-Green PC 3.5mm Line-Out Audio Jack!
      const bezel = cyl(g, 0.16, 0.12, M.audioGreen, 0, 0, 0.025);
      bezel.rotation.x = Math.PI / 2;
      const nut = cyl(g, 0.115, 0.135, M.gold, 0, 0, 0.032);
      nut.rotation.x = Math.PI / 2;
      const bore = cyl(g, 0.062, 0.142, M.cavity, 0, 0, 0.036);
      bore.rotation.x = Math.PI / 2;
    }

    else if (portKind === 'power') {
      plugDepth = 0.21;
      // Recessed IEC C14 Male AC Power Inlet with 3 actual flat metal prongs!
      const outer = new THREE.Mesh(GEO.iecInletOuter, M.pvcDark);
      outer.position.set(0, 0, 0.015);
      g.add(outer);
      const inner = new THREE.Mesh(GEO.iecInletInner, M.cavity);
      inner.position.set(0, 0, 0.022);
      g.add(inner);
      // 3 Male Brass/Nickel Prongs inside cavity! (Earth top-center, Live & Neutral bottom)
      box(g, 0.044, 0.11, 0.11, M.nickel, 0, 0.08, 0.055);
      box(g, 0.044, 0.11, 0.11, M.nickel, -0.14, -0.06, 0.055);
      box(g, 0.044, 0.11, 0.11, M.nickel, 0.14, -0.06, 0.055);

      const ledMat = new THREE.MeshBasicMaterial({ color: cfg.initialLed || '#334155' });
      ledMesh = box(g, 0.07, 0.13, 0.03, ledMat, 0.40, 0, 0.075);
    }

    else if (portKind === 'ram') {
      plugDepth = 0.20;
      // Realistic Motherboard DDR4 DIMM Slot with Articulated White Locking Clips!
      box(g, 0.22, 1.34, 0.16, M.pvcBlack, 0, 0, 0.02);
      box(g, 0.10, 1.25, 0.16, M.cavity, 0, 0, 0.04);
      // Off-center key bridge inside slot matching RAM notch!
      box(g, 0.12, 0.045, 0.15, M.pvcDark, 0, 0.08, 0.05);
      // Rows of tiny gold spring contacts along both inner walls
      for (let y = -0.56; y <= 0.56; y += 0.09) {
        if (Math.abs(y - 0.08) < 0.05) continue;
        box(g, 0.02, 0.04, 0.08, M.gold, -0.048, y, 0.07);
        box(g, 0.02, 0.04, 0.08, M.gold, 0.048, y, 0.07);
      }
      // Top & Bottom Articulated White Ejector Latches (open when empty, snap closed when RAM inserted!)
      const topLatch = new THREE.Group();
      topLatch.position.set(0, 0.68, 0.04);
      box(topLatch, 0.16, 0.16, 0.18, M.latchWhite, 0, 0.07, 0.06);
      topLatch.rotation.x = -0.45; // tilted open
      g.add(topLatch);

      const botLatch = new THREE.Group();
      botLatch.position.set(0, -0.68, 0.04);
      box(botLatch, 0.16, 0.16, 0.18, M.latchWhite, 0, -0.07, 0.06);
      botLatch.rotation.x = 0.45; // tilted open
      g.add(botLatch);

      dimmLatches = { top: topLatch, bot: botLatch };
    }

    else if (portKind === 'ssd') {
      plugDepth = 0.36;
      // 2.5" SATA Hot-Swap Drive Caddy Bay with Side Guide Rails & L-shaped Backplane!
      box(g, 1.18, 0.28, 0.42, M.pvcDark, 0, 0, 0.12);
      box(g, 1.08, 0.20, 0.42, M.cavity, 0, 0.01, 0.14);
      // Left & right metallic guide rails
      box(g, 0.04, 0.16, 0.65, M.nickel, -0.55, 0, 0.26);
      box(g, 0.04, 0.16, 0.65, M.nickel, 0.55, 0, 0.26);
      // Internal SATA backplane receptacle at back of bay
      box(g, 0.76, 0.10, 0.08, M.pvcBlack, 0, -0.01, -0.02);
      box(g, 0.22, 0.025, 0.06, M.gold, -0.20, 0, 0.01);
      box(g, 0.38, 0.025, 0.06, M.gold, 0.15, 0, 0.01);

      const ledMat = new THREE.MeshBasicMaterial({ color: cfg.initialLed || '#334155' });
      ledMesh = box(g, 0.08, 0.06, 0.04, ledMat, 0.50, 0.17, 0.34);
    }

    // Crisp Engraved Port Legend Plate right below/beside port
    if (cfg.shortTag) {
      const tagCv = document.createElement('canvas');
      tagCv.width = 192; tagCv.height = 48;
      const ctx = tagCv.getContext('2d');
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(0, 0, 192, 48);
      ctx.strokeStyle = cfg.rimColor || '#64748b';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 188, 44);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.shortTag, 96, 25, 178);
      const tagTex = new THREE.CanvasTexture(tagCv);
      const tagPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(cfg.tagW || 0.56, 0.14),
        new THREE.MeshBasicMaterial({ map: tagTex })
      );
      tagPlane.position.set(cfg.tagX || 0, cfg.tagY ?? -0.31, 0.095);
      tagPlane.userData.disposeTex = tagTex;
      g.add(tagPlane);
    }

    // Magnetic Snap Ring Guide
    const guideMat = new THREE.MeshBasicMaterial({ color: '#14b8a6', transparent: true, opacity: 0 });
    const guide = new THREE.Mesh(GEO.ring, guideMat);
    guide.scale.setScalar(portKind === 'ram' || portKind === 'ssd' ? 1.15 : 0.72);
    guide.position.set(0, 0, 0.14);
    g.add(guide);

    // Generous Hit Volume
    const hitW = portKind === 'ssd' ? 1.3 : portKind === 'ram' ? 0.55 : 0.65;
    const hitH = portKind === 'ram' ? 1.45 : 0.55;
    const hit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
    hit.scale.set(hitW, hitH, 0.65);
    hit.position.set(0, 0, 0.16);
    hit.userData = {
      interactType: 'socket',
      socketId: cfg.id,
      clickId: 'sock_' + cfg.id,
      label: cfg.label,
      sub: 'Port / Slot Tujuan'
    };
    g.add(hit);

    return {
      id: cfg.id,
      label: cfg.label,
      accepts: cfg.accepts,
      group: g,
      hit,
      guide,
      guideMat,
      led: ledMesh,
      actLed: activityLedMesh,
      dimmLatches,
      snapOffset: new THREE.Vector3(0, 0, plugDepth),
      occupant: null,
      setOccupiedState(occupied) {
        if (ledMesh) ledMesh.material.color.set(occupied ? '#22c55e' : (cfg.emptyLed || '#334155'));
        if (activityLedMesh) activityLedMesh.material.color.set(occupied ? '#f59e0b' : '#334155');
        if (dimmLatches) {
          // Snap white DIMM clips inward to lock the RAM stick!
          dimmLatches.top.rotation.x = occupied ? 0 : -0.45;
          dimmLatches.bot.rotation.x = occupied ? 0 : 0.45;
        }
      }
    };
  }

  return {
    GEO,
    M,
    pbr,
    box,
    cyl,
    createPlugModel,
    createSocketModel
  };
})();
