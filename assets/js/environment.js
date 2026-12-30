/* =========================================================================
   REALISTIC THREE.JS LIGHTING, STUDIO REFLECTIONS (PMREM) & GPU PARTICLES
   - Procedural studio environment map makes metal plugs & screens shine
   - Dynamic multi-point lighting + workbench desk lamp spotlight
   - Single-draw-call BufferGeometry particle systems (dust, sparks, smoke)
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Environment = (() => {
  // Build a crisp studio reflection environment map once at boot (< 5ms)
  function createStudioEnvMap(renderer) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileCubemapShader();
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color('#162033');

      // Warm overhead softbox
      const topBox = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 16),
        new THREE.MeshBasicMaterial({ color: 0xfff5e4, side: THREE.DoubleSide })
      );
      topBox.position.set(0, 9, 0);
      topBox.rotation.x = Math.PI / 2;
      envScene.add(topBox);

      // Cool cyan window softbox
      const sideBox = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 8),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide })
      );
      sideBox.position.set(-9, 3, 5);
      sideBox.lookAt(0, 0, 0);
      envScene.add(sideBox);

      // Warm rim strip
      const rimBox = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 6),
        new THREE.MeshBasicMaterial({ color: 0xfde68a, side: THREE.DoubleSide })
      );
      rimBox.position.set(9, 2, -6);
      rimBox.lookAt(0, 0, 0);
      envScene.add(rimBox);

      const rt = pmrem.fromScene(envScene, 0.04);
      pmrem.dispose();
      return rt.texture;
    } catch (e) {
      return null;
    }
  }

  // Office Lighting Rig
  function setupOfficeLights(scene) {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x273449, 0.68);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.05);
    sun.position.set(7.5, 13.5, 8.5);
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0005;
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -9.5;
    sc.right = sc.top = 9.5;
    sc.near = 1;
    sc.far = 32;
    scene.add(sun);

    // Cool window bounce fill from back windows
    const windowFill = new THREE.DirectionalLight(0x7dd3fc, 0.38);
    windowFill.position.set(-4, 5, -9);
    scene.add(windowFill);

    // Dynamic red warning PointLight pulsing over broken PCs
    const alertLight = new THREE.PointLight(0xef4444, 0, 5.5);
    alertLight.position.set(0, 2.4, 0);
    scene.add(alertLight);

    return { hemi, sun, windowFill, alertLight };
  }

  // Workbench Lighting Rig (Studio Key + Overhead Desk Lamp SpotLight + Cool Rim)
  function setupBenchLights(scene) {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.62);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e0, 0.85);
    key.position.set(4.5, 8.5, 6.5);
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    const kc = key.shadow.camera;
    kc.left = kc.bottom = -6;
    kc.right = kc.top = 6;
    kc.near = 1;
    kc.far = 24;
    scene.add(key);

    // Focused Technician Desk Lamp SpotLight illuminating the ports & ESD mat!
    const spot = new THREE.SpotLight(0xfff0cc, 1.15, 16, Math.PI / 3.2, 0.45, 1.2);
    spot.position.set(-2.6, 4.4, 1.4);
    spot.target.position.set(-0.3, 0.8, -0.4);
    scene.add(spot);
    scene.add(spot.target);

    // Cool cyan rim light from the right (CLI monitor glow)
    const rim = new THREE.PointLight(0x2dd4bf, 0.55, 9);
    rim.position.set(3.5, 2.2, 0.6);
    scene.add(rim);

    return { hemi, sun: key, spot, rim };
  }

  // Ambient Floating Dust Motes (1 single GPU Points draw call!)
  function createAmbientDust(scene, count, bounds) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * bounds.x;
      pos[i * 3 + 1] = 0.3 + Math.random() * bounds.y;
      pos[i * 3 + 2] = (Math.random() - 0.5) * bounds.z;
      phase[i] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfef3c7,
      map: SD.Textures.particleSprite(),
      size: bounds.size || 0.09,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);

    return {
      points: pts,
      update(now, dt) {
        const arr = geo.attributes.position.array;
        const t = now * 0.0006;
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          arr[idx] += Math.sin(t + phase[i]) * 0.12 * dt;
          arr[idx + 1] += 0.09 * dt;
          if (arr[idx + 1] > bounds.y + 0.3) arr[idx + 1] = 0.25;
        }
        geo.attributes.position.needsUpdate = true;
      }
    };
  }

  // Dynamic Pooled Particle Emitter (Sparks, Smoke Wisps, Antivirus Laser Burst)
  function createFXEmitter(parent, maxCount = 120) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(maxCount * 3);
    const col = new Float32Array(maxCount * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const mat = new THREE.PointsMaterial({
      map: SD.Textures.particleSprite(),
      size: 0.18,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    parent.add(points);

    const pool = [];
    for (let i = 0; i < maxCount; i++) {
      pool.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, life: 0, maxLife: 1, r: 1, g: 1, b: 1 });
      pos[i * 3 + 1] = -999;
    }
    let cursor = 0;

    function emitOne(cfg) {
      const p = pool[cursor];
      cursor = (cursor + 1) % maxCount;
      p.active = true;
      p.x = cfg.x; p.y = cfg.y; p.z = cfg.z;
      p.vx = cfg.vx; p.vy = cfg.vy; p.vz = cfg.vz;
      p.gravity = cfg.gravity ?? -3.8;
      p.life = p.maxLife = cfg.life || 0.55;
      p.r = cfg.r; p.g = cfg.g; p.b = cfg.b;
    }

    return {
      // Crisp metallic/gold contact sparks when plugging a connector!
      emitSparks(origin, count = 22, palette = 'snap') {
        const colors = palette === 'laser'
          ? [[0.13, 0.85, 0.55], [0.2, 0.95, 0.82], [0.7, 1.0, 0.85]]
          : [[1.0, 0.82, 0.25], [0.18, 0.92, 0.78], [0.35, 0.75, 1.0], [1.0, 0.95, 0.75]];
        for (let i = 0; i < count; i++) {
          const c = colors[i % colors.length];
          const a = Math.random() * Math.PI * 2;
          const spd = 0.9 + Math.random() * 2.4;
          emitOne({
            x: origin.x + (Math.random() - 0.5) * 0.12,
            y: origin.y + (Math.random() - 0.5) * 0.12,
            z: origin.z + (Math.random() - 0.5) * 0.12,
            vx: Math.cos(a) * spd,
            vy: 0.8 + Math.random() * 2.0,
            vz: Math.sin(a) * spd,
            gravity: -5.5,
            life: 0.35 + Math.random() * 0.35,
            r: c[0], g: c[1], b: c[2]
          });
        }
      },

      // Subtle overheating smoke & micro-spark rising from broken office PCs
      emitFaultWisp(x, y, z) {
        const isSpark = Math.random() < 0.28;
        if (isSpark) {
          emitOne({
            x: x + (Math.random() - 0.5) * 0.25,
            y: y,
            z: z + (Math.random() - 0.5) * 0.2,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 1.1 + Math.random() * 1.2,
            vz: (Math.random() - 0.5) * 1.4,
            gravity: -4.8,
            life: 0.28 + Math.random() * 0.2,
            r: 1.0, g: 0.55, b: 0.15
          });
        } else {
          emitOne({
            x: x + (Math.random() - 0.5) * 0.3,
            y: y,
            z: z + (Math.random() - 0.5) * 0.2,
            vx: (Math.random() - 0.5) * 0.22,
            vy: 0.55 + Math.random() * 0.35,
            vz: (Math.random() - 0.5) * 0.22,
            gravity: 0.15,
            life: 0.9 + Math.random() * 0.5,
            r: 0.55, g: 0.32, b: 0.34
          });
        }
      },

      update(dt) {
        let dirty = false;
        for (let i = 0; i < maxCount; i++) {
          const p = pool[i];
          if (!p.active) continue;
          dirty = true;
          p.life -= dt;
          if (p.life <= 0) {
            p.active = false;
            pos[i * 3 + 1] = -999;
            continue;
          }
          p.vy += p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;

          const fade = Math.max(0, p.life / p.maxLife);
          pos[i * 3] = p.x;
          pos[i * 3 + 1] = p.y;
          pos[i * 3 + 2] = p.z;
          col[i * 3] = p.r * fade;
          col[i * 3 + 1] = p.g * fade;
          col[i * 3 + 2] = p.b * fade;
        }
        if (dirty) {
          geo.attributes.position.needsUpdate = true;
          geo.attributes.color.needsUpdate = true;
        }
      }
    };
  }

  return {
    createStudioEnvMap,
    setupOfficeLights,
    setupBenchLights,
    createAmbientDust,
    createFXEmitter
  };
})();
