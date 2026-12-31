/* =========================================================================
   REALISTIC 3D HARDWARE STATIONS & OFFICE PROPS
   Builds detailed ATX PC Rear I/O, Open Motherboard PC with spinning CPU fan,
   LCD Monitor, Laser Printer, Managed VLAN Switch, Dual-Band Router,
   4U Enterprise Server Rack, CLI Terminal, and Goose-Neck Desk Lamp!
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Hardware = (() => {
  const { GEO, M, pbr, box, cyl, createSocketModel } = SD.Connectors;

  function makeLabelSprite(text, bg = '#0f172a', border = '#14b8a6') {
    const c = document.createElement('canvas');
    c.width = 420; c.height = 68;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.strokeStyle = border;
    g.lineWidth = 4;
    g.beginPath(); g.roundRect(4, 4, 412, 60, 12); g.fill(); g.stroke();
    g.fillStyle = '#f8fafc';
    g.font = '700 26px "Plus Jakarta Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 210, 35, 390);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    sp.scale.set(2.05, 0.33, 1);
    sp.userData.disposeTex = tex;
    return sp;
  }

  // Articulated Goose-Neck Technician Desk Lamp on Left Side of Workbench!
  function buildDeskLamp(parent, x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    cyl(g, 0.45, 0.10, M.pvcDark, 0, 0.05, 0);
    const stem1 = cyl(g, 0.045, 1.8, M.darkMetal, 0, 0.92, -0.1);
    stem1.rotation.z = -0.18;
    box(g, 0.12, 0.12, 0.12, M.nickel, 0.16, 1.78, -0.1);
    const stem2 = cyl(g, 0.04, 1.6, M.darkMetal, 0.72, 2.35, 0.15);
    stem2.rotation.z = -0.88;
    stem2.rotation.x = 0.22;
    // Lamp shade hood + warm LED bulb diffuser (not blown-out white)
    const hood = new THREE.Group();
    hood.position.set(1.35, 2.75, 0.35);
    hood.lookAt(2.4, 0.5, 0.8);
    cyl(hood, 0.34, 0.26, M.pvcDark, 0, 0, 0).rotation.x = Math.PI / 2;
    const bulb = cyl(hood, 0.26, 0.04, new THREE.MeshBasicMaterial({ color: 0xe6c78c }), 0, 0, 0.12);
    bulb.rotation.x = Math.PI / 2;
    g.add(hood);
    parent.add(g);
  }

  function buildTerminalMonitor(parent, x, z, registerClickable) {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    tg.rotation.y = -0.36;

    box(tg, 2.05, 1.38, 0.12, M.pvcBlack, 0, 1.12, 0);
    box(tg, 1.96, 1.28, 0.03, M.darkMetal, 0, 1.12, 0.055);
    const scrTex = SD.Textures.panelTexture(
      ['TERMINAL CLI TEKNISI', 'IT-ADMIN@WORKBENCH:~$ _', 'Status: Siap Eksekusi', 'Klik layar untuk ketik'],
      '#050c14', '#2dd4bf', '#14b8a6'
    );
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(1.86, 1.18),
      new THREE.MeshBasicMaterial({ map: scrTex })
    );
    scr.position.set(0, 1.12, 0.075);
    scr.userData.disposeTex = scrTex;
    tg.add(scr);

    cyl(tg, 0.10, 0.52, M.darkMetal, 0, 0.26, -0.05);
    box(tg, 0.85, 0.07, 0.56, M.pvcDark, 0, 0.035, 0);

    const hit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
    hit.scale.set(2.15, 1.5, 0.45);
    hit.position.set(0, 1.05, 0.08);
    registerClickable('terminal', 'Monitor Terminal CLI', 'Klik untuk membuka konsol perintah', hit);
    tg.add(hit);
    parent.add(tg);
  }

  function buildInteractiveSwitchButton(parent, cfg, registerClickable) {
    const g = new THREE.Group();
    g.position.set(cfg.x, cfg.y, cfg.z);
    // Bezel housing
    box(g, cfg.w + 0.08, cfg.h + 0.08, 0.08, M.pvcBlack, 0, 0, 0);
    // Tactile cap
    const capMat = pbr(cfg.color || '#14b8a6', 0.25, 0.35, { emissive: cfg.emissive || '#000000' });
    const cap = box(g, cfg.w, cfg.h, 0.12, capMat, 0, 0, 0.05);

    if (cfg.tag) {
      const cv = document.createElement('canvas');
      cv.width = 192; cv.height = 56;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 192, 56);
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(cfg.tag, 96, 28, 178);
      const tex = new THREE.CanvasTexture(cv);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w * 0.92, cfg.h * 0.68), new THREE.MeshBasicMaterial({ map: tex }));
      pl.position.set(0, 0, 0.115);
      pl.userData.disposeTex = tex;
      g.add(pl);
    }

    const hit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
    hit.scale.set(cfg.w + 0.25, cfg.h + 0.25, 0.38);
    hit.position.set(0, 0, 0.08);
    registerClickable(cfg.id, cfg.label, cfg.sub, hit);
    g.add(hit);
    parent.add(g);
    return { group: g, cap, capMat };
  }

  /* Build Complete Station Device + Register All Sockets & Clickable Controls */
  function buildWorkbenchStation(type, withVirus, stationGroup, callbacks) {
    const { addSocket, addClickable } = callbacks;
    let animatedFan = null;
    let virusMesh = null;
    let reactionFns = [];

    // Studio Technician Desk Lamp on left + CLI Monitor on right (shifted cleanly if Threat Scanner Pod is active)
    buildDeskLamp(stationGroup, -4.4, -0.8);
    buildTerminalMonitor(stationGroup, withVirus ? 4.05 : 3.55, -1.05, addClickable);

    const main = new THREE.Group();
    main.position.set(withVirus ? -0.95 : -0.65, 0, -1.15);
    stationGroup.add(main);

    const metalPlateMat = new THREE.MeshStandardMaterial({
      map: SD.Textures.brushedMetal('#526072', false),
      metalness: 0.72,
      roughness: 0.38
    });
    const darkChassisMat = new THREE.MeshStandardMaterial({
      map: SD.Textures.brushedMetal('#18202f', true),
      metalness: 0.50,
      roughness: 0.48
    });

    if (type === 'pc_rear') {
      // Realistic ATX Mid-Tower Rear Chassis (widened cleanly so ports never crowd)
      box(main, 3.60, 2.68, 1.55, darkChassisMat, 0, 1.34, 0);
      // Brushed Aluminum Motherboard I/O Shield Recess (generous margins for every port + label)
      box(main, 1.98, 1.72, 0.05, metalPlateMat, 0.62, 1.66, 0.77);
      // Exhaust 120mm Fan Grille (Top Left) with spinning blades inside (clear of backplate, no z-fighting)
      box(main, 0.96, 0.96, 0.05, M.pvcBlack, -1.04, 1.90, 0.77);
      const fanGroup = new THREE.Group();
      fanGroup.position.set(-1.04, 1.90, 0.82);
      cyl(fanGroup, 0.14, 0.04, M.pvcDark, 0, 0, 0).rotation.x = Math.PI / 2;
      for (let b = 0; b < 7; b++) {
        const blade = box(fanGroup, 0.10, 0.36, 0.018, M.darkMetal, 0, 0, 0.012);
        blade.rotation.z = (b / 7) * Math.PI * 2;
        blade.position.set(Math.cos(blade.rotation.z) * 0.19, Math.sin(blade.rotation.z) * 0.19, 0.012);
      }
      main.add(fanGroup);
      animatedFan = fanGroup;

      // PCIe Expansion Slot Covers (Middle Left)
      for (let s = 0; s < 3; s++) {
        box(main, 0.95, 0.10, 0.05, M.darkMetal, -1.04, 0.80 + s * 0.15, 0.78);
      }

      // Bottom ATX Power Supply Unit (PSU) Bay + Honeycomb Grille + Red Rocker Switch (well clear of AC inlet)
      box(main, 3.30, 0.56, 0.06, M.pvcBlack, 0, 0.34, 0.77);
      box(main, 0.90, 0.36, 0.04, M.darkMetal, -0.92, 0.34, 0.80); // PSU exhaust vent
      box(main, 0.18, 0.24, 0.08, pbr('#b91c1c', 0.2, 0.42), -0.18, 0.34, 0.80); // Red PSU I/O Rocker

      // Interactive Status Diagnostic Panel Button + Live Status LED Strip
      buildInteractiveSwitchButton(main, {
        id: 'btn_pc_test', label: 'Panel Diagnostik & Indikator PC', sub: 'Klik untuk uji daya / Num Lock / audio',
        x: -1.04, y: 1.24, z: 0.78, w: 0.84, h: 0.28, color: '#0284c7', tag: 'UJI STATUS'
      }, addClickable);
      const pcDiagLedMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
      box(main, 0.78, 0.055, 0.05, pcDiagLedMat, -1.04, 1.44, 0.79);
      // 4 Knurled Corner Chassis Thumbscrews
      [[-1.68, 2.54], [1.68, 2.54], [-1.68, 0.14], [1.68, 0.14]].forEach(([sx, sy]) => {
        cyl(main, 0.055, 0.09, M.nickel, sx, sy, 0.79).rotation.x = Math.PI / 2;
      });
      reactionFns.push((stepIdx, totalSteps) => {
        if (stepIdx >= totalSteps) pcDiagLedMat.color.set('#22c55e');
      });

      const lbl = makeLabelSprite('PANEL BELAKANG PC (ATX I/O & PSU)', '#0f172a', '#38bdf8');
      lbl.position.set(0, 2.94, 0);
      main.add(lbl);

      // Cleanly spaced Rear I/O Ports (zero tag or mesh collision!)
      addSocket(createSocketModel({ id: 'lan',   label: 'Port LAN Gigabit (RJ45)', accepts: 'rj45', x: 0.14, y: 2.18, z: 0.79, shortTag: 'LAN RJ45', rimColor: '#f59e0b', initialLed: '#ef4444', tagY: -0.32 }), main);
      addSocket(createSocketModel({ id: 'hdmi',  label: 'Port HDMI Display',       accepts: 'hdmi', x: 1.08, y: 2.18, z: 0.79, shortTag: 'HDMI OUT', rimColor: '#38bdf8', tagY: -0.32 }), main);
      addSocket(createSocketModel({ id: 'usb1',  label: 'Port USB 3.0 (Port 1)',   accepts: ['usb', 'flashdisk'], x: 0.14, y: 1.56, z: 0.79, shortTag: 'USB 1', rimColor: '#94a3b8', tagY: -0.23 }), main);
      addSocket(createSocketModel({ id: 'usb2',  label: 'Port USB 3.0 (Port 2 Sehat)', accepts: ['usb', 'flashdisk'], x: 1.08, y: 1.56, z: 0.79, shortTag: 'USB 2 OK', rimColor: '#22c55e', tagY: -0.23 }), main);
      addSocket(createSocketModel({ id: 'audio', label: 'Jack Audio Line-Out 3.5mm', accepts: 'audio', x: 0.14, y: 1.06, z: 0.79, shortTag: 'LINE OUT', rimColor: '#22c55e', tagX: 0.62, tagY: 0.0, tagW: 0.68 }), main);
      addSocket(createSocketModel({ id: 'power', label: 'Inlet Daya AC PSU (IEC C14)', accepts: 'power', x: 0.96, y: 0.34, z: 0.79, shortTag: 'AC 230V', rimColor: '#ef4444', tagX: -0.70, tagY: 0.0, tagW: 0.62 }), main);
    }

    else if (type === 'pc_open') {
      // Open Side-Panel PC Workstation showing Realistic Copper-Trace Motherboard!
      box(main, 3.70, 2.64, 1.35, darkChassisMat, 0, 1.32, 0);
      const moboMat = new THREE.MeshStandardMaterial({
        map: SD.Textures.motherboardPCB(),
        roughness: 0.52,
        metalness: 0.20
      });
      box(main, 3.30, 2.28, 0.08, moboMat, 0, 1.32, 0.65);

      // Realistic Aluminum Fin Tower CPU Cooler + Copper Heatpipes + Spinning PWM Fan!
      box(main, 0.92, 0.92, 0.28, metalPlateMat, -0.78, 1.66, 0.80);
      [-0.25, 0, 0.25].forEach(hx => cyl(main, 0.032, 1.02, pbr('#b45309', 0.84, 0.26), -0.78 + hx, 1.66, 0.78));
      const cpuFan = new THREE.Group();
      cpuFan.position.set(-0.78, 1.66, 0.985);
      cyl(cpuFan, 0.13, 0.04, M.pvcBlack, 0, 0, 0).rotation.x = Math.PI / 2;
      for (let b = 0; b < 9; b++) {
        const bl = box(cpuFan, 0.08, 0.35, 0.018, M.pvcDark, 0, 0, 0.01);
        bl.rotation.z = (b / 9) * Math.PI * 2;
        bl.position.set(Math.cos(bl.rotation.z) * 0.185, Math.sin(bl.rotation.z) * 0.185, 0.01);
      }
      main.add(cpuFan);
      animatedFan = cpuFan;

      // VRM Heatsink, CR2032 Silver CMOS Coin Battery, Chipset Heatsink & GPU PCIe x16 Slot
      box(main, 0.24, 0.82, 0.18, M.darkMetal, -1.42, 1.66, 0.75);
      cyl(main, 0.13, 0.04, M.nickel, -0.22, 0.96, 0.70).rotation.x = Math.PI / 2;
      box(main, 1.25, 0.11, 0.12, M.nickel, -0.72, 0.72, 0.73);
      // 24-Pin ATX Braided Motherboard Power Header on right edge
      box(main, 0.16, 0.68, 0.18, M.pvcBlack, 1.46, 1.54, 0.74);
      // 2-Digit 7-Segment POST Debug Code LED Display (Amber "00" -> Emerald "FF" on boot!)
      box(main, 0.34, 0.22, 0.08, M.pvcBlack, -0.20, 2.24, 0.72);
      const postLedMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
      box(main, 0.26, 0.12, 0.09, postLedMat, -0.20, 2.24, 0.73);
      reactionFns.push((stepIdx, totalSteps) => {
        if (stepIdx >= totalSteps) postLedMat.color.set('#22c55e');
      });

      // Bottom PSU Shroud
      box(main, 1.65, 0.44, 0.36, M.pvcBlack, -0.75, 0.38, 0.82);

      // Front Header Power / POST Test Button
      buildInteractiveSwitchButton(main, {
        id: 'btn_pc_power', label: 'Tombol Power & POST Motherboard', sub: 'Klik untuk menyalakan & uji booting PC',
        x: -1.25, y: 2.26, z: 0.72, w: 0.68, h: 0.28, color: '#16a34a', tag: 'POWER ON'
      }, addClickable);

      const lbl = makeLabelSprite('INTERIOR MOTHERBOARD (SLOT DIMM & SATA)', '#0f172a', '#22c55e');
      lbl.position.set(0, 2.90, 0);
      main.add(lbl);

      // Clean non-overlapping DDR4 DIMM Slot (label on right side!) & 2.5" SATA Drive Caddy Bay!
      addSocket(createSocketModel({ id: 'ram',  label: 'Slot RAM DDR4 DIMM_A1', accepts: 'ram', x: 0.42, y: 1.66, z: 0.70, shortTag: 'DDR4 DIMM', rimColor: '#f59e0b', tagX: 0.56, tagY: 0.0, tagW: 0.72 }), main);
      addSocket(createSocketModel({ id: 'sata', label: 'Drive Bay SSD SATA III', accepts: 'ssd', x: 0.96, y: 0.46, z: 0.66, shortTag: 'SATA 6Gbps', rimColor: '#38bdf8', tagW: 0.76, tagY: -0.26 }), main);
    }

    else if (type === 'monitor_rear') {
      // Modern IPS Office Monitor Rear I/O & Stand (wider recessed bay so HDMI & AC never crowd)
      box(main, 3.45, 2.06, 0.20, darkChassisMat, 0, 1.58, 0);
      box(main, 2.25, 0.82, 0.10, metalPlateMat, 0.15, 1.40, 0.11);
      cyl(main, 0.13, 0.85, metalPlateMat, -1.12, 0.55, 0.06);
      box(main, 1.45, 0.08, 0.85, M.darkMetal, -0.35, 0.04, 0.05);

      buildInteractiveSwitchButton(main, {
        id: 'btn_mon_led', label: 'Lampu Indikator & OSD Status', sub: 'Klik untuk cek sinyal daya monitor',
        x: -1.12, y: 0.82, z: 0.12, w: 0.68, h: 0.26, color: '#d97706', tag: 'CEK LED'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_mon_input', label: 'Tombol Input Source / Menu OSD', sub: 'Klik untuk memilih input HDMI / sinkronisasi',
        x: 1.12, y: 0.82, z: 0.12, w: 0.74, h: 0.26, color: '#0d9488', tag: 'INPUT SRC'
      }, addClickable);

      const lbl = makeLabelSprite('MONITOR LCD & PANEL INPUT VIDEO', '#0f172a', '#38bdf8');
      lbl.position.set(0, 2.90, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'hdmi',  label: 'Port HDMI 1 (Monitor)', accepts: 'hdmi',  x: -0.38, y: 1.42, z: 0.16, shortTag: 'HDMI-1', rimColor: '#38bdf8', initialLed: '#f59e0b', tagY: -0.26 }), main);
      addSocket(createSocketModel({ id: 'power', label: 'Inlet Daya AC Monitor', accepts: 'power', x: 0.58,  y: 1.42, z: 0.16, shortTag: 'AC IN',  rimColor: '#94a3b8', initialLed: '#22c55e', tagY: -0.32 }), main);
    }

    else if (type === 'printer_unit') {
      // Enterprise Office Laser Printer (calm matte light-grey body, never blinding white)
      box(main, 2.90, 1.24, 1.82, pbr('#94a3b8', 0.12, 0.56), 0, 0.62, 0);
      box(main, 2.92, 0.26, 1.54, darkChassisMat, 0, 1.32, -0.08);
      box(main, 1.80, 0.26, 0.06, pbr('#64748b', 0.10, 0.58), 0, 0.20, 0.91);
      const paperIn = box(main, 1.45, 0.86, 0.04, pbr('#cbd5e1', 0.04, 0.86), 0, 1.68, -0.78);
      paperIn.rotation.x = -0.22;
      const paperOut = box(main, 1.42, 0.035, 0.62, pbr('#cbd5e1', 0.04, 0.86), 0, 0.42, 0.94);
      const printerLedMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      box(main, 0.18, 0.06, 0.05, printerLedMat, -0.94, 1.14, 0.93);
      reactionFns.push((stepIdx, totalSteps) => {
        if (stepIdx >= 1) printerLedMat.color.set('#22c55e');
        if (stepIdx >= totalSteps) paperOut.position.z = 1.28; // Printed test page slides out!
      });

      buildInteractiveSwitchButton(main, {
        id: 'btn_printer_power', label: 'Tombol Daya (Power) Printer', sub: 'Klik untuk menyalakan unit printer',
        x: -0.94, y: 0.94, z: 0.92, w: 0.68, h: 0.26, color: '#dc2626', tag: 'POWER'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_printer_test', label: 'Tombol Test Print', sub: 'Klik untuk mencetak halaman uji',
        x: 0.94, y: 0.94, z: 0.92, w: 0.72, h: 0.26, color: '#0d9488', tag: 'TEST PRINT'
      }, addClickable);

      const lbl = makeLabelSprite('LASERJET PRINTER KANTOR', '#0f172a', '#94a3b8');
      lbl.position.set(0, 2.48, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'usb_p', label: 'Port USB Data Printer', accepts: 'usb', x: 0, y: 0.90, z: 0.92, shortTag: 'USB DATA', rimColor: '#38bdf8', initialLed: '#ef4444', tagY: -0.24 }), main);
    }

    else if (type === 'switch_rack') {
      // 1U Rackmount Managed Gigabit VLAN Switch with Brushed Metal Ears
      box(main, 3.90, 1.04, 1.52, pbr('#17304d', 0.58, 0.40), 0, 0.52, 0);
      box(main, 3.70, 0.88, 0.05, metalPlateMat, 0, 0.52, 0.76);
      [-2.05, 2.05].forEach(ex => box(main, 0.20, 1.02, 0.08, M.nickel, ex, 0.52, 0.74));

      const lbl = makeLabelSprite('MANAGED GIGABIT VLAN SWITCH (802.1Q / STP)', '#0f172a', '#38bdf8');
      lbl.position.set(0, 1.54, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'sw_guest', label: 'Port 1 (VLAN 99 Tamu)',     accepts: 'rj45', x: -1.30, y: 0.60, z: 0.79, shortTag: 'P1 TAMU', rimColor: '#f59e0b', initialLed: '#f59e0b', tagY: -0.33 }), main);
      addSocket(createSocketModel({ id: 'sw_loop',  label: 'Port 3 (Loop Storm!)',      accepts: 'rj45', x: -0.45, y: 0.60, z: 0.79, shortTag: 'P3 LOOP', rimColor: '#ef4444', initialLed: '#ef4444', tagY: -0.33 }), main);
      addSocket(createSocketModel({ id: 'sw_fin',   label: 'Port 5 (VLAN 20 Keuangan)', accepts: 'rj45', x: 0.40,  y: 0.60, z: 0.79, shortTag: 'P5 KEU',  rimColor: '#22c55e', initialLed: '#334155', tagY: -0.33 }), main);

      buildInteractiveSwitchButton(main, {
        id: 'btn_sw_stp', label: 'Sakelar Proteksi STP & Subnet', sub: 'Klik untuk aktifkan Spanning Tree / Subnet',
        x: 1.34, y: 0.60, z: 0.79, w: 0.76, h: 0.34, color: '#0d9488', tag: 'STP / VLAN'
      }, addClickable);
    }

    else if (type === 'router_unit') {
      // Enterprise Dual-Antenna Gigabit Router & DHCP Appliance
      box(main, 3.50, 0.98, 1.50, darkChassisMat, 0, 0.49, 0);
      box(main, 3.30, 0.82, 0.05, metalPlateMat, 0, 0.49, 0.75);
      [-1.38, 1.38].forEach(ax => {
        cyl(main, 0.07, 0.16, M.gold, ax, 1.02, -0.52);
        const ant = cyl(main, 0.05, 1.45, M.pvcBlack, ax, 1.68, -0.52);
        ant.rotation.z = -ax * 0.12;
      });

      const lbl = makeLabelSprite('ENTERPRISE GATEWAY ROUTER & DHCP', '#0f172a', '#14b8a6');
      lbl.position.set(0, 1.72, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'wan',  label: 'Port WAN Uplink (Biru)', accepts: 'rj45', x: -1.16, y: 0.56, z: 0.78, shortTag: 'WAN ISP', rimColor: '#38bdf8', tagY: -0.33 }), main);
      addSocket(createSocketModel({ id: 'lan1', label: 'Port LAN 1 Gateway',     accepts: 'rj45', x: -0.36, y: 0.56, z: 0.78, shortTag: 'LAN 1',   rimColor: '#f59e0b', tagY: -0.33 }), main);

      buildInteractiveSwitchButton(main, {
        id: 'btn_router_gw', label: 'Konfigurasi Gateway & Tabel IP', sub: 'Klik untuk cek / terapkan Default Gateway',
        x: 0.48, y: 0.56, z: 0.78, w: 0.70, h: 0.30, color: '#0284c7', tag: 'GATEWAY'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_router_dhcp', label: 'Kontrol Pool DHCP Server', sub: 'Klik untuk aktifkan / perluas pool DHCP',
        x: 1.28, y: 0.56, z: 0.78, w: 0.70, h: 0.30, color: '#16a34a', tag: 'DHCP POOL'
      }, addClickable);
    }

    else {
      // 4U Enterprise Rack Server with Hot-Swap Drive Bays & OLED Admin Panel
      box(main, 2.86, 2.66, 1.55, darkChassisMat, 0, 1.33, 0);
      box(main, 2.66, 2.46, 0.05, metalPlateMat, 0, 1.33, 0.77);

      // 4 Hot-Swap SAS/NVMe Drive Caddies on Left Column
      for (let b = 0; b < 4; b++) {
        box(main, 1.05, 0.34, 0.08, M.pvcBlack, -0.70, 0.54 + b * 0.48, 0.80);
        box(main, 0.16, 0.24, 0.10, pbr('#b91c1c', 0.35, 0.35), -0.26, 0.54 + b * 0.48, 0.82);
        box(main, 0.07, 0.07, 0.05, new THREE.MeshBasicMaterial({ color: b === 0 ? '#f59e0b' : '#22c55e' }), -1.10, 0.54 + b * 0.48, 0.84);
      }

      const lbl = makeLabelSprite('ENTERPRISE RACK SERVER NODE', '#0f172a', '#f59e0b');
      lbl.position.set(0, 2.92, 0);
      main.add(lbl);

      buildInteractiveSwitchButton(main, {
        id: 'btn_srv_console', label: 'KVM Admin Console & Log Viewer', sub: 'Klik untuk cek log / konsol admin',
        x: 0.62, y: 2.12, z: 0.79, w: 0.98, h: 0.30, color: '#0d9488', tag: 'ADMIN LOG'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_srv_map', label: 'Modul Storage RAID & Direktori', sub: 'Klik untuk petakan drive / izin / akun',
        x: 0.62, y: 1.62, z: 0.79, w: 0.98, h: 0.30, color: '#0284c7', tag: 'STORAGE'
      }, addClickable);

      addSocket(createSocketModel({ id: 'srv_lan', label: 'Port LAN Management / eth0', accepts: 'rj45', x: 0.20, y: 0.94, z: 0.79, shortTag: 'ETH0 LAN', rimColor: '#f59e0b', initialLed: '#22c55e', tagY: -0.33 }), main);
      addSocket(createSocketModel({ id: 'srv_usb', label: 'Port USB Hardware Token 2FA', accepts: ['flashdisk', 'usb'], x: 0.98, y: 0.94, z: 0.79, shortTag: 'USB SEC', rimColor: '#22c55e', tagY: -0.24 }), main);
    }

    // Dedicated Hardware Antivirus Threat Scanner Pod + Multi-Layered 3D Cyber-Virus!
    if (withVirus) {
      const pod = new THREE.Group();
      pod.position.set(1.92, 0, -0.58);
      stationGroup.add(pod);

      // 1. Sleek Brushed-Metal Hardware Scanner Base Dock
      cyl(pod, 0.62, 0.12, darkChassisMat, 0, 0.06, 0);
      cyl(pod, 0.50, 0.08, metalPlateMat, 0, 0.14, 0);
      const lensMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      cyl(pod, 0.34, 0.03, lensMat, 0, 0.185, 0);
      // Warning LED ring around scanner rim
      const ledRingMat = new THREE.MeshBasicMaterial({ color: '#f43f5e' });
      const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.022, 8, 28), ledRingMat);
      rimRing.rotation.x = Math.PI / 2;
      rimRing.position.y = 0.175;
      pod.add(rimRing);

      // Translucent Holographic Containment Beam Cone rising from emitter lens
      const beamMat = new THREE.MeshBasicMaterial({
        color: '#f43f5e',
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const beamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.30, 1.38, 20, 1, true), beamMat);
      beamCone.position.y = 0.88;
      pod.add(beamCone);

      // 2. Multi-Layered 3D Malware Core Construct floating cleanly inside the scanner beam
      const threatGroup = new THREE.Group();
      threatGroup.position.set(0, 1.18, 0);
      pod.add(threatGroup);

      // Glowing faceted inner core
      const coreMat = pbr('#dc2626', 0.35, 0.22, { emissive: '#991b1b' });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), coreMat);
      threatGroup.add(core);

      // Outer wireframe cyber-lattice cage (counter-rotates!)
      const cageMat = new THREE.MeshBasicMaterial({ color: '#fb7185', wireframe: true, transparent: true, opacity: 0.72 });
      const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), cageMat);
      threatGroup.add(cage);

      // Two tilted orbiting corrupted data rings
      const ringMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.85 });
      const orbit1 = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.018, 8, 28), ringMat);
      orbit1.rotation.set(0.65, 0.3, 0);
      threatGroup.add(orbit1);

      const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 8, 24), new THREE.MeshBasicMaterial({ color: '#e879f9', transparent: true, opacity: 0.8 }));
      orbit2.rotation.set(-0.75, 0.5, 0.4);
      threatGroup.add(orbit2);

      // 8 Metallic Virus Spike Nodes protruding symmetrically
      const spikeMat = pbr('#f43f5e', 0.65, 0.25, { emissive: '#881337' });
      const coneGeo = new THREE.ConeGeometry(0.055, 0.22, 8);
      const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[0.7,0.7,0],[-0.7,0.7,0]];
      const up = new THREE.Vector3(0, 1, 0);
      dirs.forEach(d => {
        const vec = new THREE.Vector3(...d).normalize();
        const sp = new THREE.Mesh(coneGeo, spikeMat);
        sp.position.copy(vec).multiplyScalar(0.34);
        sp.quaternion.setFromUnitVectors(up, vec);
        threatGroup.add(sp);
      });

      // Clean readable label above the scanner hologram (zero overlap with PC title!)
      const threatTag = makeLabelSprite('MALWARE AKTIF (KLIK SCAN)', '#1f0a14', '#f43f5e');
      threatTag.scale.set(1.75, 0.28, 1);
      threatTag.position.set(0, 1.98, 0);
      pod.add(threatTag);

      // Generous Clickable Hitbox covering both the hologram & scanner dock
      const hit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
      hit.scale.set(1.25, 1.95, 1.25);
      hit.position.set(0, 1.0, 0);
      addClickable('virus_obj', 'Scanner Malware / Ancaman Aktif', 'Klik untuk jalankan scan & karantina!', hit);
      pod.add(hit);

      pod.userData.threatGroup = threatGroup;
      pod.userData.animate = now => {
        if (!threatGroup.visible) return;
        core.rotation.y = now * 0.0016;
        core.rotation.x = now * 0.0010;
        cage.rotation.y = -now * 0.0012;
        cage.rotation.z = now * 0.0008;
        orbit1.rotation.z = now * 0.0024;
        orbit2.rotation.z = -now * 0.0020;
        threatGroup.position.y = 1.18 + Math.sin(now * 0.0038) * 0.07;
      };
      pod.userData.clean = () => {
        threatGroup.visible = false;
        threatTag.visible = false;
        lensMat.color.set('#22c55e');
        ledRingMat.color.set('#22c55e');
        beamMat.color.set('#22c55e');
        beamMat.opacity = 0.06;
      };
      virusMesh = pod;
    }

    return {
      animatedFan,
      virusMesh,
      triggerReaction(stepIdx, totalSteps) {
        reactionFns.forEach(fn => fn(stepIdx, totalSteps));
      }
    };
  }

  return {
    makeLabelSprite,
    buildWorkbenchStation
  };
})();
