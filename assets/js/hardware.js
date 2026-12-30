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
    // Lamp shade hood + glowing warm LED bulb diffuser
    const hood = new THREE.Group();
    hood.position.set(1.35, 2.75, 0.35);
    hood.lookAt(2.4, 0.5, 0.8);
    cyl(hood, 0.34, 0.26, M.pvcDark, 0, 0, 0).rotation.x = Math.PI / 2;
    const bulb = cyl(hood, 0.28, 0.04, new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), 0, 0, 0.12);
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

    // Studio Technician Desk Lamp on left + CLI Monitor on right
    buildDeskLamp(stationGroup, -4.4, -0.8);
    buildTerminalMonitor(stationGroup, 3.55, -1.05, addClickable);

    const main = new THREE.Group();
    main.position.set(-0.65, 0, -1.15);
    stationGroup.add(main);

    const metalPlateMat = new THREE.MeshStandardMaterial({
      map: SD.Textures.brushedMetal('#708094', false),
      metalness: 0.78,
      roughness: 0.32
    });
    const darkChassisMat = new THREE.MeshStandardMaterial({
      map: SD.Textures.brushedMetal('#1c2536', true),
      metalness: 0.55,
      roughness: 0.45
    });

    if (type === 'pc_rear') {
      // Realistic ATX Mid-Tower Rear Chassis
      box(main, 3.3, 2.58, 1.55, darkChassisMat, 0, 1.29, 0);
      // Brushed Aluminum Motherboard I/O Shield Recess (Top Right)
      box(main, 1.65, 1.48, 0.05, metalPlateMat, 0.62, 1.65, 0.77);
      // Exhaust 120mm Fan Grille (Top Left) with fan blades inside!
      box(main, 0.96, 0.96, 0.06, M.pvcBlack, -0.92, 1.85, 0.77);
      const fanGroup = new THREE.Group();
      fanGroup.position.set(-0.92, 1.85, 0.79);
      cyl(fanGroup, 0.14, 0.05, M.pvcDark, 0, 0, 0).rotation.x = Math.PI / 2;
      for (let b = 0; b < 7; b++) {
        const blade = box(fanGroup, 0.10, 0.38, 0.02, M.darkMetal, 0, 0, 0);
        blade.rotation.z = (b / 7) * Math.PI * 2;
        blade.position.set(Math.cos(blade.rotation.z) * 0.2, Math.sin(blade.rotation.z) * 0.2, 0);
      }
      main.add(fanGroup);
      animatedFan = fanGroup;

      // PCIe Expansion Slot Covers (Middle Left)
      for (let s = 0; s < 3; s++) {
        box(main, 0.95, 0.11, 0.05, M.darkMetal, -0.92, 0.86 + s * 0.16, 0.78);
      }

      // Bottom ATX Power Supply Unit (PSU) Bay + Honeycomb Mesh + Rocker Switch
      box(main, 3.05, 0.62, 0.06, M.pvcBlack, 0, 0.38, 0.77);
      box(main, 0.18, 0.24, 0.08, pbr('#dc2626', 0.2, 0.4), 0.36, 0.38, 0.80); // Red PSU I/O Rocker

      // Interactive Status Diagnostic Panel Button
      buildInteractiveSwitchButton(main, {
        id: 'btn_pc_test', label: 'Panel Diagnostik & Indikator PC', sub: 'Klik untuk uji daya / Num Lock / audio',
        x: -0.92, y: 1.24, z: 0.78, w: 0.82, h: 0.28, color: '#0284c7', tag: 'UJI STATUS'
      }, addClickable);

      const lbl = makeLabelSprite('PANEL BELAKANG PC (ATX I/O & PSU)', '#0f172a', '#38bdf8');
      lbl.position.set(0, 2.86, 0);
      main.add(lbl);

      // Authentic Rear I/O Ports!
      addSocket(createSocketModel({ id: 'lan',   label: 'Port LAN Gigabit (RJ45)', accepts: 'rj45', x: 0.20, y: 2.04, z: 0.79, shortTag: 'LAN RJ45', rimColor: '#f59e0b', initialLed: '#ef4444' }), main);
      addSocket(createSocketModel({ id: 'hdmi',  label: 'Port HDMI Display',       accepts: 'hdmi', x: 1.02, y: 2.04, z: 0.79, shortTag: 'HDMI OUT', rimColor: '#38bdf8' }), main);
      addSocket(createSocketModel({ id: 'usb1',  label: 'Port USB 3.0 (Port 1)',   accepts: ['usb', 'flashdisk'], x: 0.20, y: 1.46, z: 0.79, shortTag: 'USB 1', rimColor: '#94a3b8', tagY: -0.24 }), main);
      addSocket(createSocketModel({ id: 'usb2',  label: 'Port USB 3.0 (Port 2 Sehat)', accepts: ['usb', 'flashdisk'], x: 1.02, y: 1.46, z: 0.79, shortTag: 'USB 2 OK', rimColor: '#22c55e', tagY: -0.24 }), main);
      addSocket(createSocketModel({ id: 'audio', label: 'Jack Audio Line-Out 3.5mm', accepts: 'audio', x: 0.20, y: 0.96, z: 0.79, shortTag: 'LINE OUT', rimColor: '#22c55e', tagY: -0.24 }), main);
      addSocket(createSocketModel({ id: 'power', label: 'Inlet Daya AC PSU (IEC C14)', accepts: 'power', x: 0.98, y: 0.38, z: 0.79, shortTag: 'AC 230V', rimColor: '#ef4444', tagX: -0.62, tagY: -0.18 }), main);
    }

    else if (type === 'pc_open') {
      // Open Side-Panel PC Workstation showing Realistic Copper-Trace Motherboard!
      box(main, 3.65, 2.58, 1.35, darkChassisMat, 0, 1.29, 0);
      const moboMat = new THREE.MeshStandardMaterial({
        map: SD.Textures.motherboardPCB(),
        roughness: 0.48,
        metalness: 0.22
      });
      box(main, 3.25, 2.24, 0.08, moboMat, 0, 1.30, 0.65);

      // Realistic Aluminum Fin Tower CPU Cooler + Copper Heatpipes + Spinning PWM Fan!
      box(main, 0.92, 0.92, 0.28, metalPlateMat, -0.78, 1.66, 0.80);
      [-0.25, 0, 0.25].forEach(hx => cyl(main, 0.032, 1.02, pbr('#d97706', 0.88, 0.22), -0.78 + hx, 1.66, 0.78));
      const cpuFan = new THREE.Group();
      cpuFan.position.set(-0.78, 1.66, 0.96);
      cyl(cpuFan, 0.13, 0.05, M.pvcBlack, 0, 0, 0).rotation.x = Math.PI / 2;
      for (let b = 0; b < 9; b++) {
        const bl = box(cpuFan, 0.08, 0.36, 0.02, M.pvcDark, 0, 0, 0);
        bl.rotation.z = (b / 9) * Math.PI * 2;
        bl.position.set(Math.cos(bl.rotation.z) * 0.19, Math.sin(bl.rotation.z) * 0.19, 0);
      }
      main.add(cpuFan);
      animatedFan = cpuFan;

      // VRM Heatsink, CR2032 Silver CMOS Coin Battery & GPU PCIe x16 Slot
      box(main, 0.24, 0.82, 0.18, M.darkMetal, -1.42, 1.66, 0.75);
      cyl(main, 0.13, 0.04, M.nickel, -0.22, 0.96, 0.70).rotation.x = Math.PI / 2; // CR2032 Battery!
      box(main, 1.25, 0.11, 0.12, M.nickel, -0.72, 0.72, 0.73); // Reinforced PCIe x16 slot

      // Bottom PSU Shroud
      box(main, 1.65, 0.44, 0.36, M.pvcBlack, -0.75, 0.38, 0.82);

      // Front Header Power / POST Test Button
      buildInteractiveSwitchButton(main, {
        id: 'btn_pc_power', label: 'Tombol Power & POST Motherboard', sub: 'Klik untuk menyalakan & uji booting PC',
        x: -1.25, y: 2.24, z: 0.72, w: 0.68, h: 0.28, color: '#16a34a', tag: 'POWER ON'
      }, addClickable);

      const lbl = makeLabelSprite('INTERIOR MOTHERBOARD (SLOT DIMM & SATA)', '#0f172a', '#22c55e');
      lbl.position.set(0, 2.86, 0);
      main.add(lbl);

      // Real DDR4 DIMM Slot (with moving white clips!) & 2.5" SATA Drive Caddy Bay!
      addSocket(createSocketModel({ id: 'ram',  label: 'Slot RAM DDR4 DIMM_A1', accepts: 'ram', x: 0.42, y: 1.62, z: 0.70, shortTag: 'DDR4 DIMM', rimColor: '#f59e0b', tagY: -0.88 }), main);
      addSocket(createSocketModel({ id: 'sata', label: 'Drive Bay SSD SATA III', accepts: 'ssd', x: 0.98, y: 0.46, z: 0.66, shortTag: 'SATA 6Gbps', rimColor: '#38bdf8', tagW: 0.76, tagY: -0.26 }), main);
    }

    else if (type === 'monitor_rear') {
      // Modern IPS Office Monitor Rear I/O & Stand
      box(main, 3.3, 2.02, 0.20, darkChassisMat, 0, 1.58, 0);
      box(main, 1.65, 0.72, 0.10, metalPlateMat, 0.12, 1.38, 0.11); // Recessed I/O plate
      cyl(main, 0.13, 0.85, metalPlateMat, -0.78, 0.55, 0.06); // Offset ergonomic stand arm
      box(main, 1.4, 0.08, 0.85, M.darkMetal, 0, 0.04, 0.05);

      buildInteractiveSwitchButton(main, {
        id: 'btn_mon_led', label: 'Lampu Indikator & OSD Status', sub: 'Klik untuk cek sinyal daya monitor',
        x: -1.08, y: 0.84, z: 0.12, w: 0.66, h: 0.26, color: '#f59e0b', tag: 'CEK LED'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_mon_input', label: 'Tombol Input Source / Menu OSD', sub: 'Klik untuk memilih input HDMI / sinkronisasi',
        x: 1.12, y: 0.84, z: 0.12, w: 0.72, h: 0.26, color: '#14b8a6', tag: 'INPUT SRC'
      }, addClickable);

      const lbl = makeLabelSprite('MONITOR LCD & PANEL INPUT VIDEO', '#0f172a', '#38bdf8');
      lbl.position.set(0, 2.86, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'hdmi',  label: 'Port HDMI 1 (Monitor)', accepts: 'hdmi',  x: -0.22, y: 1.38, z: 0.16, shortTag: 'HDMI-1', rimColor: '#38bdf8', initialLed: '#f59e0b' }), main);
      addSocket(createSocketModel({ id: 'power', label: 'Inlet Daya AC Monitor', accepts: 'power', x: 0.56,  y: 1.38, z: 0.16, shortTag: 'AC IN',  rimColor: '#94a3b8', initialLed: '#22c55e' }), main);
    }

    else if (type === 'printer_unit') {
      // Enterprise Office Laser Printer
      box(main, 2.85, 1.18, 1.82, pbr('#e2e8f0', 0.15, 0.48), 0, 0.59, 0);
      box(main, 2.87, 0.28, 1.54, darkChassisMat, 0, 1.28, -0.08);
      box(main, 1.8, 0.26, 0.06, pbr('#cbd5e1', 0.1, 0.5), 0, 0.22, 0.91); // Lower paper cassette
      const paperIn = box(main, 1.45, 0.86, 0.04, pbr('#ffffff', 0.05, 0.8), 0, 1.66, -0.78);
      paperIn.rotation.x = -0.22;
      box(main, 1.50, 0.04, 0.72, pbr('#ffffff', 0.05, 0.8), 0, 0.42, 1.08);

      buildInteractiveSwitchButton(main, {
        id: 'btn_printer_power', label: 'Tombol Daya (Power) Printer', sub: 'Klik untuk menyalakan unit printer',
        x: -0.92, y: 0.92, z: 0.92, w: 0.68, h: 0.26, color: '#ef4444', tag: 'POWER'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_printer_test', label: 'Tombol Test Print', sub: 'Klik untuk mencetak halaman uji',
        x: 0.92, y: 0.92, z: 0.92, w: 0.72, h: 0.26, color: '#14b8a6', tag: 'TEST PRINT'
      }, addClickable);

      const lbl = makeLabelSprite('LASERJET PRINTER KANTOR', '#0f172a', '#94a3b8');
      lbl.position.set(0, 2.45, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'usb_p', label: 'Port USB Data Printer', accepts: 'usb', x: 0, y: 0.82, z: 0.92, shortTag: 'USB DATA', rimColor: '#38bdf8', initialLed: '#ef4444' }), main);
    }

    else if (type === 'switch_rack') {
      // 1U Rackmount Managed Gigabit VLAN Switch with Brushed Metal Ears
      box(main, 3.85, 0.94, 1.52, pbr('#173352', 0.62, 0.36), 0, 0.52, 0);
      box(main, 3.65, 0.78, 0.05, metalPlateMat, 0, 0.52, 0.76);
      // Rackmount ears on left & right
      [-2.02, 2.02].forEach(ex => box(main, 0.20, 0.92, 0.08, M.nickel, ex, 0.52, 0.74));

      const lbl = makeLabelSprite('MANAGED GIGABIT VLAN SWITCH (802.1Q / STP)', '#0f172a', '#38bdf8');
      lbl.position.set(0, 1.48, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'sw_guest', label: 'Port 1 (VLAN 99 Tamu)',     accepts: 'rj45', x: -1.28, y: 0.56, z: 0.79, shortTag: 'P1 TAMU', rimColor: '#f59e0b', initialLed: '#f59e0b' }), main);
      addSocket(createSocketModel({ id: 'sw_loop',  label: 'Port 3 (Loop Storm!)',      accepts: 'rj45', x: -0.45, y: 0.56, z: 0.79, shortTag: 'P3 LOOP', rimColor: '#ef4444', initialLed: '#ef4444' }), main);
      addSocket(createSocketModel({ id: 'sw_fin',   label: 'Port 5 (VLAN 20 Keuangan)', accepts: 'rj45', x: 0.38,  y: 0.56, z: 0.79, shortTag: 'P5 KEU',  rimColor: '#22c55e', initialLed: '#334155' }), main);

      buildInteractiveSwitchButton(main, {
        id: 'btn_sw_stp', label: 'Sakelar Proteksi STP & Subnet', sub: 'Klik untuk aktifkan Spanning Tree / Subnet',
        x: 1.32, y: 0.56, z: 0.79, w: 0.76, h: 0.34, color: '#14b8a6', tag: 'STP / VLAN'
      }, addClickable);
    }

    else if (type === 'router_unit') {
      // Enterprise Dual-Antenna Gigabit Router & DHCP Appliance
      box(main, 3.4, 0.86, 1.50, darkChassisMat, 0, 0.46, 0);
      box(main, 3.2, 0.70, 0.05, metalPlateMat, 0, 0.46, 0.75);
      [-1.35, 1.35].forEach(ax => {
        cyl(main, 0.07, 0.16, M.gold, ax, 0.92, -0.52); // Gold RP-SMA antenna connector!
        const ant = cyl(main, 0.05, 1.45, M.pvcBlack, ax, 1.58, -0.52);
        ant.rotation.z = -ax * 0.12;
      });

      const lbl = makeLabelSprite('ENTERPRISE GATEWAY ROUTER & DHCP', '#0f172a', '#14b8a6');
      lbl.position.set(0, 1.65, 0);
      main.add(lbl);

      addSocket(createSocketModel({ id: 'wan',  label: 'Port WAN Uplink (Biru)', accepts: 'rj45', x: -1.12, y: 0.50, z: 0.78, shortTag: 'WAN ISP', rimColor: '#38bdf8' }), main);
      addSocket(createSocketModel({ id: 'lan1', label: 'Port LAN 1 Gateway',     accepts: 'rj45', x: -0.35, y: 0.50, z: 0.78, shortTag: 'LAN 1',   rimColor: '#f59e0b' }), main);

      buildInteractiveSwitchButton(main, {
        id: 'btn_router_gw', label: 'Konfigurasi Gateway & Tabel IP', sub: 'Klik untuk cek / terapkan Default Gateway',
        x: 0.48, y: 0.50, z: 0.78, w: 0.68, h: 0.30, color: '#0284c7', tag: 'GATEWAY'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_router_dhcp', label: 'Kontrol Pool DHCP Server', sub: 'Klik untuk aktifkan / perluas pool DHCP',
        x: 1.25, y: 0.50, z: 0.78, w: 0.68, h: 0.30, color: '#16a34a', tag: 'DHCP POOL'
      }, addClickable);
    }

    else {
      // 4U Enterprise Rack Server with Hot-Swap Drive Bays & OLED Admin Panel
      box(main, 2.75, 2.62, 1.55, darkChassisMat, 0, 1.31, 0);
      box(main, 2.55, 2.42, 0.05, metalPlateMat, 0, 1.31, 0.77);

      // 4 Hot-Swap SAS/NVMe Drive Caddies on Left Column
      for (let b = 0; b < 4; b++) {
        box(main, 1.05, 0.34, 0.08, M.pvcBlack, -0.66, 0.54 + b * 0.48, 0.80);
        box(main, 0.16, 0.24, 0.10, pbr('#dc2626', 0.4, 0.3), -0.22, 0.54 + b * 0.48, 0.82); // Caddy release latch
        box(main, 0.07, 0.07, 0.05, new THREE.MeshBasicMaterial({ color: b === 0 ? '#f59e0b' : '#22c55e' }), -1.06, 0.54 + b * 0.48, 0.84);
      }

      const lbl = makeLabelSprite('ENTERPRISE RACK SERVER NODE', '#0f172a', '#f59e0b');
      lbl.position.set(0, 2.88, 0);
      main.add(lbl);

      buildInteractiveSwitchButton(main, {
        id: 'btn_srv_console', label: 'KVM Admin Console & Log Viewer', sub: 'Klik untuk cek log / konsol admin',
        x: 0.62, y: 2.12, z: 0.79, w: 0.96, h: 0.30, color: '#14b8a6', tag: 'ADMIN LOG'
      }, addClickable);

      buildInteractiveSwitchButton(main, {
        id: 'btn_srv_map', label: 'Modul Storage RAID & Direktori', sub: 'Klik untuk petakan drive / izin / akun',
        x: 0.62, y: 1.62, z: 0.79, w: 0.96, h: 0.30, color: '#0284c7', tag: 'STORAGE'
      }, addClickable);

      addSocket(createSocketModel({ id: 'srv_lan', label: 'Port LAN Management / eth0', accepts: 'rj45', x: 0.25, y: 0.94, z: 0.79, shortTag: 'ETH0 LAN', rimColor: '#f59e0b', initialLed: '#22c55e' }), main);
      addSocket(createSocketModel({ id: 'srv_usb', label: 'Port USB Hardware Token 2FA', accepts: ['flashdisk', 'usb'], x: 0.96, y: 0.94, z: 0.79, shortTag: 'USB SEC', rimColor: '#22c55e', tagY: -0.24 }), main);
    }

    // Floating Crystalline Malware / Ransomware Threat Entity
    if (withVirus) {
      const vg = new THREE.Group();
      vg.position.set(0, 2.38, 0.35);
      const coreMat = pbr('#9333ea', 0.35, 0.25, { emissive: '#581c87' });
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), coreMat);
      vg.add(core);

      const spikeMat = pbr('#f43f5e', 0.4, 0.2, { emissive: '#881337' });
      const coneGeo = new THREE.ConeGeometry(0.075, 0.28, 8);
      const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[0.7,0.7,0],[-0.7,0.7,0],[0,0.7,0.7],[0,-0.7,-0.7]];
      const up = new THREE.Vector3(0, 1, 0);
      dirs.forEach(d => {
        const vec = new THREE.Vector3(...d).normalize();
        const sp = new THREE.Mesh(coneGeo, spikeMat);
        sp.position.copy(vec).multiplyScalar(0.42);
        sp.quaternion.setFromUnitVectors(up, vec);
        vg.add(sp);
      });

      const hit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false }));
      hit.scale.set(1.15, 1.15, 1.15);
      addClickable('virus_obj', 'Ancaman Malware / Ransomware Aktif', 'Klik untuk scan laser & bersihkan!', hit);
      vg.add(hit);
      main.add(vg);
      virusMesh = vg;
    }

    return { animatedFan, virusMesh };
  }

  return {
    makeLabelSprite,
    buildWorkbenchStation
  };
})();
