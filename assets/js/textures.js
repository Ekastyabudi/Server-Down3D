/* =========================================================================
   PROCEDURAL PBR TEXTURE & MATERIAL GENERATOR
   Realistic textures (PCB traces, Brushed Metal, ESD Mat, Wood, Screens, SSD/RAM)
   Zero external image downloads -> instant load, works offline & file://!
   ========================================================================= */
window.SD = window.SD || {};

if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = Math.min(typeof r === 'number' ? r : 8, w / 2, h / 2);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

window.SD.Textures = (() => {
  const cache = new Map();

  function makeCanvas(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    drawFn(c.getContext('2d'), w, h);
    return c;
  }

  function texFrom(key, w, h, opts, drawFn) {
    if (cache.has(key)) return cache.get(key);
    const cv = makeCanvas(w, h, drawFn);
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 4;
    if (opts && opts.repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(opts.repeat[0], opts.repeat[1]);
    }
    cache.set(key, t);
    return t;
  }

  // 1. Office Ceramic Floor Tile + Subtle Grout Bump (calm slate tone, not glaring white)
  function officeFloor() {
    const map = texFrom('floor_map', 512, 512, { repeat: [4, 4] }, (g, w, h) => {
      g.fillStyle = '#243040';
      g.fillRect(0, 0, w, h);
      const s = 128;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const base = (x + y) % 2 === 0 ? '#3a495c' : '#435368';
          const grd = g.createLinearGradient(x * s, y * s, (x + 1) * s, (y + 1) * s);
          grd.addColorStop(0, base);
          grd.addColorStop(1, (x + y) % 2 === 0 ? '#324052' : '#3b4a5e');
          g.fillStyle = grd;
          g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
          g.fillStyle = 'rgba(255,255,255,0.03)';
          for (let k = 0; k < 14; k++) {
            g.fillRect(x * s + 10 + ((k * 37) % 104), y * s + 8 + ((k * 53) % 106), 8, 2);
          }
        }
      }
    });
    const bump = texFrom('floor_bump', 256, 256, { repeat: [4, 4] }, (g, w, h) => {
      g.fillStyle = '#222222';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#e5e5e5';
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
        }
      }
    });
    return { map, bump };
  }

  // 2. Realistic Rich Dark Walnut Workbench Wood + Grain Bump
  function workbenchWood() {
    const map = texFrom('wood_map', 512, 512, { repeat: [2, 1] }, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#5a3922');
      grd.addColorStop(0.5, '#684228');
      grd.addColorStop(1, '#4f311d');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);

      // Plank seams
      for (let y = 0; y < h; y += 85) {
        g.fillStyle = 'rgba(15,8,3,0.44)';
        g.fillRect(0, y, w, 3);
        g.fillStyle = 'rgba(235,190,145,0.05)';
        g.fillRect(0, y + 3, w, 2);
      }
      // Fine wood fibers
      for (let i = 0; i < 360; i++) {
        const y = (i * 17) % h;
        const x = (i * 73) % w;
        g.fillStyle = i % 3 === 0 ? 'rgba(20,10,4,0.16)' : 'rgba(220,175,130,0.045)';
        g.fillRect(x, y, 60 + (i % 150), 1 + (i % 2));
      }
    });
    const bump = texFrom('wood_bump', 256, 256, { repeat: [2, 1] }, (g, w, h) => {
      g.fillStyle = '#999999';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 42) {
        g.fillStyle = '#333333';
        g.fillRect(0, y, w, 2);
      }
      for (let i = 0; i < 200; i++) {
        g.fillStyle = i % 2 ? '#b5b5b5' : '#777777';
        g.fillRect((i * 41) % w, (i * 29) % h, 50, 1);
      }
    });
    return { map, bump };
  }

  // 3. Anti-Static ESD Technician Repair Mat (Ruler, grid, component bays, ESD badge)
  function esdMat() {
    return texFrom('esd_mat', 1024, 512, null, (g, w, h) => {
      // Deep ESD teal-blue rubber base
      const grd = g.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.65);
      grd.addColorStop(0, '#16465b');
      grd.addColorStop(1, '#0f3344');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);

      // Outer border
      g.strokeStyle = '#2dd4bf';
      g.lineWidth = 6;
      g.strokeRect(14, 14, w - 28, h - 28);

      // Subtle technical grid
      g.strokeStyle = 'rgba(148, 226, 213, 0.12)';
      g.lineWidth = 1;
      for (let x = 40; x < w - 40; x += 32) {
        g.beginPath(); g.moveTo(x, 36); g.lineTo(x, h - 52); g.stroke();
      }
      for (let y = 36; y < h - 52; y += 32) {
        g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke();
      }

      // Component tray outlines
      g.strokeStyle = 'rgba(45, 212, 191, 0.38)';
      g.lineWidth = 2;
      [70, 375, 680].forEach((tx, idx) => {
        g.strokeRect(tx, 64, 270, 350);
        g.fillStyle = 'rgba(15, 23, 42, 0.35)';
        g.fillRect(tx, 64, 270, 34);
        g.fillStyle = '#99f6e4';
        g.font = 'bold 16px monospace';
        g.fillText(['SLOT KOMPONEN A', 'SLOT KOMPONEN B', 'SLOT KOMPONEN C'][idx], tx + 14, 87);
      });

      // Bottom metric ruler ticks (0 - 60 cm)
      g.fillStyle = '#cbd5e1';
      g.font = '12px monospace';
      for (let cm = 0; cm <= 30; cm++) {
        const rx = 44 + cm * ((w - 88) / 30);
        const tall = cm % 5 === 0 ? 16 : 9;
        g.fillRect(rx, h - 18 - tall, 2, tall);
        if (cm % 5 === 0) g.fillText(cm + 'cm', rx - 10, h - 38);
      }

      // Yellow ESD Grounding Snap & Warning Label in top-right
      g.fillStyle = '#eab308';
      g.fillRect(w - 220, 24, 190, 28);
      g.fillStyle = '#0f172a';
      g.font = 'bold 14px sans-serif';
      g.fillText('ESD SAFE WORKMAT', w - 208, 43);
    });
  }

  // 4. Brushed Aluminum / Galvanized Steel I/O Shield Texture
  function brushedMetal(baseHex = '#64748b', dark = false) {
    const key = 'metal_' + baseHex + '_' + dark;
    return texFrom(key, 256, 256, null, (g, w, h) => {
      g.fillStyle = baseHex;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        const alpha = (Math.sin(y * 1.7) * 0.5 + 0.5) * (dark ? 0.08 : 0.12);
        g.fillStyle = y % 2 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
        g.fillRect(0, y, w, 1);
      }
      // Corner rivets / screws
      g.fillStyle = dark ? '#090d16' : '#334155';
      [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]].forEach(([cx, cy]) => {
        g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx - 4, cy); g.lineTo(cx + 4, cy); g.stroke();
      });
    });
  }

  // 5. Realistic Motherboard PCB (Copper traces, VRM, chipset silkscreen, solder pads)
  function motherboardPCB() {
    return texFrom('mobo_pcb', 512, 512, null, (g, w, h) => {
      // Matte dark emerald-slate PCB substrate
      const grd = g.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#092e24');
      grd.addColorStop(1, '#062019');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);

      // Copper trace buses
      g.strokeStyle = '#156d54';
      g.lineWidth = 2;
      for (let i = 0; i < 36; i++) {
        const y = 30 + i * 13;
        g.beginPath();
        g.moveTo(24, y);
        g.lineTo(150 + (i % 6) * 20, y);
        g.lineTo(185 + (i % 6) * 20, y + 25);
        g.lineTo(w - 30, y + 25);
        g.stroke();
      }

      // Vertical RAM -> CPU high-speed trace lanes
      g.strokeStyle = '#1e8768';
      g.lineWidth = 1.5;
      for (let x = 230; x < 340; x += 5) {
        g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 380); g.stroke();
      }

      // White PCB Silkscreen markings
      g.strokeStyle = 'rgba(241,245,249,0.55)';
      g.lineWidth = 2;
      g.strokeRect(48, 56, 175, 175); // CPU Socket frame
      g.strokeRect(36, 340, 195, 130); // PSU / PCIe zone

      g.fillStyle = 'rgba(241,245,249,0.75)';
      g.font = 'bold 14px monospace';
      g.fillText('LGA-1700 CPU', 82, 50);
      g.fillText('DDR4 DIMM_A1', 310, 52);
      g.fillText('SATA6G_BAY', 345, 345);
      g.fillText('REV 2.4 ROHS', 44, 492);

      // Gold mounting standoffs with ring pads
      [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22], [260, 22], [260, h - 22]].forEach(([mx, my]) => {
        g.fillStyle = '#eab308';
        g.beginPath(); g.arc(mx, my, 9, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#05140f';
        g.beginPath(); g.arc(mx, my, 4.5, 0, Math.PI * 2); g.fill();
      });

      // Tiny SMD capacitors & chips
      for (let k = 0; k < 45; k++) {
        const sx = 50 + ((k * 89) % 410);
        const sy = 250 + ((k * 47) % 210);
        g.fillStyle = '#1e293b';
        g.fillRect(sx, sy, 10, 6);
        g.fillStyle = '#cbd5e1';
        g.fillRect(sx - 2, sy, 2, 6);
        g.fillRect(sx + 10, sy, 2, 6);
      }
    });
  }

  // 6. DDR4 RAM Stick Texture (IC chips + gold contact pins + spec sticker)
  function ramStickTex() {
    return texFrom('ram_pcb', 256, 512, null, (g, w, h) => {
      g.fillStyle = '#0b4f35';
      g.fillRect(0, 0, w, h);
      // Gold fingers along left edge (bottom of horizontal or front of vertical RAM)
      g.fillStyle = '#073523';
      g.fillRect(0, 0, 38, h);
      for (let y = 12; y < h - 12; y += 8) {
        if (Math.abs(y - 285) < 12) continue; // DDR4 notch!
        g.fillStyle = '#facc15';
        g.fillRect(2, y, 30, 5);
      }
      // 8 Black DRAM BGA Chips
      for (let i = 0; i < 8; i++) {
        const cy = 22 + i * 59;
        g.fillStyle = '#111827';
        g.fillRect(68, cy, 118, 44);
        g.strokeStyle = '#334155';
        g.strokeRect(68, cy, 118, 44);
        g.fillStyle = '#64748b';
        g.font = '10px monospace';
        g.fillText('SEC 3200', 84, cy + 26);
      }
      // White warranty spec sticker
      g.fillStyle = '#f8fafc';
      g.fillRect(198, 120, 42, 220);
      g.save();
      g.translate(216, 325);
      g.rotate(-Math.PI / 2);
      g.fillStyle = '#0f172a';
      g.font = 'bold 13px monospace';
      g.fillText('DDR4-3200 8GB CL16', 0, 0);
      g.restore();
    });
  }

  // 7. 2.5" SATA SSD Top Label Texture
  function ssdLabelTex() {
    return texFrom('ssd_label', 512, 320, null, (g, w, h) => {
      g.fillStyle = '#1e293b';
      g.fillRect(0, 0, w, h);
      // Brushed dark aluminum lines
      g.fillStyle = 'rgba(255,255,255,0.04)';
      for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);

      // Sticker body
      g.fillStyle = '#0f172a';
      g.fillRect(28, 26, w - 56, h - 52);
      g.fillStyle = '#0ea5e9';
      g.fillRect(28, 26, w - 56, 54);

      g.fillStyle = '#ffffff';
      g.font = 'bold 28px sans-serif';
      g.fillText('PRO-SSD SATA III', 48, 63);

      g.fillStyle = '#38bdf8';
      g.font = 'bold 34px monospace';
      g.fillText('512 GB', 48, 134);

      g.fillStyle = '#94a3b8';
      g.font = '18px monospace';
      g.fillText('6.0 Gbps | 2.5" 7mm | 5V 1.2A', 48, 175);

      // Barcode stripes
      g.fillStyle = '#e2e8f0';
      g.fillRect(48, 205, 240, 48);
      g.fillStyle = '#0f172a';
      for (let x = 56; x < 278; x += 6) {
        g.fillRect(x, 211, (x * 7) % 4 === 0 ? 4 : 2, 36);
      }

      // Corner mounting screws
      [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]].forEach(([sx, sy]) => {
        g.fillStyle = '#94a3b8';
        g.beginPath(); g.arc(sx, sy, 7, 0, Math.PI * 2); g.fill();
      });
    });
  }

  // 8. Monitor Screen Textures: Distinct Per-Role Healthy Desktops & Per-Fault Error Screens!
  function pcScreenTex(isBad, variant = 'dev') {
    const modeKey = isBad ? ('bad_' + (typeof variant === 'string' ? variant : 'net')) : ('ok_' + variant);
    return texFrom('scr_' + modeKey, 256, 160, null, (g, w, h) => {
      if (isBad) {
        const ft = typeof variant === 'string' ? variant : 'net';
        if (ft === 'hw') {
          // Authentic Blue Screen of Death (BSOD / Hardware / RAM / Disk Crash)
          g.fillStyle = '#0c4a9e';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#f8fafc';
          g.font = 'bold 28px sans-serif';
          g.fillText(':(', 20, 44);
          g.font = 'bold 12px monospace';
          g.fillText('HARDWARE / MEMORY FAULT', 20, 72);
          g.fillStyle = '#bfdbfe';
          g.font = '11px monospace';
          g.fillText('STOP CODE: MEMORY_MGMT', 20, 96);
          g.fillText('Cek RAM / SSD / PSU PC', 20, 114);
          g.fillStyle = '#38bdf8';
          g.fillRect(20, 130, 112, 10);
        } else if (ft === 'virus') {
          // Flashing Malware / Adware Pop-up Chaos Screen
          g.fillStyle = '#2e0824';
          g.fillRect(0, 0, w, h);
          [[14, 16, 148, 72, '#dc2626'], [82, 46, 158, 76, '#9333ea'], [38, 78, 168, 66, '#e11d48']].forEach(([x, y, pw, ph, col]) => {
            g.fillStyle = '#1f1024';
            g.fillRect(x, y, pw, ph);
            g.fillStyle = col;
            g.fillRect(x, y, pw, 18);
            g.strokeStyle = '#fda4af';
            g.lineWidth = 2;
            g.strokeRect(x, y, pw, ph);
          });
          g.fillStyle = '#ffffff';
          g.font = 'bold 13px monospace';
          g.fillText('! MALWARE / ADWARE !', 48, 92);
          g.fillStyle = '#fecdd3';
          g.font = '11px monospace';
          g.fillText('ISOLASI LAN & SCAN!', 52, 120);
        } else if (ft === 'sec') {
          // Cyber Security Breach / Firewall Lockout Screen
          g.fillStyle = '#14070c';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#ef4444';
          g.lineWidth = 4;
          g.strokeRect(8, 8, w - 16, h - 16);
          g.fillStyle = '#991b1b';
          g.fillRect(18, 20, w - 36, 28);
          g.fillStyle = '#ffffff';
          g.font = 'bold 14px monospace';
          g.fillText('ACCESS DENIED / SOC', 42, 39);
          g.fillStyle = '#fca5a5';
          g.font = '11px monospace';
          g.fillText('PORT / AUTH BLOCKED', 24, 76);
          g.fillText('ALERT: INTRUSION LOG', 24, 98);
          g.fillStyle = '#f59e0b';
          g.fillRect(24, 120, 140, 10);
        } else if (ft === 'display') {
          // Display Signal Lost / No HDMI Standby Screen
          g.fillStyle = '#090d14';
          g.fillRect(0, 0, w, h);
          // Subtle color bar glitch at top
          ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8', '#a855f7'].forEach((c, idx) => {
            g.fillStyle = c;
            g.fillRect(16 + idx * 44, 14, 42, 12);
          });
          g.strokeStyle = '#f59e0b';
          g.lineWidth = 3;
          g.strokeRect(36, 48, w - 72, 74);
          g.fillStyle = '#fbbf24';
          g.font = 'bold 15px monospace';
          g.fillText('NO HDMI SIGNAL', 62, 82);
          g.fillStyle = '#94a3b8';
          g.font = '11px monospace';
          g.fillText('CHECK VIDEO CABLE', 64, 104);
        } else if (ft === 'print') {
          // Printer / Spooler Queue Stuck Error
          g.fillStyle = '#1f1712';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#d97706';
          g.fillRect(16, 16, w - 32, 26);
          g.fillStyle = '#0f172a';
          g.font = 'bold 14px monospace';
          g.fillText('PRINT SPOOLER ERR', 40, 34);
          g.fillStyle = '#fde68a';
          g.font = '12px monospace';
          g.fillText('QUEUE STUCK: 14 DOCS', 26, 74);
          g.fillText('USB / DRIVER OFFLINE', 26, 98);
          g.fillStyle = '#f59e0b';
          g.fillRect(26, 120, 124, 10);
        } else {
          // Network / LAN / DHCP Disconnected Screen
          const grd = g.createLinearGradient(0, 0, 0, h);
          grd.addColorStop(0, '#7f1d1d');
          grd.addColorStop(1, '#3b0a0a');
          g.fillStyle = grd;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#ef4444';
          g.fillRect(16, 16, w - 32, 26);
          g.fillStyle = '#ffffff';
          g.font = 'bold 15px monospace';
          g.fillText('! NETWORK DOWN !', 46, 35);
          g.fillStyle = '#fecaca';
          g.font = '13px monospace';
          g.fillText('NO LINK / IP ERROR', 28, 74);
          g.fillText('PERIKSA RJ45 / DHCP', 28, 98);
          g.fillStyle = '#f87171';
          g.fillRect(28, 120, 136, 10);
        }
        return;
      }

      // HEALTHY ROLE-TAILORED SCREENS (each department has a distinct live UI!)
      const role = typeof variant === 'string' ? variant : ['dev', 'exec', 'finance'][variant % 3];
      if (role === 'dev') {
        // VS Code / Dark IDE Editor
        g.fillStyle = '#0f172a'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#1e293b'; g.fillRect(0, 0, 44, h - 16); g.fillRect(0, 0, w, 18);
        g.fillStyle = '#38bdf8'; g.fillRect(50, 4, 52, 10);
        const colors = ['#38bdf8', '#2dd4bf', '#f59e0b', '#a78bfa', '#94a3b8'];
        for (let r = 0; r < 9; r++) {
          g.fillStyle = colors[r % colors.length];
          g.fillRect(56 + (r % 3) * 14, 28 + r * 12, 48 + ((r * 37) % 108), 6);
        }
      } else if (role === 'video') {
        // Non-Linear Video & Audio Timeline Editor (Multimedia Studio!)
        g.fillStyle = '#13111c'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#1e1b2e'; g.fillRect(10, 12, 138, 68);
        const vgrd = g.createLinearGradient(16, 18, 140, 74);
        vgrd.addColorStop(0, '#f59e0b'); vgrd.addColorStop(1, '#db2777');
        g.fillStyle = vgrd; g.fillRect(16, 18, 126, 56);
        // Audio VU meter bars on right
        g.fillStyle = '#1e1b2e'; g.fillRect(156, 12, 90, 68);
        for (let b = 0; b < 6; b++) {
          g.fillStyle = b > 4 ? '#ef4444' : '#22c55e';
          g.fillRect(164 + b * 12, 24 + (b % 3) * 10, 8, 48 - (b % 3) * 10);
        }
        // Multi-track timeline clips below
        const tracks = [['#38bdf8', 16, 70], ['#a855f7', 92, 110], ['#22c55e', 24, 140], ['#f59e0b', 54, 160]];
        tracks.forEach(([c, tx, tw], idx) => {
          g.fillStyle = c; g.fillRect(tx, 90 + idx * 14, tw, 10);
        });
        g.fillStyle = '#ef4444'; g.fillRect(122, 86, 2, 62); // Playhead
      } else if (role === 'design') {
        // UI/UX Vector Design Canvas (Figma-like!)
        g.fillStyle = '#18181b'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#27272a'; g.fillRect(0, 0, 38, h - 14); g.fillRect(w - 42, 0, 42, h - 14);
        g.fillStyle = '#fafafa'; g.fillRect(62, 20, 128, 104);
        g.fillStyle = '#ec4899'; g.beginPath(); g.arc(98, 58, 22, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0ea5e9'; g.fillRect(114, 54, 62, 48);
        g.fillStyle = '#f59e0b'; g.fillRect(74, 92, 48, 18);
      } else if (role === 'finance') {
        // Crisp Green Ledger / Accounting Spreadsheet
        g.fillStyle = '#e2e8f0'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#15803d'; g.fillRect(0, 0, w, 24);
        g.fillStyle = '#f8fafc'; g.font = 'bold 11px monospace'; g.fillText('LEDGER & PAJAK ERP', 12, 16);
        g.strokeStyle = '#cbd5e1'; g.lineWidth = 1;
        for (let r = 0; r < 8; r++) {
          const y = 32 + r * 14;
          g.fillStyle = r % 2 ? '#f1f5f9' : '#ffffff';
          g.fillRect(8, y, w - 16, 13);
          g.fillStyle = '#334155'; g.fillRect(14, y + 3, 54, 6);
          g.fillStyle = '#0f766e'; g.fillRect(86, y + 3, 58, 6);
          g.fillStyle = r === 2 ? '#dc2626' : '#16a34a'; g.fillRect(166, y + 3, 62, 6);
        }
      } else if (role === 'cyber') {
        // Cyber Security SOC Threat Radar & Packet Logs
        g.fillStyle = '#050b14'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#0284c7'; g.lineWidth = 1.5;
        [18, 34, 50].forEach(rad => {
          g.beginPath(); g.arc(70, 74, rad, 0, Math.PI * 2); g.stroke();
        });
        g.strokeStyle = '#22d3ee'; g.beginPath(); g.moveTo(70, 74); g.lineTo(106, 44); g.stroke();
        g.fillStyle = '#ef4444'; g.beginPath(); g.arc(92, 56, 4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#22c55e'; g.beginPath(); g.arc(54, 92, 4, 0, Math.PI * 2); g.fill();
        // Right SIEM stream
        for (let r = 0; r < 8; r++) {
          g.fillStyle = r === 3 ? '#f59e0b' : '#38bdf8';
          g.fillRect(136, 18 + r * 15, 96 - (r % 3) * 18, 7);
        }
      } else if (role === 'ai') {
        // AI Neural Network Graph & Loss Telemetry
        g.fillStyle = '#0a1412'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#059669'; g.fillRect(0, 0, w, 20);
        // Neural nodes & edges on left
        g.strokeStyle = 'rgba(52,211,153,0.45)'; g.lineWidth = 1.5;
        [44, 78, 112].forEach(y1 => [52, 98].forEach(y2 => {
          g.beginPath(); g.moveTo(32, y1); g.lineTo(86, y2); g.stroke();
        }));
        [[32,44],[32,78],[32,112],[86,52],[86,98],[124,75]].forEach(([nx, ny]) => {
          g.fillStyle = '#34d399'; g.beginPath(); g.arc(nx, ny, 6, 0, Math.PI * 2); g.fill();
        });
        // Smooth loss curve on right
        g.strokeStyle = '#fbbf24'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(148, 40); g.quadraticCurveTo(175, 108, 240, 122); g.stroke();
      } else if (role === 'support') {
        // Customer Support / Kanban Ticket Queue
        g.fillStyle = '#141729'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#6d28d9'; g.fillRect(0, 0, w, 22);
        [14, 94, 174].forEach((cx, colIdx) => {
          g.fillStyle = '#1f243d'; g.fillRect(cx, 30, 70, 108);
          for (let k = 0; k < 3; k++) {
            g.fillStyle = ['#38bdf8', '#f59e0b', '#22c55e'][(colIdx + k) % 3];
            g.fillRect(cx + 6, 38 + k * 30, 58, 22);
          }
        });
      } else {
        // Executive BI / Corporate Analytics Dashboard
        g.fillStyle = '#111b2e'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#0d9488'; g.fillRect(0, 0, w, 20);
        [14, 92, 170].forEach((cx, idx) => {
          g.fillStyle = '#1e293b'; g.fillRect(cx, 28, 70, 34);
          g.fillStyle = ['#22c55e', '#38bdf8', '#f59e0b'][idx];
          g.fillRect(cx + 8, 46, 44, 8);
        });
        g.fillStyle = '#19253c'; g.fillRect(14, 70, w - 28, 66);
        for (let b = 0; b < 8; b++) {
          const bh = 16 + ((b * 19 + 11) % 42);
          g.fillStyle = b % 2 ? '#14b8a6' : '#38bdf8';
          g.fillRect(26 + b * 26, 130 - bh, 16, bh);
        }
      }
      g.fillStyle = '#0b1220';
      g.fillRect(0, h - 14, w, 14);
    });
  }

  // 12. Woven Architectural Office Carpet Tile (Executive, Cubicle & Lounge Zones)
  function officeCarpet(baseHex = '#1e2c3e', accentHex = '#2a3d54') {
    const key = 'carpet_' + baseHex + '_' + accentHex;
    return texFrom(key, 256, 256, { repeat: [3, 3] }, (g, w, h) => {
      g.fillStyle = baseHex;
      g.fillRect(0, 0, w, h);
      // Subtle woven textile crosshatch
      g.fillStyle = accentHex;
      for (let y = 0; y < h; y += 8) {
        for (let x = 0; x < w; x += 8) {
          if (((x + y) / 8) % 2 === 0) g.fillRect(x, y, 6, 3);
          else g.fillRect(x + 2, y + 3, 3, 4);
        }
      }
      // Carpet tile seam
      g.strokeStyle = 'rgba(0,0,0,0.22)';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
    });
  }

  // 13. Anti-Static Perforated Raised Data Center Floor
  function raisedServerFloor() {
    return texFrom('dc_floor', 256, 256, { repeat: [5, 4] }, (g, w, h) => {
      g.fillStyle = '#1b2432';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#334155';
      g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
      // Cooling perforation vent grid
      g.fillStyle = '#0b1019';
      for (let y = 26; y < h - 22; y += 16) {
        for (let x = 26; x < w - 22; x += 16) {
          g.fillRect(x, y, 7, 7);
        }
      }
      // Corner lockdown screw caps
      g.fillStyle = '#64748b';
      [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]].forEach(([cx, cy]) => {
        g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
      });
    });
  }

  // 14. Panoramic Dusk/Twilight City Skyline Office Window
  function windowSkyline() {
    return texFrom('win_skyline', 512, 256, null, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#162844');
      sky.addColorStop(0.55, '#2b5073');
      sky.addColorStop(0.84, '#6d7f91');
      sky.addColorStop(1, '#a9896c');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Soft horizon cloud bands
      g.fillStyle = 'rgba(255, 224, 185, 0.14)';
      g.fillRect(0, h * 0.66, w, 18);
      g.fillRect(40, h * 0.56, 220, 10);
      g.fillRect(280, h * 0.60, 190, 9);

      // Distant skyline layer
      const farTowers = [[12,96,42],[62,118,36],[110,88,48],[172,130,40],[228,105,52],[294,140,38],[346,112,48],[410,126,42],[460,94,44]];
      g.fillStyle = '#1b2c44';
      farTowers.forEach(([x, th, tw]) => g.fillRect(x, h - th, tw, th));

      // Foreground modern glass towers with lit office windows
      const nearTowers = [[0,76,54],[72,94,50],[146,112,56],[238,84,48],[318,104,58],[404,88,52],[466,70,46]];
      nearTowers.forEach(([x, th, tw], idx) => {
        g.fillStyle = '#101b2e';
        g.fillRect(x, h - th, tw, th);
        for (let wy = h - th + 8; wy < h - 10; wy += 11) {
          for (let wx = x + 6; wx < x + tw - 8; wx += 9) {
            if ((wx * 7 + wy * 3 + idx * 11) % 5 < 2) {
              g.fillStyle = (wx + wy) % 3 === 0 ? '#fcd34d' : '#bae6fd';
              g.fillRect(wx, wy, 5, 5);
            }
          }
        }
      });

      // Subtle architectural window glass sheen
      const sheen = g.createLinearGradient(0, 0, w * 0.6, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0.02)');
      sheen.addColorStop(1, 'rgba(255,255,255,0.08)');
      g.fillStyle = sheen;
      g.fillRect(0, 0, w, h);
    });
  }

  // 15. Wide-Format IT Infrastructure NOC Wall Monitor
  function nocDashboard() {
    return texFrom('noc_wall', 512, 256, null, (g, w, h) => {
      g.fillStyle = '#07111d';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0d9488';
      g.fillRect(0, 0, w, 38);
      g.fillStyle = '#031e1b';
      g.font = 'bold 20px "DM Sans", sans-serif';
      g.fillText('IT OPERATIONS CENTER  |  LANTAI 4', 18, 26);

      // Left Panel: Live Traffic Line Graph
      g.fillStyle = '#0f1c2e';
      g.fillRect(16, 52, 232, 118);
      g.strokeStyle = 'rgba(148,163,184,0.16)';
      g.lineWidth = 1;
      for (let gy = 72; gy < 165; gy += 22) {
        g.beginPath(); g.moveTo(22, gy); g.lineTo(240, gy); g.stroke();
      }
      g.strokeStyle = '#2dd4bf';
      g.lineWidth = 3;
      g.beginPath();
      const pts = [138, 124, 130, 102, 114, 88, 96, 82, 104, 78, 92];
      pts.forEach((py, idx) => {
        const px = 24 + idx * 21;
        if (idx === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.stroke();
      g.fillStyle = '#94a3b8';
      g.font = 'bold 12px monospace';
      g.fillText('LAN/WAN THROUGHPUT (10 Gbps)', 24, 68);

      // Right Panel: SOP & Node Health
      g.fillStyle = '#0f1c2e';
      g.fillRect(262, 52, 234, 118);
      g.fillStyle = '#e2e8f0';
      g.font = 'bold 13px monospace';
      g.fillText('SOP PENANGANAN TIKET:', 274, 74);
      g.fillStyle = '#99f6e4';
      g.font = '12px monospace';
      g.fillText('1. Diagnosis keluhan & fisik', 274, 98);
      g.fillText('2. Pasang konektor presisi', 274, 120);
      g.fillText('3. Verifikasi via CLI', 274, 142);

      // Bottom Status Strip
      const pills = [['CORE SWITCH', '#22c55e'], ['DHCP / DNS', '#22c55e'], ['FIREWALL', '#38bdf8'], ['SLA MONITOR', '#f59e0b']];
      pills.forEach(([lbl, col], idx) => {
        const bx = 16 + idx * 122;
        g.fillStyle = '#132238';
        g.fillRect(bx, 184, 114, 54);
        g.fillStyle = col;
        g.fillRect(bx, 184, 114, 6);
        g.fillStyle = '#e2e8f0';
        g.font = 'bold 11px monospace';
        g.fillText(lbl, bx + 10, 212);
        g.fillStyle = col;
        g.font = 'bold 12px monospace';
        g.fillText('AKTIF', bx + 10, 230);
      });
    });
  }

  // 16. Office Sprint / Topology Whiteboard with Sticky Notes
  function whiteboardTex() {
    return texFrom('whiteboard_tex', 384, 256, null, (g, w, h) => {
      g.fillStyle = '#d9e1ea';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#64748b';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);

      // Network Topology sketch on left
      g.strokeStyle = '#1e293b';
      g.lineWidth = 3;
      g.strokeRect(32, 34, 72, 38);
      g.strokeRect(32, 134, 72, 38);
      g.strokeRect(148, 84, 76, 40);
      g.beginPath();
      g.moveTo(104, 53); g.lineTo(148, 102);
      g.moveTo(104, 153); g.lineTo(148, 106);
      g.stroke();

      g.fillStyle = '#0f172a';
      g.font = 'bold 13px monospace';
      g.fillText('ROUTER', 44, 57);
      g.fillText('SWITCH', 44, 157);
      g.fillText('VLAN 20', 158, 108);

      // Colorful sticky notes on right
      const notes = [
        [256, 36, '#fde047'], [312, 36, '#7dd3fc'],
        [256, 94, '#fda4af'], [312, 94, '#86efac'],
        [256, 152, '#fdba74'], [312, 152, '#fde047']
      ];
      notes.forEach(([nx, ny, col]) => {
        g.fillStyle = col;
        g.fillRect(nx, ny, 44, 44);
        g.fillStyle = 'rgba(15,23,42,0.35)';
        g.fillRect(nx + 6, ny + 12, 30, 4);
        g.fillRect(nx + 6, ny + 22, 22, 4);
      });
    });
  }

  // 17. Minimalist Framed Corporate Wall Art
  function wallArtTex(variant = 0) {
    return texFrom('wall_art_' + variant, 256, 192, null, (g, w, h) => {
      g.fillStyle = variant === 0 ? '#122030' : '#1b1f2e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = variant === 0 ? '#0d9488' : '#d97706';
      g.beginPath();
      g.arc(92, 98, 52, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = variant === 0 ? '#f59e0b' : '#38bdf8';
      g.fillRect(126, 46, 86, 102);
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(36, 152); g.lineTo(220, 40);
      g.stroke();
    });
  }

  // 18. Modern Analog Office Wall Clock
  function wallClockTex() {
    return texFrom('wall_clock', 128, 128, null, (g, w, h) => {
      g.fillStyle = '#0f172a';
      g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e2e8f0';
      g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1e293b';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.lineWidth = i % 3 === 0 ? 4 : 2;
        g.beginPath();
        g.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
        g.lineTo(64 + Math.cos(a) * 49, 64 + Math.sin(a) * 49);
        g.stroke();
      }
      // Clock hands (10:10)
      g.strokeStyle = '#0f172a'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(64, 64); g.lineTo(44, 48); g.stroke();
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(64, 64); g.lineTo(88, 42); g.stroke();
      g.fillStyle = '#14b8a6';
      g.beginPath(); g.arc(64, 64, 5, 0, Math.PI * 2); g.fill();
    });
  }

  // 19. Warm Architectural Light-Oak Wood Plank Floor (for Adjacent Creative & Business Wing)
  function oakPlankFloor() {
    const map = texFrom('oak_floor_map', 512, 512, { repeat: [4, 5] }, (g, w, h) => {
      g.fillStyle = '#5c4632';
      g.fillRect(0, 0, w, h);
      const rows = 8;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * 128;
        for (let c = -1; c < 3; c++) {
          const px = c * 256 + offset;
          const py = r * rh;
          const shades = ['#7a5e44', '#6f543c', '#826549', '#684e37'];
          g.fillStyle = shades[(r * 3 + c + 4) % shades.length];
          g.fillRect(px + 2, py + 2, 252, rh - 4);
          // Subtle natural grain streaks
          g.fillStyle = 'rgba(30, 18, 8, 0.10)';
          for (let k = 0; k < 6; k++) {
            g.fillRect(px + 12 + ((k * 43) % 190), py + 8 + ((k * 11) % (rh - 16)), 48, 2);
          }
          g.fillStyle = 'rgba(255, 232, 200, 0.05)';
          g.fillRect(px + 2, py + 2, 252, 3);
        }
      }
    });
    const bump = texFrom('oak_floor_bump', 256, 256, { repeat: [4, 5] }, (g, w, h) => {
      g.fillStyle = '#b0b0b0';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#383838';
      for (let r = 0; r < 8; r++) g.fillRect(0, r * 32, w, 2);
    });
    return { map, bump };
  }

  // 20. Conference Room Smart TV Presentation Slide
  function meetingSlideTex() {
    return texFrom('meeting_slide', 512, 288, null, (g, w, h) => {
      g.fillStyle = '#0c1626';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d97706';
      g.fillRect(0, 0, w, 40);
      g.fillStyle = '#111827';
      g.font = 'bold 20px "DM Sans", sans-serif';
      g.fillText('STRATEGI BISNIS & ROADMAP Q4', 18, 27);

      // Left Donut KPI Chart
      g.fillStyle = '#142238';
      g.fillRect(18, 56, 176, 162);
      g.lineWidth = 18;
      g.strokeStyle = '#14b8a6';
      g.beginPath(); g.arc(106, 136, 44, -Math.PI / 2, Math.PI * 0.9); g.stroke();
      g.strokeStyle = '#f59e0b';
      g.beginPath(); g.arc(106, 136, 44, Math.PI * 0.9, Math.PI * 1.45); g.stroke();
      g.strokeStyle = '#38bdf8';
      g.beginPath(); g.arc(106, 136, 44, Math.PI * 1.45, Math.PI * 1.5); g.stroke();
      g.fillStyle = '#f8fafc';
      g.font = 'bold 20px monospace';
      g.fillText('84%', 88, 143);

      // Right Quarterly Growth Bar Chart
      g.fillStyle = '#142238';
      g.fillRect(210, 56, 284, 162);
      g.fillStyle = '#94a3b8';
      g.font = 'bold 13px monospace';
      g.fillText('TARGET PERTUMBUHAN DIVISI', 226, 78);
      const bars = [[44, '#38bdf8'], [66, '#14b8a6'], [82, '#22c55e'], [104, '#f59e0b'], [118, '#2dd4bf']];
      bars.forEach(([bh, col], i) => {
        g.fillStyle = col;
        g.fillRect(232 + i * 50, 204 - bh, 32, bh);
      });

      // Bottom Agenda Bar
      g.fillStyle = '#132036';
      g.fillRect(18, 232, w - 36, 40);
      g.fillStyle = '#e2e8f0';
      g.font = 'bold 13px monospace';
      g.fillText('AGENDA:  [1] Ekspansi Infrastruktur   [2] Peluncuran Produk   [3] Audit SLA', 30, 257);
    });
  }

  // 21. Illuminated Snack & Beverage Vending Machine Front
  function vendingTex() {
    return texFrom('vending_front', 256, 384, null, (g, w, h) => {
      g.fillStyle = '#111827';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1e293b';
      g.fillRect(16, 18, 168, 272);
      const colors = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b', '#a78bfa', '#ec4899'];
      for (let row = 0; row < 5; row++) {
        const y = 34 + row * 50;
        g.fillStyle = '#334155';
        g.fillRect(20, y + 34, 160, 5);
        for (let col = 0; col < 5; col++) {
          g.fillStyle = colors[(row * 3 + col) % colors.length];
          g.fillRect(26 + col * 30, y + 6, 20, 26);
        }
      }
      // Keypad & dispenser slot
      g.fillStyle = '#0ea5e9';
      g.fillRect(196, 86, 44, 34);
      g.fillStyle = '#475569';
      g.fillRect(196, 134, 44, 62);
      g.fillStyle = '#090d16';
      g.fillRect(24, 312, 160, 48);
    });
  }

  // 9. Keyboard Keycap Matrix Texture (1 draw call instead of 45!)
  function keyboardTex() {
    return texFrom('kb_tex', 512, 192, null, (g, w, h) => {
      g.fillStyle = '#181e29';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#2d3a4f';
      g.lineWidth = 3;
      g.strokeRect(4, 4, w - 8, h - 8);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 14; c++) {
          if (r === 4 && c > 3 && c < 9) {
            if (c === 4) {
              g.fillStyle = '#334155';
              g.fillRect(16 + c * 34, 16 + r * 33, 34 * 5 - 4, 27);
            }
            continue;
          }
          g.fillStyle = (c === 0 || c === 13) ? '#293548' : '#38465e';
          g.fillRect(16 + c * 34, 16 + r * 33, 30, 27);
          g.fillStyle = 'rgba(255,255,255,0.22)';
          g.fillRect(19 + c * 34, 19 + r * 33, 10, 3);
        }
      }
      // Green NumLock LED
      g.fillStyle = '#22c55e';
      g.fillRect(w - 42, 8, 10, 4);
    });
  }

  // 10. Crisp 3D Panel / Screen Text Canvas
  function panelTexture(lines, bg = '#0b1320', fg = '#d1fae5', headerBg = '#14b8a6') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 320);
    g.fillStyle = headerBg;
    g.fillRect(0, 0, 512, 56);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 4;
    g.strokeRect(4, 4, 504, 312);

    lines.forEach((txt, idx) => {
      if (idx === 0) {
        g.fillStyle = '#042420';
        g.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
        g.fillText(txt, 22, 38, 468);
      } else {
        g.fillStyle = fg;
        g.font = '600 24px "JetBrains Mono", monospace';
        g.fillText(txt, 24, 66 + idx * 44, 464);
      }
    });
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 2;
    return t;
  }

  // 11. Soft Radial Glow / Particle Sprite Texture
  function particleSprite() {
    return texFrom('particle_dot', 64, 64, null, (g, w, h) => {
      const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    });
  }

  // 22. Floor 2 West: Obsidian Cyber-Ops Tech Grid Floor (Divisi Cyber Security SOC)
  function cyberFloor() {
    const map = texFrom('cyber_floor_map', 512, 512, { repeat: [6, 5] }, (g, w, h) => {
      g.fillStyle = '#0e1522';
      g.fillRect(0, 0, w, h);
      const s = 128;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillStyle = (x + y) % 2 === 0 ? '#141e30' : '#182438';
          g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
          g.strokeStyle = 'rgba(56, 189, 248, 0.16)';
          g.lineWidth = 2;
          g.strokeRect(x * s + 6, y * s + 6, s - 12, s - 12);
          g.fillStyle = 'rgba(56, 189, 248, 0.20)';
          g.fillRect(x * s + 10, y * s + 10, 6, 6);
        }
      }
    });
    const bump = texFrom('cyber_floor_bump', 256, 256, { repeat: [6, 5] }, (g, w, h) => {
      g.fillStyle = '#303030'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#cccccc';
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    });
    return { map, bump };
  }

  // 23. Floor 2 East: Warm Ivory Marble & Brass Inlay Floor (Divisi Riset AI & Suite Direksi)
  function marbleFloor() {
    const map = texFrom('marble_floor_map', 512, 512, { repeat: [4, 5] }, (g, w, h) => {
      g.fillStyle = '#9e8f77';
      g.fillRect(0, 0, w, h);
      const s = 128;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const grd = g.createLinearGradient(x * s, y * s, (x + 1) * s, (y + 1) * s);
          grd.addColorStop(0, (x + y) % 2 === 0 ? '#a89f91' : '#b2a99b');
          grd.addColorStop(1, (x + y) % 2 === 0 ? '#978e80' : '#a29889');
          g.fillStyle = grd;
          g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
          // Subtle organic marble veins
          g.strokeStyle = 'rgba(72, 64, 54, 0.14)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x * s + 10, y * s + 22 + ((x * 29) % 45));
          g.quadraticCurveTo(x * s + 64, y * s + 70, x * s + 116, y * s + 36 + ((y * 31) % 50));
          g.stroke();
        }
      }
    });
    const bump = texFrom('marble_floor_bump', 256, 256, { repeat: [4, 5] }, (g, w, h) => {
      g.fillStyle = '#404040'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#dcdcdc';
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    });
    return { map, bump };
  }

  // 24. High-Altitude Night Metropolis Skyline Window (Floor 2)
  function nightSkyline() {
    return texFrom('win_night_skyline', 512, 256, null, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#070c1b');
      sky.addColorStop(0.62, '#132347');
      sky.addColorStop(1, '#263f6b');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      // Subtle stars
      g.fillStyle = 'rgba(226, 232, 240, 0.65)';
      for (let s = 0; s < 32; s++) g.fillRect((s * 73) % w, (s * 29) % 105, 2, 2);
      // High-rise city skyline silhouettes with cyan/gold lights
      const towers = [[4,108,52],[68,142,46],[126,96,56],[194,158,48],[254,124,54],[320,166,46],[378,118,52],[442,136,64]];
      towers.forEach(([x, th, tw], idx) => {
        g.fillStyle = '#0a1224';
        g.fillRect(x, h - th, tw, th);
        for (let wy = h - th + 8; wy < h - 8; wy += 10) {
          for (let wx = x + 6; wx < x + tw - 8; wx += 9) {
            if ((wx * 5 + wy * 3 + idx * 7) % 4 === 0) {
              g.fillStyle = (wx + wy) % 3 === 0 ? '#38bdf8' : '#fde047';
              g.fillRect(wx, wy, 4, 4);
            }
          }
        }
      });
    });
  }

  // 25. Wide-Format Cyber Security SOC Global Threat Wall Display (Floor 2 West)
  function socMapTex() {
    return texFrom('soc_wall', 512, 256, null, (g, w, h) => {
      g.fillStyle = '#040914'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#0284c7'; g.fillRect(0, 0, w, 36);
      g.fillStyle = '#f8fafc'; g.font = 'bold 18px "DM Sans", sans-serif';
      g.fillText('CYBER DEFENSE SOC  |  LANTAI 2', 16, 24);
      // Stylized global map & threat arcs
      g.fillStyle = '#0c1b33'; g.fillRect(16, 48, 304, 152);
      g.fillStyle = '#1e3a5f';
      [[42,76,68,42],[136,68,84,56],[228,82,66,46],[86,128,44,44],[244,136,48,34]].forEach(([x,y,rw,rh]) => g.fillRect(x,y,rw,rh));
      g.strokeStyle = '#ef4444'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(74, 96); g.quadraticCurveTo(160, 44, 256, 102); g.stroke();
      g.strokeStyle = '#38bdf8';
      g.beginPath(); g.moveTo(174, 92); g.quadraticCurveTo(210, 148, 266, 148); g.stroke();
      // Right SIEM Alert Feed
      g.fillStyle = '#0c1b33'; g.fillRect(332, 48, 164, 152);
      g.fillStyle = '#38bdf8'; g.font = 'bold 12px monospace'; g.fillText('SIEM LIVE ALERTS', 342, 68);
      [['FIREWALL: ACTIVE', '#22c55e'], ['IDS/IPS: ARMED', '#22c55e'], ['ZERO-TRUST: ON', '#38bdf8'], ['ANOMALY: 2 WARN', '#f59e0b']].forEach(([t, c], i) => {
        g.fillStyle = c; g.fillText(t, 342, 96 + i * 26);
      });
      g.fillStyle = '#0f172a'; g.fillRect(16, 212, w - 32, 30);
      g.fillStyle = '#94a3b8'; g.font = '12px monospace';
      g.fillText('THREAT LEVEL: ELEVATED  |  ALL SOC WORKSTATIONS ENCRYPTED', 28, 232);
    });
  }

  // 26. AI Research & Executive Telemetry Wall Display (Floor 2 East)
  function aiClusterTex() {
    return texFrom('ai_wall', 512, 256, null, (g, w, h) => {
      g.fillStyle = '#081410'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#059669'; g.fillRect(0, 0, w, 36);
      g.fillStyle = '#022c22'; g.font = 'bold 18px "DM Sans", sans-serif';
      g.fillText('AI RESEARCH LAB & GPU CLUSTER  |  LT. 2', 16, 24);
      // Training loss & accuracy curve
      g.fillStyle = '#0d221c'; g.fillRect(16, 48, 250, 150);
      g.strokeStyle = '#34d399'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(28, 176); g.quadraticCurveTo(118, 92, 252, 68); g.stroke();
      g.strokeStyle = '#fbbf24'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(28, 72); g.quadraticCurveTo(126, 146, 252, 168); g.stroke();
      g.fillStyle = '#a7f3d0'; g.font = 'bold 12px monospace'; g.fillText('EPOCH 128 | ACC 98.4%', 28, 66);
      // GPU Rack thermal cards
      g.fillStyle = '#0d221c'; g.fillRect(280, 48, 216, 150);
      g.fillStyle = '#fde68a'; g.fillText('CLUSTER H100 NODES', 294, 70);
      for (let n = 0; n < 4; n++) {
        g.fillStyle = '#14332a'; g.fillRect(292, 82 + n * 28, 192, 20);
        g.fillStyle = n === 2 ? '#f59e0b' : '#10b981';
        g.fillRect(292, 82 + n * 28, 140 + (n % 2) * 32, 20);
      }
      g.fillStyle = '#0b1e18'; g.fillRect(16, 212, w - 32, 30);
      g.fillStyle = '#6ee7b7'; g.font = '12px monospace';
      g.fillText('VRAM POOL: 512 GB  |  LIQUID COOLING: 38 C  |  NVME RAID: OK', 28, 232);
    });
  }

  return {
    officeFloor,
    workbenchWood,
    esdMat,
    brushedMetal,
    motherboardPCB,
    ramStickTex,
    ssdLabelTex,
    pcScreenTex,
    keyboardTex,
    panelTexture,
    particleSprite,
    officeCarpet,
    raisedServerFloor,
    windowSkyline,
    nocDashboard,
    whiteboardTex,
    wallArtTex,
    wallClockTex,
    oakPlankFloor,
    meetingSlideTex,
    vendingTex,
    cyberFloor,
    marbleFloor,
    nightSkyline,
    socMapTex,
    aiClusterTex
  };
})();
