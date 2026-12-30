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

  // 1. Office Ceramic Floor Tile + Subtle Grout Bump
  function officeFloor() {
    const map = texFrom('floor_map', 512, 512, { repeat: [4, 4] }, (g, w, h) => {
      g.fillStyle = '#536275';
      g.fillRect(0, 0, w, h);
      const s = 128;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const base = (x + y) % 2 === 0 ? '#7c8ea4' : '#899bb1';
          const grd = g.createLinearGradient(x * s, y * s, (x + 1) * s, (y + 1) * s);
          grd.addColorStop(0, base);
          grd.addColorStop(1, (x + y) % 2 === 0 ? '#73859b' : '#8092a8');
          g.fillStyle = grd;
          g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
          // Subtle marble speckles
          g.fillStyle = 'rgba(255,255,255,0.045)';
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

  // 2. Realistic Warm Walnut / Oak Workbench Wood + Grain Bump
  function workbenchWood() {
    const map = texFrom('wood_map', 512, 512, { repeat: [2, 1] }, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#7c5032');
      grd.addColorStop(0.5, '#8a5a38');
      grd.addColorStop(1, '#71472b');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);

      // Plank seams
      for (let y = 0; y < h; y += 85) {
        g.fillStyle = 'rgba(20,10,4,0.34)';
        g.fillRect(0, y, w, 3);
        g.fillStyle = 'rgba(255,220,185,0.06)';
        g.fillRect(0, y + 3, w, 2);
      }
      // Fine wood fibers
      for (let i = 0; i < 320; i++) {
        const y = (i * 17) % h;
        const x = (i * 73) % w;
        g.fillStyle = i % 3 === 0 ? 'rgba(30,14,5,0.12)' : 'rgba(255,225,190,0.06)';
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

  // 8. Monitor Screen Textures (Healthy Desktop vs Faulty Alert Screen)
  function pcScreenTex(isBad) {
    return texFrom(isBad ? 'scr_bad' : 'scr_ok', 256, 160, null, (g, w, h) => {
      if (isBad) {
        const grd = g.createLinearGradient(0, 0, 0, h);
        grd.addColorStop(0, '#7f1d1d');
        grd.addColorStop(1, '#450a0a');
        g.fillStyle = grd;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#ef4444';
        g.fillRect(16, 16, w - 32, 26);
        g.fillStyle = '#ffffff';
        g.font = 'bold 16px monospace';
        g.fillText('! SYSTEM FAULT !', 36, 35);
        g.fillStyle = '#fecaca';
        g.font = '14px monospace';
        g.fillText('ERR_CONNECTION / HW', 24, 72);
        g.fillText('TIKET SERVIS AKTIF', 24, 96);
        g.fillStyle = '#f87171';
        g.fillRect(24, 118, 130, 12);
      } else {
        const grd = g.createLinearGradient(0, 0, w, h);
        grd.addColorStop(0, '#0f766e');
        grd.addColorStop(1, '#1e3a8a');
        g.fillStyle = grd;
        g.fillRect(0, 0, w, h);
        // Clean OS window & taskbar
        g.fillStyle = 'rgba(255,255,255,0.92)';
        g.fillRect(34, 22, 188, 96);
        g.fillStyle = '#14b8a6';
        g.fillRect(34, 22, 188, 18);
        g.fillStyle = '#22c55e';
        g.font = 'bold 15px sans-serif';
        g.fillText('ONLINE - NORMAL', 56, 76);
        g.fillStyle = '#0f172a';
        g.fillRect(0, h - 18, w, 18);
      }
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
    particleSprite
  };
})();
