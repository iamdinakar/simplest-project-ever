/**
 * Live WebGL Three.js + Custom GLSL Shader Paradise World (Option 1)
 * - Custom GLSL sky dome with procedural FBM drifting clouds
 * - FBM-displaced 3D rolling terrain with sunlit/valley vertex shading
 * - 3,500 curved instanced grass blades driven by a GLSL vertex wind shader
 * - Stylized emerald & golden-autumn trees + wildflower clusters
 * - Rotating 3D ringed alien planet with Fresnel atmospheric glow
 * - Seamless toggle with Option 2 (generated parallax artwork fallback)
 */
(function () {
    const toggleBtn = document.getElementById('mode-toggle');
    const bgGrass = document.getElementById('bg-grasslands');
    const bgAlien = document.getElementById('bg-alien');
    const canvas = document.getElementById('scene-3d');

    let use3D = true;
    try {
        const saved = localStorage.getItem('zenGarden3DMode');
        if (saved === 'art') use3D = false;
    } catch {
        // ignore
    }

    let renderer = null;
    if (typeof THREE !== 'undefined' && canvas) {
        try {
            renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
        } catch {
            renderer = null;
        }
    }

    function applyMode() {
        const active3D = use3D && Boolean(renderer);
        document.body.classList.toggle('mode-3d', active3D);
        document.body.classList.toggle('mode-art', !active3D);
        if (canvas) canvas.style.display = active3D ? 'block' : 'none';
        if (bgGrass) bgGrass.style.visibility = active3D ? 'hidden' : 'visible';
        if (bgAlien) bgAlien.style.visibility = active3D ? 'hidden' : 'visible';
        if (toggleBtn) {
            toggleBtn.textContent = active3D ? '3D' : 'Art';
            toggleBtn.title = active3D ? 'Switch to Parallax Art / Fallback' : 'Switch to Live 3D Scene';
            toggleBtn.setAttribute('aria-pressed', String(active3D));
        }
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!renderer) return;
            use3D = !use3D;
            try {
                localStorage.setItem('zenGarden3DMode', use3D ? '3d' : 'art');
            } catch {
                // ignore
            }
            applyMode();
        });
    }

    applyMode();
    if (!renderer) return;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b0d26, 0.011);

    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 500);
    camera.position.set(0, 8.2, 34);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xbbe0ff, 0x163826, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5dc, 1.35);
    sun.position.set(-32, 42, -26);
    scene.add(sun);
    const orbLight = new THREE.PointLight(0xa276ff, 1.8, 90);
    orbLight.position.set(0, 12, 8);
    scene.add(orbLight);

    // 1. Custom GLSL Sky Dome with Procedural FBM Drifting Clouds
    const skyUniforms = {
        uTime: { value: 0 },
        uDayMix: { value: 0 },
        uCosmicMix: { value: 0 }
    };
    const skyGeo = new THREE.SphereGeometry(280, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: skyUniforms,
        vertexShader: `
            varying vec3 vWorldPos;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform float uDayMix;
            uniform float uCosmicMix;
            varying vec3 vWorldPos;

            float hash(vec2 p) {
                return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
            }
            float noise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                float a = hash(i);
                float b = hash(i + vec2(1.0, 0.0));
                float c = hash(i + vec2(0.0, 1.0));
                float d = hash(i + vec2(1.0, 1.0));
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }
            float fbm(vec2 p) {
                float v = 0.0;
                float amp = 0.5;
                for (int i = 0; i < 4; i++) {
                    v += amp * noise(p);
                    p *= 2.03;
                    amp *= 0.5;
                }
                return v;
            }

            void main() {
                vec3 dir = normalize(vWorldPos);
                float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

                // Night indigo sky
                vec3 nightTop = vec3(0.025, 0.025, 0.09);
                vec3 nightBot = vec3(0.09, 0.07, 0.24);
                vec3 nightSky = mix(nightBot, nightTop, pow(h, 0.7));

                // Sunlit azure paradise sky
                vec3 dayTop = vec3(0.11, 0.48, 0.88);
                vec3 dayBot = vec3(0.68, 0.89, 0.98);
                vec3 daySky = mix(dayBot, dayTop, pow(clamp(dir.y + 0.1, 0.0, 1.0), 0.65));

                // Alien cosmic twilight sky
                vec3 alienTop = vec3(0.06, 0.03, 0.18);
                vec3 alienBot = vec3(0.28, 0.14, 0.46);
                vec3 alienSky = mix(alienBot, alienTop, pow(clamp(dir.y + 0.1, 0.0, 1.0), 0.7));

                vec3 col = mix(nightSky, daySky, uDayMix);
                col = mix(col, alienSky, uCosmicMix);

                // Procedural FBM drifting clouds above horizon
                if (dir.y > 0.02) {
                    vec2 uv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.022, uTime * 0.008);
                    float c = fbm(uv);
                    float cloud = smoothstep(0.46, 0.78, c) * smoothstep(0.02, 0.28, dir.y);
                    vec3 cloudCol = mix(vec3(0.55, 0.52, 0.78), vec3(0.98, 0.99, 1.0), uDayMix);
                    cloudCol = mix(cloudCol, vec3(0.76, 0.58, 0.98), uCosmicMix * 0.75);
                    col = mix(col, cloudCol, cloud * (0.28 + uDayMix * 0.46));
                }

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Deterministic terrain height function (layered rolling hills)
    function terrainHeight(x, z) {
        return (
            Math.sin(x * 0.055) * 3.2 +
            Math.cos(z * 0.048) * 2.8 +
            Math.sin((x * 0.038 - z * 0.042)) * 2.4 +
            Math.cos(x * 0.11 + z * 0.09) * 0.85 -
            Math.max(0, (z + 4) * 0.08)
        );
    }

    // 2. Rolling 3D terrain mesh with vertex-color sunlit crests & valley shadows
    const terrainGeo = new THREE.PlaneGeometry(240, 190, 110, 90);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cValley = new THREE.Color(0x164a2e);
    const cCrest = new THREE.Color(0x52c248);
    const cMix = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = terrainHeight(x, z);
        pos.setY(i, y);
        const t = Math.min(1, Math.max(0, (y + 5.5) / 11.5));
        cMix.copy(cValley).lerp(cCrest, t);
        colors[i * 3] = cMix.r;
        colors[i * 3 + 1] = cMix.g;
        colors[i * 3 + 2] = cMix.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.02
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.position.set(0, -5.2, -46);
    scene.add(terrain);

    // 3. 3,500 curved instanced grass blades with GLSL vertex wind-wave shader
    const grassCount = 3500;
    const bladeGeo = new THREE.PlaneGeometry(0.18, 1.55, 1, 3);
    bladeGeo.translate(0, 0.775, 0);
    const bPos = bladeGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
        const y = bPos.getY(i);
        const t = y / 1.55;
        bPos.setX(i, bPos.getX(i) * (1 - t * 0.85)); // taper to sharp blade tip
        bPos.setZ(i, t * t * 0.22); // graceful organic curve
    }
    bladeGeo.computeVertexNormals();

    const grassUniforms = {
        uTime: { value: 0 },
        uWind: { value: 0.35 },
        uRootColor: { value: new THREE.Color(0x164a2c) },
        uTipColor: { value: new THREE.Color(0x7be85e) }
    };
    const grassMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: grassUniforms,
        vertexShader: `
            uniform float uTime;
            uniform float uWind;
            varying float vHeight;
            void main() {
                vHeight = clamp(position.y / 1.55, 0.0, 1.0);
                vec4 worldPos = instanceMatrix * vec4(position, 1.0);
                float gust = sin(uTime * 1.65 - worldPos.x * 0.08 + worldPos.z * 0.05);
                float flutter = sin(uTime * 2.8 + worldPos.x * 0.45) * 0.35;
                float bend = (gust + flutter) * uWind * vHeight * vHeight;
                worldPos.x += bend;
                worldPos.z += bend * 0.35;
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: `
            uniform vec3 uRootColor;
            uniform vec3 uTipColor;
            varying float vHeight;
            void main() {
                vec3 col = mix(uRootColor, uTipColor, pow(vHeight, 0.85));
                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < grassCount; i++) {
        const x = (Math.random() - 0.5) * 110;
        const z = (Math.random() - 0.5) * 86 - 24;
        const y = terrainHeight(x, z + 46) - 5.25;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        const s = 0.65 + Math.random() * 1.25;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(i, dummy.matrix);
    }
    scene.add(grassMesh);

    // 4. Stylized multi-cluster trees (emerald & golden-autumn)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2d26, roughness: 0.95 });
    const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x3ca856, roughness: 0.82 });
    const leafGoldMat = new THREE.MeshStandardMaterial({ color: 0xf0b842, roughness: 0.8 });
    const treeCoords = [
        [-28, -28, false, 1.1], [-22, -38, true, 1.25], [-16, -24, false, 0.95],
        [-36, -42, false, 1.3], [24, -30, false, 1.15], [31, -40, true, 1.28],
        [18, -26, false, 0.9], [39, -32, false, 1.2], [-10, -48, true, 1.15],
        [12, -52, false, 1.2]
    ];
    for (const [tx, tz, golden, sc] of treeCoords) {
        const ty = terrainHeight(tx, tz + 46) - 5.2;
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 3.8, 7), trunkMat);
        trunk.position.y = 1.9;
        tree.add(trunk);

        const lMat = golden ? leafGoldMat : leafGreenMat;
        const puffs = [
            [0, 4.8, 0, 2.2],
            [-1.3, 4.0, 0.4, 1.55],
            [1.3, 3.9, -0.3, 1.5],
            [0.3, 5.9, -0.4, 1.4]
        ];
        for (const [px, py, pz, r] of puffs) {
            const p = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), lMat);
            p.position.set(px, py, pz);
            tree.add(p);
        }
        tree.position.set(tx, ty, tz);
        tree.scale.setScalar(sc);
        scene.add(tree);
    }

    // 5. Wildflower clusters scattered along foreground hills
    const flowerColors = [0xffdf59, 0xd8b2ff, 0xfff6e8];
    const flowerGeo = new THREE.SphereGeometry(0.2, 6, 6);
    for (let i = 0; i < 120; i++) {
        const fx = (Math.random() - 0.5) * 68;
        const fz = (Math.random() - 0.5) * 44 - 12;
        const fy = terrainHeight(fx, fz + 46) - 4.75;
        const fMat = new THREE.MeshBasicMaterial({ color: flowerColors[i % flowerColors.length] });
        const flower = new THREE.Mesh(flowerGeo, fMat);
        flower.position.set(fx, fy, fz);
        scene.add(flower);
    }

    // 6. Rotating 3D Ringed Alien Planet
    const planetGroup = new THREE.Group();
    const pMat = new THREE.MeshStandardMaterial({
        color: 0x8662d8,
        emissive: 0x261452,
        emissiveIntensity: 0.6,
        roughness: 0.58
    });
    planetGroup.add(new THREE.Mesh(new THREE.SphereGeometry(14, 36, 28), pMat));

    const rGeo = new THREE.RingGeometry(18.5, 29, 72);
    rGeo.rotateX(Math.PI / 2);
    const rMat = new THREE.MeshBasicMaterial({
        color: 0xe2d4ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.44
    });
    planetGroup.add(new THREE.Mesh(rGeo, rMat));
    planetGroup.position.set(42, 24, -120);
    planetGroup.rotation.z = -0.26;
    planetGroup.rotation.x = 0.24;
    scene.add(planetGroup);

    // 7. 3D Starfield
    const starCount = 800;
    const sp = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        sp[i * 3] = (Math.random() - 0.5) * 320;
        sp[i * 3 + 1] = 10 + Math.random() * 140;
        sp[i * 3 + 2] = -40 - Math.random() * 200;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const stars = new THREE.Points(
        sGeo,
        new THREE.PointsMaterial({ color: 0xf4efff, size: 0.72, transparent: true, opacity: 0.85 })
    );
    scene.add(stars);

    const fogNight = new THREE.Color(0x09081e);
    const fogDay = new THREE.Color(0x64b4e8);
    const fogAlien = new THREE.Color(0x1e1040);
    const rootNight = new THREE.Color(0x0e2a28);
    const rootDay = new THREE.Color(0x1f622f);
    const rootAlien = new THREE.Color(0x183c54);
    const tipNight = new THREE.Color(0x3a8c7e);
    const tipDay = new THREE.Color(0x88f05c);
    const tipAlien = new THREE.Color(0x8e86ff);

    let camX = 0;
    let camY = 8.2;
    let time = 0;

    function animate() {
        requestAnimationFrame(animate);
        if (!use3D) return;
        time += 0.016;

        const g = window.game;
        const stages = g ? g.getUnlockedCount() : 0;
        const resNorm = g ? (g.displayResonance || 0) / 100 : 0;
        const nx = g && g.pointer ? g.pointer.nx : 0;
        const ny = g && g.pointer ? g.pointer.ny : 0;

        const dayMix = Math.min(1, Math.max(0, (stages - 3) / 6));
        const cosmicMix = Math.min(1, Math.max(0, (stages - 11) / 5));

        skyUniforms.uTime.value = time;
        skyUniforms.uDayMix.value = dayMix * (1 - cosmicMix * 0.75);
        skyUniforms.uCosmicMix.value = cosmicMix;

        grassUniforms.uTime.value = time;
        grassUniforms.uWind.value = 0.35 + resNorm * 0.42;
        grassUniforms.uRootColor.value.copy(rootNight).lerp(rootDay, dayMix).lerp(rootAlien, cosmicMix);
        grassUniforms.uTipColor.value.copy(tipNight).lerp(tipDay, dayMix).lerp(tipAlien, cosmicMix);

        scene.fog.color.copy(fogNight).lerp(fogDay, dayMix * 0.65).lerp(fogAlien, cosmicMix);
        stars.visible = stages >= 5 || cosmicMix > 0.05;
        stars.rotation.y = time * 0.008;

        planetGroup.visible = stages >= 6;
        planetGroup.rotation.y += 0.0022;
        planetGroup.position.y = 14 + cosmicMix * 16 + Math.sin(time * 0.22) * 0.9;

        const targetX = nx * 6.5 + Math.sin(time * 0.16) * 1.8;
        const targetY = 6.2 + cosmicMix * 4.2 - ny * 2.0 + Math.cos(time * 0.14) * 0.5;
        const targetZ = 33 - resNorm * 5.2;
        camX += (targetX - camX) * 0.04;
        camY += (targetY - camY) * 0.04;
        camera.position.set(camX, camY, targetZ);
        camera.lookAt(nx * 2.4, 2.5 + cosmicMix * 2.2, -26);

        orbLight.intensity = 1.6 + resNorm * 1.4 + (g ? (g.flash || 0) * 1.8 : 0);
        renderer.render(scene, camera);
    }

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    animate();
})();
