/**
 * Live WebGL Three.js 3D Paradise World
 * Real 3D rolling terrain, instanced swaying grass blades, 3D starfield,
 * rotating ringed alien planet, and pointer-driven 3D camera — reacting
 * smoothly to Zen Garden progression and click resonance.
 */
(function () {
    if (typeof THREE === 'undefined') return;

    const canvas = document.getElementById('scene-3d');
    if (!canvas) return;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
        return; // WebGL unavailable; fall back cleanly.
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b0a24, 0.016);

    const camera = new THREE.PerspectiveCamera(
        52,
        window.innerWidth / window.innerHeight,
        0.1,
        400
    );
    camera.position.set(0, 6.5, 28);
    camera.lookAt(0, 3.2, -18);

    // Atmospheric lighting
    const hemiLight = new THREE.HemisphereLight(0xaab8ff, 0x102820, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xeef4ff, 1.15);
    sunLight.position.set(-18, 28, -22);
    scene.add(sunLight);

    const orbLight = new THREE.PointLight(0xa276ff, 1.6, 65);
    orbLight.position.set(0, 9, 4);
    scene.add(orbLight);

    // Height function for real rolling 3D hills
    function terrainHeight(x, z) {
        return (
            Math.sin(x * 0.065) * 2.2 +
            Math.cos(z * 0.055) * 1.9 +
            Math.sin((x + z) * 0.04) * 1.6 +
            Math.cos(x * 0.14 - z * 0.09) * 0.55 -
            Math.max(0, (z + 2) * 0.06)
        );
    }

    // 1. Real 3D rolling terrain mesh
    const terrainGeo = new THREE.PlaneGeometry(180, 150, 96, 80);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(i, terrainHeight(x, z));
    }
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
        color: 0x1b4d38,
        roughness: 0.92,
        metalness: 0.04,
        flatShading: false
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.position.set(0, -4.5, -36);
    scene.add(terrain);

    // 2. Instanced 3D swaying grass blades planted across the real 3D hills
    const grassCount = 1100;
    const bladeGeo = new THREE.ConeGeometry(0.11, 1.35, 3);
    bladeGeo.translate(0, 0.675, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x3ea85c,
        roughness: 0.78,
        metalness: 0.02
    });
    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    const blades = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < grassCount; i++) {
        const x = (Math.random() - 0.5) * 90;
        const z = (Math.random() - 0.5) * 76 - 18;
        const y = terrainHeight(x, z + 36) - 4.55;
        const scale = 0.65 + Math.random() * 1.15;
        const rotY = Math.random() * Math.PI * 2;
        const phase = Math.random() * Math.PI * 2;
        blades.push({ x, y, z, scale, rotY, phase });
    }
    scene.add(grassMesh);

    // 3. Real 3D rotating ringed alien planet
    const planetGroup = new THREE.Group();
    const planetGeo = new THREE.SphereGeometry(11, 36, 28);
    const planetMat = new THREE.MeshStandardMaterial({
        color: 0x7a58c8,
        emissive: 0x241348,
        emissiveIntensity: 0.55,
        roughness: 0.62,
        metalness: 0.1
    });
    const planet = new THREE.Mesh(planetGeo, planetMat);
    planetGroup.add(planet);

    const ringGeo = new THREE.RingGeometry(14.5, 22, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
        color: 0xd8c8ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.38
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    planetGroup.add(ring);

    planetGroup.position.set(34, 18, -95);
    planetGroup.rotation.z = -0.28;
    planetGroup.rotation.x = 0.22;
    scene.add(planetGroup);

    // 4. Real 3D starfield
    const starCount = 600;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        starPositions[i * 3] = (Math.random() - 0.5) * 260;
        starPositions[i * 3 + 1] = 6 + Math.random() * 110;
        starPositions[i * 3 + 2] = -30 - Math.random() * 180;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
        color: 0xefeaff,
        size: 0.65,
        transparent: true,
        opacity: 0.85
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Color targets for smooth progression transitions
    const colNightGround = new THREE.Color(0x13282c);
    const colDayGround = new THREE.Color(0x3a8c4a);
    const colAlienGround = new THREE.Color(0x1e4a5e);
    const colNightFog = new THREE.Color(0x09081f);
    const colDayFog = new THREE.Color(0x4b8ec2);
    const colAlienFog = new THREE.Color(0x1a1038);
    const tmpColor = new THREE.Color();

    let camX = 0;
    let camY = 6.5;
    let time = 0;

    function animate() {
        requestAnimationFrame(animate);
        time += 0.016;

        const g = window.game;
        const stages = g ? g.getUnlockedCount() : 0;
        const resNorm = g ? (g.displayResonance || 0) / 100 : 0;
        const nx = g && g.pointer ? g.pointer.nx : 0;
        const ny = g && g.pointer ? g.pointer.ny : 0;

        // Smooth progression: Void/Night -> Sunlit Grasslands -> Alien Planet Galaxy
        const grassAmt = Math.min(1, Math.max(0, (stages - 3) / 7));
        const cosmicAmt = Math.min(1, Math.max(0, (stages - 10) / 6));

        // Update terrain & fog palette smoothly
        tmpColor.copy(colNightGround).lerp(colDayGround, grassAmt).lerp(colAlienGround, cosmicAmt);
        terrainMat.color.copy(tmpColor);
        bladeMat.color.copy(tmpColor).multiplyScalar(1.38);

        tmpColor.copy(colNightFog).lerp(colDayFog, grassAmt * 0.55).lerp(colAlienFog, cosmicAmt);
        scene.fog.color.copy(tmpColor);

        // Animate 3D planet rising and slowly spinning
        planetGroup.rotation.y += 0.0022;
        planetGroup.position.y = 8 + cosmicAmt * 18 + Math.sin(time * 0.25) * 0.8;
        planetGroup.visible = stages >= 4;

        // Gently rotate starfield
        stars.rotation.y = time * 0.008;

        // Sway all 3D grass blades in a real traveling wind wave
        const windAmp = 0.18 + resNorm * 0.22;
        for (let i = 0; i < grassCount; i++) {
            const b = blades[i];
            const sway = Math.sin(time * 1.4 - b.x * 0.09 + b.phase) * windAmp;
            dummy.position.set(b.x, b.y, b.z);
            dummy.rotation.set(sway * 0.6, b.rotY, sway);
            const hScale = (0.35 + grassAmt * 0.95) * b.scale;
            dummy.scale.set(b.scale, hScale, b.scale);
            dummy.updateMatrix();
            grassMesh.setMatrixAt(i, dummy.matrix);
        }
        grassMesh.instanceMatrix.needsUpdate = true;

        // Smooth interactive 3D camera gliding toward cursor & breathing forward with resonance
        const targetX = nx * 5.2 + Math.sin(time * 0.18) * 1.4;
        const targetY = 5.4 + cosmicAmt * 3.8 - ny * 1.8 + Math.cos(time * 0.15) * 0.45;
        const targetZ = 27 - resNorm * 4.5;
        camX += (targetX - camX) * 0.04;
        camY += (targetY - camY) * 0.04;
        camera.position.set(camX, camY, targetZ);
        camera.lookAt(nx * 2, 2.2 + cosmicAmt * 2.4, -22);

        // Pulse orb light softly with click flash
        orbLight.intensity = 1.4 + resNorm * 1.2 + (g ? (g.flash || 0) * 1.8 : 0);

        renderer.render(scene, camera);
    }

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    animate();
})();
