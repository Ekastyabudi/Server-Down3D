/* =========================================================================
   REALISTIC THREE.JS LIGHTING, BALANCED STUDIO REFLECTIONS (PMREM) & PARTICLES
   - Calibrated moody-clean studio environment map (no blown-out white glare!)
   - Balanced warm key + cool fill + soft PCF shadows in both modes
   - Subtle GPU particle systems (dust, warm sparks, fault smoke)
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Environment = (() => {
  // Subtle, realistic studio reflection map so metals gleam without turning white
  function createStudioEnvMap(renderer) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileCubemapShader();
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color('#0d1320');

      const topBox = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 14),
        new THREE.MeshBasicMaterial({ color: 0x6b7078, side: THREE.DoubleSide })
      );
      topBox.position.set(0, 9, 0);
      topBox.rotation.x = Math.PI / 2;
      envScene.add(topBox);

      const sideBox = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 6),
        new THREE.MeshBasicMaterial({ color: 0x3b637a, side: THREE.DoubleSide })
      );
      sideBox.position.set(-9, 3, 5);
      sideBox.lookAt(0, 0, 0);
      envScene.add(sideBox);

      const rimBox = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 5),
        new THREE.MeshBasicMaterial({ color: 0x7a6548, side: THREE.DoubleSide })
      );
      rimBox.position.set(9, 2, -6);
      rimBox.lookAt(0, 0, 0);
      envScene.add(rimBox);

      const rt = pmrem.fromScene(envScene, 0.025);
      pmrem.dispose();
      return rt.texture;
    } catch (e) {
      return null;
    }
  }

  // Office Lighting Rig: balanced contrast, soft grounded shadows
  function setupOfficeLights(scene) {
    const hemi = new THREE.HemisphereLight(0x9fb8d6, 0x161e2c, 0.44);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe1bd, 0.84);
    sun.position.set(14.0, 18.0, 12.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.00025;
    sun.shadow.normalBias = 0.038;
    sun.shadow.radius = 2.8;
    const sc = sun.shadow.camera;
    sc.left = -22;
    sc.right = 22;
    sc.bottom = -16;
    sc.top = 16;
    sc.near = 1;
    sc.far = 52;
    sun.target.position.set(7.0, 0, 0);
    scene.add(sun);
    scene.add(sun.target);

    const windowFill = new THREE.DirectionalLight(0x5ea3cc, 0.22);
    windowFill.position.set(-4, 5, -9);
    scene.add(windowFill);

    const alertLight = new THREE.PointLight(0xef4444, 0, 5.2);
    alertLight.position.set(0, 2.3, 0);
    scene.add(alertLight);

    return { hemi, sun, windowFill, alertLight };
  }

  // Workbench Lighting Rig: moody workshop key + focused warm lamp + teal CLI rim
  function setupBenchLights(scene) {
    const hemi = new THREE.HemisphereLight(0x9ab3cf, 0x141a26, 0.36);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffdfb8, 0.62);
    key.position.set(4.8, 8.2, 6.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 2.2;
    const kc = key.shadow.camera;
    kc.left = kc.bottom = -6.2;
    kc.right = kc.top = 6.2;
    kc.near = 1;
    kc.far = 24;
    scene.add(key);

    // Focused Technician Desk Lamp SpotLight over ports & ESD mat
    const spot = new THREE.SpotLight(0xffdba8, 0.82, 16, Math.PI / 3.3, 0.55, 1.35);
    spot.position.set(-2.9, 4.1, 1.3);
    spot.target.position.set(-0.35, 0.75, -0.35);
    scene.add(spot);
    scene.add(spot.target);

    // Subtle cool cyan rim glow from the CLI terminal monitor
    const rim = new THREE.PointLight(0x14b8a6, 0.34, 8.5);
    rim.position.set(3.4, 2.0, 0.5);
    scene.add(rim);

    return { hemi, sun: key, spot, rim };
  }

  // Subtle Ambient Floating Dust Motes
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
      color: 0xd6c39c,
      map: SD.Textures.particleSprite(),
      size: bounds.size || 0.06,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.NormalBlending
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);

    return {
      points: pts,
      update(now, dt) {
        const arr = geo.attributes.position.array;
        const t = now * 0.0005;
        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          arr[idx] += Math.sin(t + phase[i]) * 0.08 * dt;
          arr[idx + 1] += 0.06 * dt;
          if (arr[idx + 1] > bounds.y + 0.3) arr[idx + 1] = 0.25;
        }
        geo.attributes.position.needsUpdate = true;
      }
    };
  }

  // Dynamic Pooled Particle Emitter (saturated sparks & soft smoke, never blown-out white)
  function createFXEmitter(parent, maxCount = 120) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(maxCount * 3);
    const col = new Float32Array(maxCount * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const mat = new THREE.PointsMaterial({
      map: SD.Textures.particleSprite(),
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.NormalBlending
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
      p.life = p.maxLife = cfg.life || 0.48;
      p.r = cfg.r; p.g = cfg.g; p.b = cfg.b;
    }

    return {
      emitSparks(origin, count = 20, palette = 'snap') {
        const colors = palette === 'laser'
          ? [[0.08, 0.72, 0.48], [0.12, 0.80, 0.68], [0.22, 0.65, 0.50]]
          : [[0.92, 0.64, 0.14], [0.10, 0.72, 0.64], [0.22, 0.58, 0.85], [0.85, 0.48, 0.12]];
        for (let i = 0; i < count; i++) {
          const c = colors[i % colors.length];
          const a = Math.random() * Math.PI * 2;
          const spd = 0.7 + Math.random() * 1.9;
          emitOne({
            x: origin.x + (Math.random() - 0.5) * 0.10,
            y: origin.y + (Math.random() - 0.5) * 0.10,
            z: origin.z + (Math.random() - 0.5) * 0.10,
            vx: Math.cos(a) * spd,
            vy: 0.7 + Math.random() * 1.6,
            vz: Math.sin(a) * spd,
            gravity: -5.2,
            life: 0.30 + Math.random() * 0.28,
            r: c[0], g: c[1], b: c[2]
          });
        }
      },

      emitFaultWisp(x, y, z) {
        const isSpark = Math.random() < 0.25;
        if (isSpark) {
          emitOne({
            x: x + (Math.random() - 0.5) * 0.22,
            y,
            z: z + (Math.random() - 0.5) * 0.18,
            vx: (Math.random() - 0.5) * 1.2,
            vy: 0.9 + Math.random() * 1.0,
            vz: (Math.random() - 0.5) * 1.2,
            gravity: -4.5,
            life: 0.24 + Math.random() * 0.18,
            r: 0.95, g: 0.42, b: 0.10
          });
        } else {
          emitOne({
            x: x + (Math.random() - 0.5) * 0.25,
            y,
            z: z + (Math.random() - 0.5) * 0.18,
            vx: (Math.random() - 0.5) * 0.18,
            vy: 0.45 + Math.random() * 0.28,
            vz: (Math.random() - 0.5) * 0.18,
            gravity: 0.12,
            life: 0.85 + Math.random() * 0.45,
            r: 0.38, g: 0.24, b: 0.26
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
