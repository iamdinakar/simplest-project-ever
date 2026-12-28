/**
 * Procedural Web Audio soundscape — zero external assets.
 * Synthesizes pentatonic glass chimes, rhythmic harmonic intervals,
 * milestone swells, comet arpeggios, ambient pad, dynamic filtered rain,
 * and rare cozy distant thunder swells.
 */
class AudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.rainGain = null;
        this.rainFilter = null;
        this.droneGain = null;
        this.noiseBuffer = null;
        this.enabled = true;
        this.initialized = false;
        // D-major pentatonic spanning two+ octaves
        this.scale = [
            293.66, 329.63, 369.99, 440.00, 493.88,
            587.33, 659.25, 739.99, 880.00, 987.77,
            1174.66, 1318.51
        ];
        this.noteIndex = 0;
    }

    init() {
        if (this.initialized) {
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        try {
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.enabled ? 0.56 : 0;
            this.masterGain.connect(this.ctx.destination);

            this._createNoiseBuffer();
            this._setupAmbientDrone();
            this._setupRainNoise();
            this.initialized = true;
        } catch {
            // Audio unavailable; fail silently so gameplay continues smoothly.
        }
    }

    _createNoiseBuffer() {
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
            b6 = white * 0.115926;
        }
        this.noiseBuffer = buffer;
    }

    _setupAmbientDrone() {
        this.droneGain = this.ctx.createGain();
        this.droneGain.gain.value = 0;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 260;

        [73.42, 110.0, 146.83].forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            osc.type = i === 0 ? 'sine' : 'triangle';
            osc.frequency.value = freq;
            const g = this.ctx.createGain();
            g.gain.value = i === 0 ? 0.068 : 0.02;
            osc.connect(g);
            g.connect(filter);
            osc.start();
        });

        filter.connect(this.droneGain);
        this.droneGain.connect(this.masterGain);
    }

    _setupRainNoise() {
        const source = this.ctx.createBufferSource();
        source.buffer = this.noiseBuffer;
        source.loop = true;

        this.rainFilter = this.ctx.createBiquadFilter();
        this.rainFilter.type = 'bandpass';
        this.rainFilter.frequency.value = 860;
        this.rainFilter.Q.value = 0.6;

        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0;

        source.connect(this.rainFilter);
        this.rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.masterGain);
        source.start();
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        if (!this.initialized || !this.masterGain) return;
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(enabled ? 0.56 : 0, now, 0.08);
    }

    updateAmbience(rainLevel, stageRatio, resonance) {
        if (!this.initialized) return;
        const now = this.ctx.currentTime;
        if (this.droneGain) {
            const target = 0.24 + stageRatio * 0.48 + resonance * 0.22;
            this.droneGain.gain.setTargetAtTime(target, now, 0.6);
        }
        if (this.rainGain && this.rainFilter) {
            const targetGain = rainLevel * 0.46;
            const targetFreq = 700 + rainLevel * 1050;
            this.rainGain.gain.setTargetAtTime(targetGain, now, 0.35);
            this.rainFilter.frequency.setTargetAtTime(targetFreq, now, 0.35);
        }
    }

    _triggerVoice(freq, now, vol, decay, pan = 0, harmonic = 0.22) {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const overGain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

        overGain.gain.setValueAtTime(0.0001, now);
        overGain.gain.exponentialRampToValueAtTime(vol * harmonic, now + 0.01);
        overGain.gain.exponentialRampToValueAtTime(0.0001, now + decay * 0.42);

        osc.connect(gain);
        overtone.connect(overGain);
        overGain.connect(gain);

        if (this.ctx.createStereoPanner) {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.55, Math.min(0.55, pan));
            gain.connect(panner);
            panner.connect(this.masterGain);
        } else {
            gain.connect(this.masterGain);
        }

        osc.start(now);
        overtone.start(now);
        osc.stop(now + decay + 0.08);
        overtone.stop(now + decay * 0.48 + 0.05);
    }

    playTap(resonance, pan = 0, harmonicFlow = false) {
        if (!this.enabled || !this.initialized) return;
        const now = this.ctx.currentTime;
        const maxBase = this.scale.length - 5;
        const baseIdx = Math.min(maxBase, Math.floor(resonance * maxBase));
        const idx = baseIdx + (this.noteIndex % 4);
        this.noteIndex++;

        const vol = 0.085 + resonance * 0.05;
        const decay = 0.58 + resonance * 0.45;
        this._triggerVoice(this.scale[idx], now, vol, decay, pan, 0.22);

        // Harmonic Flow adds a shimmering fifth/third upper voice
        if (harmonicFlow) {
            const upper = this.scale[Math.min(this.scale.length - 1, idx + 2)];
            this._triggerVoice(upper, now + 0.025, vol * 0.42, decay * 1.15, -pan * 0.6, 0.14);
        }
    }

    playSurge() {
        if (!this.enabled || !this.initialized) return;
        const now = this.ctx.currentTime;
        const notes = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66];
        notes.forEach((f, i) => {
            this._triggerVoice(f, now + i * 0.045, 0.085, 1.8, (i / 5 - 0.5) * 0.8, 0.2);
        });
    }

    playCometCatch() {
        if (!this.enabled || !this.initialized) return;
        const now = this.ctx.currentTime;
        const notes = [587.33, 739.99, 880.0, 1174.66, 1318.51];
        notes.forEach((f, i) => {
            this._triggerVoice(f, now + i * 0.05, 0.095, 0.88, (i - 2) * 0.18, 0.24);
        });
    }

    playMilestone() {
        if (!this.enabled || !this.initialized) return;
        const now = this.ctx.currentTime;
        const chord = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33];
        chord.forEach((freq, i) => {
            const t = now + i * 0.065;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = i < 2 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq, t);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(0.072, t + 0.35);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 3.1);
            osc.connect(g);
            g.connect(this.masterGain);
            osc.start(t);
            osc.stop(t + 3.3);
        });
    }

    playDistantThunder() {
        if (!this.enabled || !this.initialized || !this.noiseBuffer) return;
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(145, now);
        filter.frequency.exponentialRampToValueAtTime(52, now + 3.2);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.28, now + 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);

        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start(now);
        src.stop(now + 3.8);
    }
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerpColor = (c1, c2, t) => [
    c1[0] + (c2[0] - c1[0]) * t,
    c1[1] + (c2[1] - c1[1]) * t,
    c1[2] + (c2[2] - c1[2]) * t
];
const rgbStr = (c, a = 1) =>
    a >= 1
        ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
        : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;

class Game {
    constructor() {
        // Core progression
        this.essence = 0;
        this.lifetimeEssence = 0;
        this.clickValue = 1;
        this.autoIncome = 0;
        this.resonance = 0;
        this.autoNoticeShown = false;
        this.hasClicked = false;

        // Rhythm / Harmonic Flow
        this.lastTapWallTime = 0;
        this.flowStreak = 0;
        this.flowPulse = 0;
        this.clickTimestamps = [];
        this.cps = 0;

        // Smoothed atmospheric scalars
        this.displayResonance = 0;
        this.flash = 0;
        this.lightningFlash = 0;
        this.rainIntensity = 0;
        this.horizonAlpha = 0;
        this.auroraAlpha = 0;
        this.starAlpha = 0;
        this.nebulaAlpha = 0;
        this.cymaticsAlpha = 0;
        this.singularityAlpha = 0;
        this.convergenceAlpha = 0;
        this.simTime = 0;
        this.lastAccentKey = '';
        this.lastThunderCheck = 0;

        // Cohesive palette state — iconic deep midnight indigo & royal violet
        this.bgCenter = [15, 12, 41];
        this.bgEdge = [5, 5, 17];
        this.accent = [162, 118, 255];

        // Pointer + silky ribbon trail
        this.pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, nx: 0, ny: 0, active: false };
        this.ribbon = [];
        this.lastRibbonPoint = 0;
        this.lightX = 32;
        this.lightY = 28;

        // 10 cohesive atmospheric milestones (restrained luxury indigo/violet/sapphire/aurora palette)
        this.milestones = [
            {
                threshold: 50,
                id: 'firefly',
                name: 'Spark',
                income: 0.5,
                message: 'Fireflies awaken — Essence now gathers on its own (+0.5/s).',
                unlocked: false,
                palette: { center: [18, 13, 46], edge: [5, 5, 17], accent: [172, 132, 255] }
            },
            {
                threshold: 150,
                id: 'horizon',
                name: 'Stillness',
                income: 1.5,
                message: 'The void deepens with quiet ambient glow.',
                unlocked: false,
                palette: { center: [17, 15, 50], edge: [5, 6, 19], accent: [152, 146, 255] }
            },
            {
                threshold: 350,
                id: 'rain',
                name: 'Drizzle',
                income: 4,
                message: 'A gentle drizzle falls. Tap faster to summon rain.',
                unlocked: false,
                palette: { center: [14, 18, 52], edge: [5, 7, 20], accent: [134, 172, 255] }
            },
            {
                threshold: 700,
                id: 'satellite',
                name: 'Orbit',
                income: 10,
                message: 'Gravity holds. A luminous moon enters orbit.',
                unlocked: false,
                palette: { center: [20, 14, 54], edge: [6, 6, 20], accent: [168, 142, 255] }
            },
            {
                threshold: 1400,
                id: 'aurora',
                name: 'Aurora',
                income: 26,
                message: 'The sky ignites with soft ribbons of color.',
                unlocked: false,
                palette: { center: [14, 24, 54], edge: [5, 8, 20], accent: [132, 214, 224] }
            },
            {
                threshold: 2800,
                id: 'starfield',
                name: 'Starlight',
                income: 60,
                message: 'Constellations awaken across the night sky.',
                unlocked: false,
                palette: { center: [18, 16, 56], edge: [5, 6, 20], accent: [178, 198, 255] }
            },
            {
                threshold: 5000,
                id: 'nebula',
                name: 'Nebula',
                income: 130,
                message: 'Luminous violet dust drifts through deep space.',
                unlocked: false,
                palette: { center: [30, 14, 62], edge: [7, 5, 20], accent: [196, 136, 255] }
            },
            {
                threshold: 8500,
                id: 'cymatics',
                name: 'Resonance',
                income: 260,
                message: 'Every touch ripples with delicate harmonic symmetry.',
                unlocked: false,
                palette: { center: [22, 18, 60], edge: [6, 6, 20], accent: [164, 188, 255] }
            },
            {
                threshold: 14000,
                id: 'singularity',
                name: 'Singularity',
                income: 520,
                message: 'The core bends light into a quiet halo.',
                unlocked: false,
                palette: { center: [32, 16, 64], edge: [7, 5, 20], accent: [204, 152, 255] }
            },
            {
                threshold: 24000,
                id: 'convergence',
                name: 'Convergence',
                income: 1100,
                message: 'Sky, light, and rhythm move as one.',
                unlocked: false,
                palette: { center: [28, 20, 68], edge: [7, 6, 22], accent: [232, 202, 178] }
            },
            {
                threshold: 40000,
                id: 'astral',
                name: 'Astral',
                income: 2200,
                message: 'Your essence echoes across the astral plane.',
                unlocked: false,
                palette: { center: [24, 22, 76], edge: [6, 6, 24], accent: [158, 178, 255] }
            },
            {
                threshold: 65000,
                id: 'eclipse',
                name: 'Eclipse',
                income: 4200,
                message: 'A velvet eclipse crowns the core in silver light.',
                unlocked: false,
                palette: { center: [20, 14, 58], edge: [4, 4, 16], accent: [224, 214, 255] }
            },
            {
                threshold: 100000,
                id: 'celestial',
                name: 'Celestial',
                income: 8000,
                message: 'The heavens align in effortless symmetry.',
                unlocked: false,
                palette: { center: [36, 20, 74], edge: [7, 5, 22], accent: [214, 186, 255] }
            },
            {
                threshold: 160000,
                id: 'eternity',
                name: 'Eternity',
                income: 15000,
                message: 'Stillness and motion are finally one.',
                unlocked: false,
                palette: { center: [30, 24, 80], edge: [6, 6, 24], accent: [242, 226, 204] }
            },
            {
                threshold: 250000,
                id: 'bloom',
                name: 'Bloom',
                income: 28000,
                message: 'Morning dew shimmers across the thriving meadow.',
                unlocked: false,
                palette: { center: [22, 32, 68], edge: [5, 8, 22], accent: [176, 234, 212] }
            },
            {
                threshold: 400000,
                id: 'solstice',
                name: 'Solstice',
                income: 50000,
                message: 'Warm twilight settles gently over the living grass.',
                unlocked: false,
                palette: { center: [34, 24, 68], edge: [6, 6, 20], accent: [238, 198, 178] }
            },
            {
                threshold: 650000,
                id: 'sanctuary',
                name: 'Sanctuary',
                income: 90000,
                message: 'A quiet living sanctuary thrives beneath the stars.',
                unlocked: false,
                palette: { center: [24, 28, 72], edge: [5, 7, 22], accent: [192, 218, 255] }
            },
            {
                threshold: 1000000,
                id: 'infinite',
                name: 'Infinite',
                income: 160000,
                message: 'You have cultivated a universe in complete harmony.',
                unlocked: false,
                palette: { center: [32, 24, 82], edge: [6, 6, 24], accent: [246, 232, 214] }
            }
        ];

        // Entity pools
        this.fireflies = [];
        this.rainDrops = [];
        this.waterRipples = [];
        this.splashMist = [];
        this.stars = [];
        this.nebulaClouds = [];
        this.mountains = [];
        this.grassBlades = [];
        this.cymaticWaves = [];
        this.ripples = [];
        this.shockwaves = [];
        this.sparks = [];
        this.homingOrbs = [];
        this.filaments = [];
        this.floaters = [];
        this.comets = [];
        this.moonTrails = [[], []];
        this.moonAngles = [Math.random() * Math.PI * 2, Math.PI];
        this.nextCometTimer = 14 + Math.random() * 10;
        this.nextShowerTimer = 55 + Math.random() * 30;
        this.harmonicPulseTimer = 0;

        // DOM references
        this.bgGrasslands = document.getElementById('bg-grasslands');
        this.bgAlien = document.getElementById('bg-alien');
        this.canvas = document.getElementById('world-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.orb = document.getElementById('orb');
        this.orbHalo = document.getElementById('orb-halo');
        this.scoreDisplay = document.getElementById('score-display');
        this.rateDisplay = document.getElementById('rate-display');
        this.stageName = document.getElementById('stage-name');
        this.multiplierBadge = document.getElementById('multiplier-badge');
        this.flowBadge = document.getElementById('flow-badge');
        this.progressTrack = document.querySelector('.progress-track');
        this.progressFill = document.getElementById('progress-fill');
        this.notificationArea = document.getElementById('notification-area');
        this.hintText = document.getElementById('hint-text');
        this.soundToggle = document.getElementById('sound-toggle');
        this.iconSoundOn = document.getElementById('icon-sound-on');
        this.iconSoundOff = document.getElementById('icon-sound-off');
        this.resetBtn = document.getElementById('reset-btn');
        this.resetConfirmTimer = null;

        this.audio = new AudioEngine();
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);

        this.init();
    }

    init() {
        this.resize();
        this._seedStars();
        this._seedNebula();
        this._seedMountains();
        this.loadProgress();
        this._syncSoundUI();

        // Sync initial alphas immediately on reload
        this.horizonAlpha = this.isUnlocked('horizon') ? 1 : 0;
        this.auroraAlpha = this.isUnlocked('aurora') ? 1 : 0;
        this.starAlpha = this.isUnlocked('starfield') ? 1 : 0;
        this.nebulaAlpha = this.isUnlocked('nebula') ? 1 : 0;
        this.cymaticsAlpha = this.isUnlocked('cymatics') ? 1 : 0;
        this.singularityAlpha = this.isUnlocked('singularity') ? 1 : 0;
        this.convergenceAlpha = this.isUnlocked('convergence') ? 1 : 0;
        if (this.isUnlocked('rain')) this.rainIntensity = 0.2;

        if (this.hasClicked || this.lifetimeEssence > 0) {
            this.hintText.classList.add('hidden');
        }

        this.updateDisplay();
        this.updateProgressBar();
        this._bindEvents();

        this.lastFrameTime = performance.now();
        this.lastTickTime = Date.now();
        this.saveInterval = setInterval(() => this.saveProgress(), 15000);
        requestAnimationFrame((t) => this.loop(t));
    }

    _bindEvents() {
        window.addEventListener('resize', () => this.resize());

        this.orb.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            this.audio.init();
            this.handleOrbTap(e.clientX, e.clientY);
        });

        window.addEventListener('keydown', (e) => {
            if (e.repeat) return;
            if (e.code === 'Space' && e.target === document.body) {
                e.preventDefault();
                this.audio.init();
                this.handleOrbTap(this.width / 2, this.height / 2);
            }
        });
        this.orb.addEventListener('keydown', (e) => {
            if (e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                this.audio.init();
                this.handleOrbTap(this.width / 2, this.height / 2);
            }
        });

        window.addEventListener('pointermove', (e) => {
            this.pointer.x = e.clientX;
            this.pointer.y = e.clientY;
            this.pointer.nx = (e.clientX - this.width / 2) / Math.max(1, this.width / 2);
            this.pointer.ny = (e.clientY - this.height / 2) / Math.max(1, this.height / 2);
            this.pointer.active = true;

            const now = performance.now();
            if (now - this.lastRibbonPoint >= 16) {
                this.lastRibbonPoint = now;
                this.ribbon.push({ x: e.clientX, y: e.clientY, life: 0, maxLife: 0.48 });
                if (this.ribbon.length > 26) this.ribbon.shift();
            }

            const overComet = this._findCometAt(e.clientX, e.clientY) !== -1;
            this.canvas.classList.toggle('comet-hover', overComet);
        }, { passive: true });

        window.addEventListener('pointerleave', () => {
            this.pointer.active = false;
        });

        this.canvas.addEventListener('pointerdown', (e) => {
            this.audio.init();
            const idx = this._findCometAt(e.clientX, e.clientY);
            if (idx !== -1) {
                this._catchComet(idx, e.clientX, e.clientY);
            }
        });

        this.soundToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            this.audio.init();
            this.audio.setEnabled(!this.audio.enabled);
            this._syncSoundUI();
            this.saveProgress();
        });

        this.resetBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.resetBtn.classList.contains('confirm')) {
                this._resetProgress();
            } else {
                this.resetBtn.classList.add('confirm');
                this.resetBtn.title = 'Click again to reset';
                this.showToast('Tap reset again to begin anew.', 3500);
                clearTimeout(this.resetConfirmTimer);
                this.resetConfirmTimer = setTimeout(() => {
                    this.resetBtn.classList.remove('confirm');
                    this.resetBtn.title = 'Reset progress';
                }, 3500);
            }
        });

        window.addEventListener('beforeunload', () => this.saveProgress());
    }

    resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = Math.floor(this.width * this.dpr);
        this.canvas.height = Math.floor(this.height * this.dpr);
        this.canvas.style.width = `${this.width}px`;
        this.canvas.style.height = `${this.height}px`;
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this._seedStars();
        this._seedNebula();
        this._seedMountains();
        this._seedGrass();
        this.moonTrails = [[], []];
    }

    getHorizonY() {
        return this.height * 0.81;
    }

    getOrbRadius() {
        return this.width <= 600 ? 59 : 68;
    }

    isUnlocked(id) {
        const m = this.milestones.find((item) => item.id === id);
        return Boolean(m && m.unlocked);
    }

    getUnlockedCount() {
        return this.milestones.reduce((n, m) => n + (m.unlocked ? 1 : 0), 0);
    }

    getMultiplier() {
        if (this.resonance >= 82) return 5;
        if (this.resonance >= 58) return 3;
        if (this.resonance >= 32) return 2;
        return 1;
    }

    getCurrentPalette() {
        const unlocked = this.milestones.filter((m) => m.unlocked);
        const base = unlocked.length === 0
            ? { center: [20, 14, 48], edge: [5, 5, 17], accent: [168, 128, 255] }
            : unlocked[unlocked.length - 1].palette;

        // Anticipation shimmer: subtly blend toward the next milestone past 75%
        const next = this.milestones.find((m) => !m.unlocked);
        if (!next) return base;
        const idx = this.milestones.indexOf(next);
        const prevT = idx === 0 ? 0 : this.milestones[idx - 1].threshold;
        const progress = clamp((this.lifetimeEssence - prevT) / Math.max(1, next.threshold - prevT), 0, 1);
        if (progress > 0.72) {
            const blend = ((progress - 0.72) / 0.28) * 0.36;
            return {
                center: lerpColor(base.center, next.palette.center, blend),
                edge: lerpColor(base.edge, next.palette.edge, blend),
                accent: lerpColor(base.accent, next.palette.accent, blend)
            };
        }
        return base;
    }

    /* ----------------------------------------------------------
       Interaction, Harmonic Flow & Surges
       ---------------------------------------------------------- */

    handleOrbTap(x, y) {
        if (!this.hasClicked) {
            this.hasClicked = true;
            this.hintText.classList.add('hidden');
        }

        const now = performance.now();
        this.clickTimestamps.push(now);
        while (this.clickTimestamps.length && now - this.clickTimestamps[0] > 2000) {
            this.clickTimestamps.shift();
        }
        this.cps = this.clickTimestamps.length / 2;

        // Harmonic Flow detection: calm rhythmic taps (0.14s–1.15s apart) build a streak
        const gap = this.lastTapWallTime > 0 ? (now - this.lastTapWallTime) / 1000 : 99;
        this.lastTapWallTime = now;
        const inFlow = gap >= 0.14 && gap <= 1.15;
        if (inFlow) {
            this.flowStreak++;
            this.flowPulse = 1;
        } else {
            this.flowStreak = 1;
        }
        const harmonicActive = this.flowStreak >= 5;

        // Resonance boost
        const boost = 10 + Math.min(8, this.cps * 1.1) + (harmonicActive ? 2 : 0);
        this.resonance = Math.min(100, this.resonance + boost);
        const resNorm = this.resonance / 100;

        // Reward grows with stage evolution, resonance multiplier, and subtle flow bonus
        const stageBonus = this.getUnlockedCount();
        const multiplier = this.getMultiplier();
        const flowBonus = harmonicActive ? Math.floor(1 + Math.min(6, this.flowStreak / 8)) : 0;
        const gain = (this.clickValue + Math.floor(stageBonus * 0.9) + flowBonus) * multiplier;

        this.addEssence(gain);

        // Pure luminous flash on the static orb — zero motion
        this.flash = Math.min(1, this.flash + 0.56 + resNorm * 0.44);

        const cx = this.width / 2;
        const cy = this.height / 2;
        const orbRadius = this.getOrbRadius();
        const pan = clamp((x - cx) / 140, -0.5, 0.5);
        this.audio.playTap(resNorm, pan, harmonicActive);

        // 1. Expanding crisp luminous ripple
        this.ripples.push({
            x: cx,
            y: cy,
            radius: orbRadius * 0.96,
            speed: 145 + resNorm * 255 + this.cps * 16,
            maxRadius: orbRadius + 145 + resNorm * 280,
            alpha: 0.48 + resNorm * 0.42,
            width: 1.2 + resNorm * 2.1,
            color: harmonicActive ? lerpColor(this.accent, [255, 226, 158], 0.4) : [...this.accent]
        });

        // 2. Signature Harmonic Cymatic wave (starts delicately right away, blossoms dramatically later!)
        const cymaticPetals = this.isUnlocked('convergence') ? 12
            : this.isUnlocked('cymatics') ? (resNorm > 0.65 ? 9 : 7)
            : resNorm > 0.7 ? 7
            : resNorm > 0.38 ? 5
            : 3;
        if (this.cymaticWaves.length < 10) {
            this.cymaticWaves.push({
                radius: orbRadius * 1.02,
                speed: 88 + resNorm * 130,
                maxRadius: orbRadius + 120 + resNorm * 210 + (this.cymaticsAlpha * 90),
                petals: cymaticPetals,
                amp: 4 + resNorm * 11 + this.cymaticsAlpha * 7,
                phase: Math.random() * Math.PI * 2,
                spin: (Math.random() > 0.5 ? 1 : -1) * (0.45 + resNorm * 0.9),
                alpha: 0.22 + resNorm * 0.35 + this.cymaticsAlpha * 0.25,
                color: [...this.accent],
                prism: harmonicActive || this.cymaticsAlpha > 0.2
            });
        }

        // 3. Sympathetic firefly glow pulse on tap!
        for (const f of this.fireflies) {
            const dist = Math.hypot(f.x - cx, f.y - cy);
            if (dist < 380 + resNorm * 240) {
                f.syncGlow = Math.min(1, f.syncGlow + (1 - dist / 640) * 0.95);
            }
        }

        // 4. Prismatic radiating click sparks
        const sparkCount = 4 + Math.floor(resNorm * 8) + Math.min(6, Math.floor(stageBonus / 1.5));
        for (let i = 0; i < sparkCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 75 + Math.random() * (165 + resNorm * 210);
            const useGold = harmonicActive && Math.random() > 0.45;
            this.sparks.push({
                x: cx + Math.cos(angle) * (orbRadius * 0.92),
                y: cy + Math.sin(angle) * (orbRadius * 0.92),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0,
                maxLife: 0.5 + Math.random() * 0.5,
                size: 1.3 + Math.random() * (1.6 + resNorm * 1.4),
                color: useGold ? [255, 228, 148] : Math.random() > 0.3 ? [...this.accent] : [255, 252, 240]
            });
        }

        // 5. Screen-wide luminous shockwave
        if (this.resonance > 48 || stageBonus >= 4) {
            this.shockwaves.push({
                radius: orbRadius,
                maxRadius: Math.hypot(this.width, this.height) * 0.65,
                alpha: 0.08 + resNorm * 0.16,
                color: [...this.accent]
            });
        }

        // 6. Floating +N text
        this.floaters.push({
            x: x + (Math.random() * 34 - 17),
            y: y - 16,
            vy: -48 - resNorm * 26,
            text: `+${gain}`,
            life: 0,
            maxLife: 0.85,
            size: multiplier >= 5 ? 19 : multiplier >= 2 ? 16 : 14,
            gold: multiplier >= 5 || harmonicActive
        });

        // 7. Every 25th rhythmic tap triggers a breathtaking Harmonic Surge!
        if (this.flowStreak > 0 && this.flowStreak % 25 === 0) {
            this._triggerHarmonicSurge();
        }

        this.scoreDisplay.classList.remove('score-bump');
        void this.scoreDisplay.offsetWidth;
        this.scoreDisplay.classList.add('score-bump');
    }

    _triggerHarmonicSurge() {
        const bonus = Math.max(40, Math.round(40 + this.autoIncome * 4 + this.flowStreak * 2));
        this.addEssence(bonus);
        this.flash = 1;
        this.audio.playSurge();

        this.shockwaves.push({
            radius: this.getOrbRadius(),
            maxRadius: Math.hypot(this.width, this.height) * 0.85,
            alpha: 0.34,
            color: [255, 224, 152]
        });

        // Luminous energy filaments sweeping across the sky
        this._spawnAwakeningFilaments(10, [255, 226, 156]);
        // Gift a mini meteor shower!
        this.spawnMeteorShower(3);

        this.floaters.push({
            x: this.width / 2,
            y: this.height / 2 - this.getOrbRadius() - 22,
            vy: -36,
            text: `Harmonic Surge +${bonus}`,
            life: 0,
            maxLife: 1.5,
            size: 18,
            gold: true
        });
    }

    _spawnAwakeningFilaments(count = 12, color = null) {
        const cx = this.width / 2;
        const cy = this.height / 2;
        const reach = Math.hypot(this.width, this.height) * 0.62;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
            const curve = (Math.random() - 0.5) * 180;
            this.filaments.push({
                x0: cx,
                y0: cy,
                cx: cx + Math.cos(angle) * reach * 0.45 - Math.sin(angle) * curve,
                cy: cy + Math.sin(angle) * reach * 0.45 + Math.cos(angle) * curve,
                x1: cx + Math.cos(angle) * reach,
                y1: cy + Math.sin(angle) * reach,
                life: 0,
                maxLife: 1.15 + Math.random() * 0.45,
                color: color ? [...color] : [...this.accent]
            });
        }
    }

    addEssence(amount) {
        this.essence += amount;
        this.lifetimeEssence += amount;
        this.checkMilestones();
    }

    checkMilestones() {
        for (const m of this.milestones) {
            if (!m.unlocked && this.lifetimeEssence >= m.threshold) {
                m.unlocked = true;
                this.autoIncome += m.income;
                this.updateStageName(m.name);
                this.audio.playMilestone();

                // Cinematic awakening event: full flash, sweeping shockwave, arcing filaments!
                this.flash = 1;
                this.shockwaves.push({
                    radius: this.getOrbRadius(),
                    maxRadius: Math.hypot(this.width, this.height) * 0.85,
                    alpha: 0.36,
                    color: [...m.palette.accent]
                });
                this._spawnAwakeningFilaments(14, m.palette.accent);

                if (m.id === 'firefly' && !this.autoNoticeShown) {
                    this.autoNoticeShown = true;
                    this.showToast(m.message, 8200);
                } else {
                    this.showToast(`${m.message} (+${m.income}/s)`, 6800);
                }

                // Rewarding bonus moments at key celestial unlocks
                if (m.id === 'aurora') this.spawnComet();
                if (m.id === 'starfield') this.spawnMeteorShower(4);
                if (m.id === 'convergence') this.spawnMeteorShower(6);

                this.saveProgress();
            }
        }
    }

    /* ----------------------------------------------------------
       Main Simulation Loop
       ---------------------------------------------------------- */

    loop(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        this.simTime += dt;

        // Real elapsed time for passive accumulation
        const wallNow = Date.now();
        const wallDt = (wallNow - this.lastTickTime) / 1000;
        if (wallDt >= 0.08) {
            if (this.autoIncome > 0) {
                this.addEssence(this.autoIncome * wallDt);
            }
            this.lastTickTime = wallNow;
            this.updateDisplay();
            this.updateProgressBar();
        }

        // Decay CPS & reset flow streak gracefully after pausing
        while (this.clickTimestamps.length && now - this.clickTimestamps[0] > 2000) {
            this.clickTimestamps.shift();
        }
        this.cps = this.clickTimestamps.length / 2;
        if (this.flowStreak > 0 && now - this.lastTapWallTime > 1550) {
            this.flowStreak = 0;
        }
        this.flowPulse = Math.max(0, this.flowPulse - dt * 2.2);

        // Smooth resonance decay
        const decayRate = this.resonance > 70 ? 10.5 : this.resonance > 30 ? 8 : 5.5;
        this.resonance = Math.max(0, this.resonance - decayRate * dt);
        this.displayResonance = lerp(this.displayResonance, this.resonance, Math.min(1, dt * 6));
        const resNorm = this.displayResonance / 100;

        this.flash = Math.max(0, this.flash - dt * 3.0);
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.1);

        // Smooth cohesive lighting interpolation
        const targetPal = this.getCurrentPalette();
        const resLift = resNorm * 32;
        const glowBoost = this.flash * 54 + this.lightningFlash * 72;
        const tCenter = [
            Math.min(255, targetPal.center[0] + resLift * 0.75 + glowBoost * 0.7),
            Math.min(255, targetPal.center[1] + resLift * 0.6 + glowBoost * 0.72),
            Math.min(255, targetPal.center[2] + resLift * 1.15 + glowBoost)
        ];
        const tEdge = [
            Math.min(255, targetPal.edge[0] + resLift * 0.16 + this.flash * 14 + this.lightningFlash * 36),
            Math.min(255, targetPal.edge[1] + resLift * 0.16 + this.flash * 14 + this.lightningFlash * 42),
            Math.min(255, targetPal.edge[2] + resLift * 0.28 + this.flash * 20 + this.lightningFlash * 60)
        ];
        const tAccent = resNorm > 0.72
            ? lerpColor(targetPal.accent, [255, 224, 168], (resNorm - 0.72) * 2.1)
            : targetPal.accent;

        const colorRate = Math.min(1, dt * 2.2);
        this.bgCenter = lerpColor(this.bgCenter, tCenter, colorRate);
        this.bgEdge = lerpColor(this.bgEdge, tEdge, colorRate);
        this.accent = lerpColor(this.accent, tAccent, colorRate);

        const r = this.accent[0] | 0;
        const g = this.accent[1] | 0;
        const b = this.accent[2] | 0;
        const accentKey = `${r},${g},${b}`;
        if (accentKey !== this.lastAccentKey) {
            this.lastAccentKey = accentKey;
            document.documentElement.style.setProperty('--accent-rgb', accentKey);
        }
        document.documentElement.style.setProperty('--flash', (this.flash * 0.62).toFixed(3));
        this.orbHalo.style.opacity = (0.58 + resNorm * 0.4 + this.flash * 0.35).toFixed(3);

        // Smooth internal glass light source parallax (orb button stays completely stationary)
        const targetLX = 34 + (this.pointer.active ? this.pointer.nx * 19 : Math.sin(this.simTime * 0.35) * 5);
        const targetLY = 30 + (this.pointer.active ? this.pointer.ny * 19 : Math.cos(this.simTime * 0.28) * 4);
        this.lightX = lerp(this.lightX, targetLX, Math.min(1, dt * 7));
        this.lightY = lerp(this.lightY, targetLY, Math.min(1, dt * 7));
        this.orb.style.background =
            `radial-gradient(circle at ${this.lightX.toFixed(1)}% ${this.lightY.toFixed(1)}%, ` +
            `rgba(255,255,255,0.98) 0%, rgba(236,228,255,0.92) 24%, ` +
            `rgba(${r},${g},${b},0.9) 62%, rgba(${(r * 0.22) | 0},${(g * 0.14) | 0},${(b * 0.48) | 0},0.95) 100%)`;

        // Ramp stage visual alphas gracefully
        this.horizonAlpha = lerp(this.horizonAlpha, this.isUnlocked('horizon') ? 1 : 0, Math.min(1, dt * 0.55));
        this.auroraAlpha = lerp(this.auroraAlpha, this.isUnlocked('aurora') ? 1 : 0, Math.min(1, dt * 0.55));
        this.starAlpha = lerp(this.starAlpha, this.isUnlocked('starfield') ? 1 : 0, Math.min(1, dt * 0.5));
        this.nebulaAlpha = lerp(this.nebulaAlpha, this.isUnlocked('nebula') ? 1 : 0, Math.min(1, dt * 0.42));
        this.cymaticsAlpha = lerp(this.cymaticsAlpha, this.isUnlocked('cymatics') ? 1 : 0, Math.min(1, dt * 0.5));
        this.singularityAlpha = lerp(this.singularityAlpha, this.isUnlocked('singularity') ? 1 : 0, Math.min(1, dt * 0.45));
        this.convergenceAlpha = lerp(this.convergenceAlpha, this.isUnlocked('convergence') ? 1 : 0, Math.min(1, dt * 0.4));

        // Dynamic drizzle -> rain -> cozy storm scaling smoothly with resonance & click speed
        if (this.isUnlocked('rain')) {
            const targetRain = clamp(0.15 + resNorm * 0.72 + Math.min(0.28, this.cps * 0.045), 0.15, 1.0);
            const rate = targetRain > this.rainIntensity ? 1.45 : 0.42;
            this.rainIntensity = lerp(this.rainIntensity, targetRain, Math.min(1, dt * rate));

            // Rare cozy distant sheet-lightning glow when storm peaks
            if (this.rainIntensity > 0.72 && this.simTime - this.lastThunderCheck > 9 && Math.random() < dt * 0.25) {
                this.lastThunderCheck = this.simTime;
                this.lightningFlash = 0.68;
                this.audio.playDistantThunder();
            }
        } else {
            this.rainIntensity = 0;
        }

        this.audio.updateAmbience(
            this.rainIntensity,
            this.getUnlockedCount() / this.milestones.length,
            resNorm
        );

        this._updateEntities(dt, resNorm);
        this._render(resNorm);

        requestAnimationFrame((t) => this.loop(t));
    }

    /* ----------------------------------------------------------
       Procedural World Generators
       ---------------------------------------------------------- */

    _seedStars() {
        const count = Math.min(185, Math.floor((this.width * this.height) / 8500));
        this.stars = [];
        for (let i = 0; i < count; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                r: 0.6 + Math.random() * 1.4,
                phase: Math.random() * Math.PI * 2,
                speed: 0.65 + Math.random() * 1.85,
                tint: Math.random() > 0.72 ? [196, 222, 255] : Math.random() > 0.86 ? [242, 228, 255] : [255, 255, 255]
            });
        }
    }

    _seedNebula() {
        this.nebulaClouds = [];
        for (let i = 0; i < 6; i++) {
            this.nebulaClouds.push({
                x: Math.random() * this.width,
                y: Math.random() * this.getHorizonY(),
                radius: Math.max(this.width, this.height) * (0.22 + Math.random() * 0.18),
                vx: (Math.random() - 0.5) * 6,
                vy: (Math.random() - 0.5) * 3.5,
                hueShift: i * 0.65,
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    _drawParadiseLandscape(ctx, w, h, resNorm) {
        const stages = this.getUnlockedCount();
        // Smooth transition from lush night hills into vivid heavenly paradise grasslands
        const paradise = clamp((stages - 4) / 8, 0.08, 1.0);
        // Cosmic ascent into an alien planet / galaxy sky at the highest tiers
        const cosmic = clamp((stages - 12) / 5, 0, 1);

        ctx.save();

        // 1. Soft drifting clouds across the upper sky
        const cloudAlpha = paradise * (1 - cosmic * 0.5) * 0.16;
        if (cloudAlpha > 0.01) {
            ctx.fillStyle = `rgba(235, 248, 255, ${cloudAlpha.toFixed(3)})`;
            for (let i = 0; i < 4; i++) {
                const cx = ((i * w * 0.32 + this.simTime * (5 + i * 1.4)) % (w + 340)) - 170;
                const cy = h * (0.14 + (i % 2) * 0.09);
                ctx.beginPath();
                ctx.ellipse(cx, cy, 110 + i * 18, 26 + (i % 2) * 8, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.ellipse(cx - 42, cy - 12, 58, 24, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.ellipse(cx + 38, cy - 10, 62, 22, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 2. Giant distant ringed planet rising softly behind the grasslands (cosmic ascent!)
        if (cosmic > 0.02) {
            const px = w * 0.76;
            const py = h * (0.36 - cosmic * 0.06);
            const pr = Math.min(w, h) * (0.11 + cosmic * 0.02);

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(-0.24);
            // Back ring arc
            ctx.strokeStyle = `rgba(220, 200, 255, ${(0.28 * cosmic).toFixed(3)})`;
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.ellipse(0, 0, pr * 1.95, pr * 0.34, 0, Math.PI, Math.PI * 2);
            ctx.stroke();

            // Planet body with atmospheric limb glow
            const pg = ctx.createRadialGradient(-pr * 0.32, -pr * 0.28, pr * 0.1, 0, 0, pr);
            pg.addColorStop(0, `rgba(232, 214, 255, ${(0.72 * cosmic).toFixed(3)})`);
            pg.addColorStop(0.55, `rgba(92, 64, 168, ${(0.68 * cosmic).toFixed(3)})`);
            pg.addColorStop(1, `rgba(18, 12, 46, ${(0.88 * cosmic).toFixed(3)})`);
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(0, 0, pr, 0, Math.PI * 2);
            ctx.fill();

            // Front ring arc
            ctx.strokeStyle = `rgba(235, 222, 255, ${(0.42 * cosmic).toFixed(3)})`;
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.ellipse(0, 0, pr * 1.95, pr * 0.34, 0, 0, Math.PI);
            ctx.stroke();
            ctx.restore();
        }

        // 3. Expansive rolling sunlit emerald grassland hills (inspired by stylized nature)
        const hills = [
            { yBase: h * (0.76 - paradise * 0.14), amp: 38, freq: 0.0021, phase: 0.4, top: [92, 196, 118], bot: [32, 92, 58], alpha: 0.42 * paradise },
            { yBase: h * (0.81 - paradise * 0.12), amp: 30, freq: 0.0028, phase: 2.0, top: [108, 214, 98], bot: [34, 108, 56], alpha: 0.62 * paradise },
            { yBase: h * (0.86 - paradise * 0.09), amp: 24, freq: 0.0036, phase: 3.7, top: [122, 226, 92], bot: [28, 96, 48], alpha: 0.8 * paradise }
        ];

        const hillPts = [];
        for (const hl of hills) {
            const topCol = lerpColor(hl.top, this.accent, cosmic * 0.32 + resNorm * 0.08);
            const botCol = lerpColor(hl.bot, [14, 22, 42], cosmic * 0.35 + (1 - paradise) * 0.5);
            const hg = ctx.createLinearGradient(0, hl.yBase - hl.amp, 0, h);
            hg.addColorStop(0, rgbStr(topCol, hl.alpha));
            hg.addColorStop(0.55, rgbStr(botCol, hl.alpha));
            hg.addColorStop(1, rgbStr([10, 26, 22], hl.alpha));
            ctx.fillStyle = hg;

            const pts = [];
            ctx.beginPath();
            ctx.moveTo(0, h);
            const steps = 32;
            for (let i = 0; i <= steps; i++) {
                const hx = (i / steps) * w;
                const hy = hl.yBase
                    - Math.sin(hx * hl.freq + hl.phase) * hl.amp
                    - Math.cos(hx * hl.freq * 1.8 - hl.phase) * (hl.amp * 0.3);
                pts.push({ x: hx, y: hy });
                ctx.lineTo(hx, hy);
            }
            hillPts.push(pts);
            ctx.lineTo(w, h);
            ctx.closePath();
            ctx.fill();
        }

        // 4. Stylized lush green & golden-autumn trees perched naturally on the hills
        if (paradise > 0.25) {
            const treePositions = [0.08, 0.14, 0.23, 0.72, 0.81, 0.89, 0.94];
            for (let i = 0; i < treePositions.length; i++) {
                const pts = hillPts[i % 2];
                if (!pts) continue;
                const idx = Math.floor(treePositions[i] * (pts.length - 1));
                const p = pts[idx];
                const scale = (0.72 + (i % 3) * 0.2) * clamp((paradise - 0.25) * 1.5, 0, 1);
                const sway = Math.sin(this.simTime * 0.8 + i) * 3.5;
                const golden = i === 2 || i === 5;
                const leafTop = golden ? [252, 206, 86] : [96, 212, 112];
                const leafBot = golden ? [196, 128, 38] : [32, 112, 62];
                const treeA = (0.68 + 0.25 * paradise) * (1 - cosmic * 0.22);

                // Slender trunk
                ctx.fillStyle = rgbStr([54, 44, 40], treeA);
                ctx.fillRect(p.x - 2.5 * scale, p.y - 26 * scale, 5 * scale, 30 * scale);

                // Soft multi-puff foliage crown
                const puffs = [
                    { dx: 0, dy: -36, r: 18 },
                    { dx: -11, dy: -28, r: 13 },
                    { dx: 11, dy: -28, r: 13 }
                ];
                for (const pf of puffs) {
                    const fx = p.x + pf.dx * scale + sway;
                    const fy = p.y + pf.dy * scale;
                    const fr = pf.r * scale;
                    const lg = ctx.createRadialGradient(fx - fr * 0.28, fy - fr * 0.28, fr * 0.1, fx, fy, fr);
                    lg.addColorStop(0, rgbStr(leafTop, treeA));
                    lg.addColorStop(1, rgbStr(leafBot, treeA));
                    ctx.fillStyle = lg;
                    ctx.beginPath();
                    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // 5. Wildflower accents along the sunlit foreground hill crest
        if (paradise > 0.3 && hillPts[2]) {
            const pts = hillPts[2];
            for (let i = 1; i < pts.length - 1; i++) {
                const p = pts[i];
                const fx = p.x + Math.sin(i * 7.3) * 14;
                const fy = p.y + 8 + Math.abs(Math.cos(i * 4.1)) * 18;
                const col = i % 3 === 0 ? [255, 224, 92] : i % 3 === 1 ? [210, 174, 255] : [255, 246, 232];
                ctx.fillStyle = rgbStr(col, 0.72 * paradise);
                ctx.beginPath();
                ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }

    _seedGrass() {
        const layers = [
            { depth: 0, count: Math.min(130, Math.floor(this.width / 10)), minH: 34, maxH: 76, width: 2.3 },
            { depth: 1, count: Math.min(155, Math.floor(this.width / 8.5)), minH: 44, maxH: 98, width: 2.9 },
            { depth: 2, count: Math.min(175, Math.floor(this.width / 7.5)), minH: 54, maxH: 128, width: 3.6 }
        ];
        this.grassBlades = [];
        for (const l of layers) {
            for (let i = 0; i < l.count; i++) {
                const x = (i / Math.max(1, l.count - 1)) * this.width + (Math.random() - 0.5) * 16;
                this.grassBlades.push({
                    depth: l.depth,
                    x,
                    baseH: l.minH + Math.random() * (l.maxH - l.minH),
                    w: l.width * (0.75 + Math.random() * 0.55),
                    lean: (Math.random() - 0.5) * 30,
                    phase: Math.random() * Math.PI * 2,
                    speed: 0.7 + Math.random() * 0.9,
                    hasDew: Math.random() > 0.84,
                    hasBloom: l.depth >= 1 && Math.random() > 0.88,
                    hasPlume: l.depth === 2 && Math.random() > 0.91,
                    bloomColor: Math.random() > 0.55 ? [232, 214, 255] : Math.random() > 0.5 ? [255, 244, 236] : [244, 198, 224],
                    order: Math.random()
                });
            }
        }
        // Rising heavenly pollen / spirit motes drifting softly upward from the garden
        this.gardenMotes = [];
        const moteCount = Math.min(34, Math.floor(this.width / 42));
        for (let i = 0; i < moteCount; i++) {
            this.gardenMotes.push({
                x: Math.random() * this.width,
                y: this.height - Math.random() * 160,
                vy: 10 + Math.random() * 16,
                drift: Math.random() * Math.PI * 2,
                size: 1.2 + Math.random() * 1.7,
                alpha: 0.3 + Math.random() * 0.45
            });
        }
    }

    _drawLivingGrass(ctx, w, h, resNorm) {
        const stages = this.getUnlockedCount();
        // Smooth organic growth from subtle sprouts early on to lush thriving meadow
        const growth = clamp(stages / 10 + (this.lifetimeEssence >= 20 ? 0.18 : 0), 0.15, 1.0);
        const windAmp = 1 + resNorm * 0.85;
        const px = this.pointer.x;
        const py = this.pointer.y;

        ctx.save();
        // Rolling atmospheric grassland hills receding into the distance
        const hillLayers = [
            { yOff: 92 * growth, amp: 24, freq: 0.0024, phase: 0.6, top: [24, 48, 56], bot: [8, 16, 26], alpha: 0.62 },
            { yOff: 62 * growth, amp: 18, freq: 0.0032, phase: 2.3, top: [20, 52, 52], bot: [7, 14, 22], alpha: 0.78 },
            { yOff: 34 * growth, amp: 12, freq: 0.0044, phase: 4.1, top: [18, 46, 44], bot: [5, 10, 18], alpha: 0.92 }
        ];
        for (const hl of hillLayers) {
            const topCol = lerpColor(hl.top, this.accent, 0.14 + resNorm * 0.12);
            const hg = ctx.createLinearGradient(0, h - hl.yOff - hl.amp, 0, h);
            hg.addColorStop(0, rgbStr(topCol, hl.alpha * growth));
            hg.addColorStop(1, rgbStr(hl.bot, Math.min(1, hl.alpha + 0.08) * growth));
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.moveTo(0, h);
            const steps = 28;
            for (let i = 0; i <= steps; i++) {
                const hx = (i / steps) * w;
                const hy = h - hl.yOff
                    - Math.sin(hx * hl.freq + hl.phase) * hl.amp
                    - Math.cos(hx * hl.freq * 1.9 - hl.phase) * (hl.amp * 0.35);
                ctx.lineTo(hx, hy);
            }
            ctx.lineTo(w, h);
            ctx.closePath();
            ctx.fill();
        }

        // Soft atmospheric ground shadow grounding the meadow
        const groundG = ctx.createLinearGradient(0, h - 135 * growth, 0, h);
        groundG.addColorStop(0, 'transparent');
        groundG.addColorStop(1, `rgba(4, 7, 16, ${(0.55 + growth * 0.35).toFixed(3)})`);
        ctx.fillStyle = groundG;
        ctx.fillRect(0, h - 135 * growth, w, 135 * growth);

        for (let d = 0; d < 3; d++) {
            const depthRatio = d / 2;
            const darkCol = d === 0 ? [8, 16, 26] : d === 1 ? [10, 24, 30] : [12, 32, 32];
            const tipCol = lerpColor(
                d === 0 ? [34, 62, 74] : d === 1 ? [46, 92, 84] : [64, 124, 98],
                this.accent,
                0.22 + resNorm * 0.25
            );

            for (const b of this.grassBlades) {
                if (b.depth !== d) continue;
                // Gradually sprout more blades as progress thrives
                if (b.order > growth + 0.18) continue;

                const hScale = clamp((growth + 0.18 - b.order) * 2.2, 0.25, 1);
                const bh = b.baseH * (0.45 + 0.72 * growth) * hScale;
                // Traveling wind gust wave sweeping naturally across the grasslands
                const windWave = Math.sin(this.simTime * 1.15 - b.x * 0.0045) * 10 * windAmp;
                const sway =
                    windWave +
                    Math.sin(this.simTime * b.speed * windAmp + b.phase + b.x * 0.008) *
                    (7 + depthRatio * 8) * windAmp;

                // Soft cursor brush interaction
                let push = 0;
                if (this.pointer.active && py > h - bh - 90) {
                    const dx = b.x - px;
                    if (Math.abs(dx) < 85) {
                        const falloff = 1 - Math.abs(dx) / 85;
                        push = (dx >= 0 ? 1 : -1) * falloff * 28;
                    }
                }

                const tipX = b.x + b.lean * 0.45 + sway + push;
                const tipY = h - bh;
                const ctrlX = b.x + (b.lean * 0.2 + sway * 0.45 + push * 0.4);
                const ctrlY = h - bh * 0.52;

                // Tapered organic curved blade (feels painterly & real, never a flat mesh)
                const g = ctx.createLinearGradient(b.x, h, tipX, tipY);
                g.addColorStop(0, rgbStr(darkCol, 0.92));
                g.addColorStop(0.65, rgbStr(lerpColor(darkCol, tipCol, 0.55), 0.85));
                g.addColorStop(1, rgbStr(tipCol, 0.88));

                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(b.x - b.w * 0.55, h + 2);
                ctx.quadraticCurveTo(ctrlX - b.w * 0.2, ctrlY, tipX, tipY);
                ctx.quadraticCurveTo(ctrlX + b.w * 0.2, ctrlY, b.x + b.w * 0.55, h + 2);
                ctx.closePath();
                ctx.fill();

                // Tiny shimmering dew drops at the tips of thriving foreground blades
                if (b.hasDew && growth > 0.45 && d === 2) {
                    const twinkle = 0.45 + 0.55 * Math.sin(this.simTime * 2.2 + b.phase);
                    ctx.fillStyle = rgbStr([228, 248, 245], 0.55 * twinkle * growth);
                    ctx.beginPath();
                    ctx.arc(tipX, tipY + 1, 1.35, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Graceful feathered silver reed plumes catching moonlight above the grass
                if (b.hasPlume && growth > 0.5) {
                    const pScale = clamp((growth - 0.5) / 0.4, 0, 1);
                    const pLen = 18 * pScale;
                    const pg = ctx.createLinearGradient(tipX, tipY, tipX + sway * 0.12, tipY - pLen);
                    pg.addColorStop(0, rgbStr([236, 240, 255], 0.7 * pScale));
                    pg.addColorStop(1, 'transparent');
                    ctx.strokeStyle = pg;
                    ctx.lineWidth = 3.2;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(tipX, tipY + 4);
                    ctx.lineTo(tipX + sway * 0.14, tipY - pLen);
                    ctx.stroke();
                }

                // Delicate moonlit wildflower blossoms opening as the garden prospers
                if (b.hasBloom && growth > 0.35) {
                    const bloomScale = clamp((growth - 0.35) / 0.45, 0, 1);
                    const r = (2.6 + d * 1.2) * bloomScale;
                    const glow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, r * 3.4);
                    glow.addColorStop(0, rgbStr(b.bloomColor, 0.45 * bloomScale));
                    glow.addColorStop(1, 'transparent');
                    ctx.fillStyle = glow;
                    ctx.beginPath();
                    ctx.arc(tipX, tipY, r * 3.4, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = rgbStr(b.bloomColor, 0.85 * bloomScale);
                    for (let p = 0; p < 5; p++) {
                        const pa = (p / 5) * Math.PI * 2 + this.simTime * 0.15 + b.phase;
                        ctx.beginPath();
                        ctx.arc(tipX + Math.cos(pa) * r * 0.75, tipY + Math.sin(pa) * r * 0.75, r * 0.52, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.fillStyle = rgbStr([255, 248, 214], 0.92 * bloomScale);
                    ctx.beginPath();
                    ctx.arc(tipX, tipY, r * 0.38, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Soft moonlit mist hovering along the garden floor
        if (growth > 0.3) {
            const mistG = ctx.createLinearGradient(0, h - 72 * growth, 0, h);
            mistG.addColorStop(0, 'transparent');
            mistG.addColorStop(0.55, rgbStr(this.accent, 0.06 * growth));
            mistG.addColorStop(1, 'transparent');
            ctx.fillStyle = mistG;
            ctx.fillRect(0, h - 72 * growth, w, 72 * growth);
        }

        // Rising heavenly pollen / spirit motes drifting peacefully upward
        if (this.gardenMotes && growth > 0.35) {
            ctx.globalCompositeOperation = 'lighter';
            for (const m of this.gardenMotes) {
                const my = h - ((this.simTime * m.vy + m.drift * 40) % (180 + growth * 120));
                const mx = m.x + Math.sin(this.simTime * 0.9 + m.drift) * 22;
                const heightFade = clamp((h - my) / 40, 0, 1) * clamp((my - (h - 260)) / 90, 0, 1);
                const a = m.alpha * heightFade * clamp((growth - 0.35) * 1.6, 0, 1);
                if (a <= 0.01) continue;
                const mg = ctx.createRadialGradient(mx, my, 0, mx, my, m.size * 3.8);
                mg.addColorStop(0, rgbStr([248, 242, 255], a));
                mg.addColorStop(1, 'transparent');
                ctx.fillStyle = mg;
                ctx.beginPath();
                ctx.arc(mx, my, m.size * 3.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    _seedMountains() {
        // Two serene distant ridge silhouettes sitting cleanly along the horizon water line
        this.mountains = [0, 1].map((layer) => {
            const pts = [];
            const steps = 36;
            const maxH = layer === 0 ? this.height * 0.13 : this.height * 0.085;
            const seed = layer === 0 ? 1.3 : 4.1;
            for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const edgeFade = Math.sin(t * Math.PI); // Gently lower near edges, atmospheric valley center
                const valley = 0.58 + 0.42 * Math.pow(Math.abs(t - 0.5) * 2, 1.35);
                const ridge =
                    0.5 +
                    0.28 * Math.sin(t * 7.2 + seed) +
                    0.16 * Math.sin(t * 15.6 + seed * 2.1) +
                    0.08 * Math.cos(t * 27.4 - seed);
                pts.push({ x: t * this.width, h: maxH * ridge * valley * (0.35 + 0.65 * edgeFade) });
            }
            return { layer, pts };
        });
    }

    _spawnFirefly() {
        const angle = Math.random() * Math.PI * 2;
        this.fireflies.push({
            x: Math.random() * this.width,
            y: Math.random() * (this.horizonAlpha > 0.2 ? this.getHorizonY() * 0.96 : this.height),
            vx: Math.cos(angle) * 14,
            vy: Math.sin(angle) * 14,
            angle,
            wanderPhase: Math.random() * Math.PI * 2,
            life: 0,
            maxLife: 7.5 + Math.random() * 8,
            size: 1.8 + Math.random() * 1.9,
            warm: Math.random() > 0.32,
            syncGlow: 0,
            trail: []
        });
    }

    spawnComet(override = {}) {
        const leftToRight = override.leftToRight ?? (Math.random() > 0.35);
        const speed = override.speed ?? (290 + Math.random() * 140);
        const angleDeg = override.angleDeg ?? (leftToRight ? 22 + Math.random() * 24 : 134 + Math.random() * 24);
        const angle = (angleDeg * Math.PI) / 180;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;

        const startX = override.startX ?? (leftToRight
            ? -80 + Math.random() * (this.width * 0.5)
            : this.width * 0.5 + Math.random() * (this.width * 0.5) + 80);
        const startY = override.startY ?? (-60 + Math.random() * (this.height * 0.22));

        this.comets.push({
            x: startX,
            y: startY,
            vx,
            vy,
            dirX: Math.cos(angle),
            dirY: Math.sin(angle),
            length: 120 + Math.random() * 85,
            life: 0,
            maxLife: 6.5,
            prismatic: Boolean(override.prismatic)
        });
    }

    spawnMeteorShower(count = 4) {
        const leftToRight = Math.random() > 0.5;
        const baseAngle = leftToRight ? 28 : 152;
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                this.spawnComet({
                    leftToRight,
                    angleDeg: baseAngle + (Math.random() - 0.5) * 6,
                    speed: 330 + Math.random() * 110,
                    prismatic: true
                });
            }, i * 320);
        }
    }

    _findCometAt(x, y) {
        for (let i = this.comets.length - 1; i >= 0; i--) {
            const c = this.comets[i];
            if ((x - c.x) ** 2 + (y - c.y) ** 2 <= 46 * 46) return i;
            const midX = c.x - c.dirX * 38;
            const midY = c.y - c.dirY * 38;
            if ((x - midX) ** 2 + (y - midY) ** 2 <= 36 * 36) return i;
        }
        return -1;
    }

    _catchComet(index, x, y) {
        const c = this.comets[index];
        this.comets.splice(index, 1);

        const bonus = Math.max(55, Math.round(55 + this.autoIncome * 6.5));
        this.addEssence(bonus);
        this.resonance = Math.min(100, this.resonance + 28);
        this.flash = Math.min(1, this.flash + 0.72);
        this.audio.playCometCatch();

        this.shockwaves.push({
            radius: 22,
            maxRadius: Math.hypot(this.width, this.height) * 0.52,
            alpha: 0.24,
            color: [255, 224, 138]
        });

        // Golden shatter sparks
        for (let i = 0; i < 20; i++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 65 + Math.random() * 210;
            this.sparks.push({
                x: c.x,
                y: c.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: 0,
                maxLife: 0.55 + Math.random() * 0.45,
                size: 1.5 + Math.random() * 2.2,
                color: Math.random() > 0.3 ? [255, 224, 135] : [255, 255, 255]
            });
        }

        // Homing stardust orbs curving gracefully INTO the central orb!
        for (let i = 0; i < 7; i++) {
            const a = Math.random() * Math.PI * 2;
            this.homingOrbs.push({
                x: c.x,
                y: c.y,
                vx: Math.cos(a) * (120 + Math.random() * 110),
                vy: Math.sin(a) * (120 + Math.random() * 110),
                trail: [],
                color: i % 2 === 0 ? [255, 228, 148] : [...this.accent]
            });
        }

        this.floaters.push({
            x,
            y: y - 14,
            vy: -54,
            text: `+${bonus} Stardust`,
            life: 0,
            maxLife: 1.4,
            size: 19,
            gold: true
        });
    }

    /* ----------------------------------------------------------
       Entity Physics Updates
       ---------------------------------------------------------- */

    _updateEntities(dt, resNorm) {
        const horizonY = this.getHorizonY();
        const cx = this.width / 2;
        const cy = this.height / 2;

        // 1. Fireflies (smooth curved drift, ember trails, sympathetic glow)
        if (this.isUnlocked('firefly')) {
            const desired = Math.min(30, 12 + Math.floor(this.getUnlockedCount() * 2 + resNorm * 6));
            if (this.fireflies.length < desired && Math.random() < dt * 2.6) {
                this._spawnFirefly();
            }
        }
        for (let i = this.fireflies.length - 1; i >= 0; i--) {
            const f = this.fireflies[i];
            f.life += dt;
            if (f.life >= f.maxLife) {
                this.fireflies.splice(i, 1);
                continue;
            }
            f.syncGlow = Math.max(0, f.syncGlow - dt * 1.4);
            f.wanderPhase += dt * 1.35;
            f.angle += Math.sin(f.wanderPhase) * dt * 1.4;
            const speed = 13 + resNorm * 14 + f.syncGlow * 12;
            f.vx = lerp(f.vx, Math.cos(f.angle) * speed, dt * 2.2);
            f.vy = lerp(f.vy, Math.sin(f.angle) * speed, dt * 2.2);

            if (this.pointer.active) {
                const dx = f.x - this.pointer.x;
                const dy = f.y - this.pointer.y;
                const d2 = dx * dx + dy * dy;
                if (d2 > 4 && d2 < 125 * 125) {
                    const d = Math.sqrt(d2);
                    const push = (1 - d / 125) * 34;
                    f.vx += (dx / d) * push * dt;
                    f.vy += (dy / d) * push * dt;
                }
            }

            f.x += f.vx * dt;
            f.y += f.vy * dt;

            // Keep soft drifting wake
            if (Math.random() < dt * 16) {
                f.trail.push({ x: f.x, y: f.y });
                if (f.trail.length > 7) f.trail.shift();
            }

            if (f.x < -40) { f.x = this.width + 30; f.trail = []; }
            if (f.x > this.width + 40) { f.x = -30; f.trail = []; }
            if (f.y < -40) { f.y = horizonY - 10; f.trail = []; }
            if (this.horizonAlpha > 0.25 && f.y > horizonY - 6) {
                f.vy -= 42 * dt;
            } else if (f.y > this.height + 40) {
                f.y = -30;
                f.trail = [];
            }
        }

        // 2. Dynamic Drizzle -> Rain -> Cozy Storm landing accurately on the horizon water!
        if (this.rainIntensity > 0.01) {
            const dropsPerSec = 5 + this.rainIntensity * 76;
            let toSpawn = dropsPerSec * dt;
            while (toSpawn > 1 || (toSpawn > 0 && Math.random() < toSpawn)) {
                toSpawn -= 1;
                if (this.rainDrops.length < 190) {
                    const depth = 0.45 + Math.random() * 0.78;
                    const speed = (340 + this.rainIntensity * 460) * depth;
                    const angle = (79 - this.rainIntensity * 9) * (Math.PI / 180);
                    const golden = this.isUnlocked('convergence') && Math.random() < 0.22;
                    this.rainDrops.push({
                        x: Math.random() * (this.width + 220) - 80,
                        y: -60 - Math.random() * 80,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        length: (18 + this.rainIntensity * 36) * depth,
                        alpha: (0.14 + this.rainIntensity * 0.34) * depth,
                        depth,
                        golden,
                        impactY: this.horizonAlpha > 0.1
                            ? horizonY + Math.pow(Math.random(), 1.3) * (this.height - horizonY)
                            : this.height + 30
                    });
                }
            }
        }
        for (let i = this.rainDrops.length - 1; i >= 0; i--) {
            const d = this.rainDrops[i];
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            if (d.y >= d.impactY) {
                if (this.horizonAlpha > 0.15 && this.waterRipples.length < 40 && Math.random() < 0.28 + this.rainIntensity * 0.36) {
                    const depthFactor = clamp((d.impactY - horizonY) / Math.max(1, this.height - horizonY), 0, 1);
                    this.waterRipples.push({
                        x: clamp(d.x, 12, this.width - 12),
                        y: d.impactY,
                        rx: 2,
                        maxRx: (10 + depthFactor * 26) * (0.85 + this.rainIntensity * 0.45),
                        life: 0,
                        maxLife: 0.72 + Math.random() * 0.4,
                        alpha: (0.18 + this.rainIntensity * 0.24) * (0.55 + depthFactor * 0.45),
                        golden: d.golden
                    });
                    // Tiny splash crown mist on near raindrops
                    if (depthFactor > 0.25 && this.splashMist.length < 50 && Math.random() < 0.45) {
                        for (let s = 0; s < 2; s++) {
                            this.splashMist.push({
                                x: d.x,
                                y: d.impactY,
                                vx: (Math.random() - 0.5) * 44,
                                vy: -(28 + Math.random() * 44) * (0.6 + this.rainIntensity * 0.5),
                                life: 0,
                                maxLife: 0.32 + Math.random() * 0.2
                            });
                        }
                    }
                }
                this.rainDrops.splice(i, 1);
            }
        }
        for (let i = this.waterRipples.length - 1; i >= 0; i--) {
            const wr = this.waterRipples[i];
            wr.life += dt;
            wr.rx = lerp(2, wr.maxRx, wr.life / wr.maxLife);
            if (wr.life >= wr.maxLife) this.waterRipples.splice(i, 1);
        }
        for (let i = this.splashMist.length - 1; i >= 0; i--) {
            const sm = this.splashMist[i];
            sm.life += dt;
            sm.vy += 170 * dt;
            sm.x += sm.vx * dt;
            sm.y += sm.vy * dt;
            if (sm.life >= sm.maxLife) this.splashMist.splice(i, 1);
        }

        // 3. Orbiting moons
        if (this.isUnlocked('satellite')) {
            const orbSpeed = 0.44 + resNorm * 0.34;
            this.moonAngles[0] += orbSpeed * dt;
            this.moonAngles[1] -= orbSpeed * 0.68 * dt;
        }

        // 4. Nebula drift
        for (const n of this.nebulaClouds) {
            n.x += n.vx * dt;
            n.y += n.vy * dt;
            if (n.x < -n.radius) n.x = this.width + n.radius;
            if (n.x > this.width + n.radius) n.x = -n.radius;
            if (n.y < -n.radius) n.y = horizonY + n.radius * 0.5;
            if (n.y > horizonY + n.radius * 0.5) n.y = -n.radius;
        }

        // 5. Singularity gentle harmonic pulse
        if (this.isUnlocked('singularity')) {
            this.harmonicPulseTimer += dt;
            const interval = this.isUnlocked('convergence') ? 2.6 : 4.2;
            if (this.harmonicPulseTimer >= interval) {
                this.harmonicPulseTimer = 0;
                this.cymaticWaves.push({
                    radius: this.getOrbRadius() * 1.05,
                    speed: 62,
                    maxRadius: Math.hypot(this.width, this.height) * 0.42,
                    petals: this.isUnlocked('convergence') ? 12 : 6,
                    amp: 6,
                    phase: this.simTime * 0.5,
                    spin: 0.25,
                    alpha: 0.24,
                    color: [...this.accent],
                    prism: true
                });
            }
        }

        // 6. Comets & rare meteor showers
        this.nextCometTimer -= dt;
        if (this.nextCometTimer <= 0 && this.comets.length < 3) {
            this.spawnComet();
            this.nextCometTimer = 22 + Math.random() * 18;
        }
        if (this.isUnlocked('starfield')) {
            this.nextShowerTimer -= dt;
            if (this.nextShowerTimer <= 0) {
                this.spawnMeteorShower(4 + Math.floor(Math.random() * 2));
                this.nextShowerTimer = 65 + Math.random() * 40;
            }
        }
        for (let i = this.comets.length - 1; i >= 0; i--) {
            const c = this.comets[i];
            c.life += dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            if (Math.random() < dt * 28) {
                this.sparks.push({
                    x: c.x - c.dirX * (4 + Math.random() * 26),
                    y: c.y - c.dirY * (4 + Math.random() * 26),
                    vx: (Math.random() - 0.5) * 18,
                    vy: (Math.random() - 0.5) * 18,
                    life: 0,
                    maxLife: 0.52 + Math.random() * 0.4,
                    size: 1 + Math.random() * 1.5,
                    color: c.prismatic && Math.random() > 0.5 ? [...this.accent] : [255, 228, 160]
                });
            }
            if (c.life >= c.maxLife || c.x < -240 || c.x > this.width + 240 || c.y > this.height + 240) {
                this.comets.splice(i, 1);
            }
        }

        // 7. Homing stardust orbs curving gracefully into the core
        for (let i = this.homingOrbs.length - 1; i >= 0; i--) {
            const h = this.homingOrbs[i];
            const dx = cx - h.x;
            const dy = cy - h.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 28) {
                this.flash = Math.min(1, this.flash + 0.14);
                this.homingOrbs.splice(i, 1);
                continue;
            }
            const pull = 780;
            h.vx += (dx / dist) * pull * dt;
            h.vy += (dy / dist) * pull * dt;
            h.vx *= 0.94;
            h.vy *= 0.94;
            h.x += h.vx * dt;
            h.y += h.vy * dt;
            h.trail.push({ x: h.x, y: h.y });
            if (h.trail.length > 10) h.trail.shift();
        }

        // 8. Cymatic waves, ripples, shockwaves, filaments, sparks, ribbon, floaters
        for (let i = this.cymaticWaves.length - 1; i >= 0; i--) {
            const w = this.cymaticWaves[i];
            w.radius += w.speed * dt;
            w.phase += w.spin * dt;
            if (w.radius >= w.maxRadius) this.cymaticWaves.splice(i, 1);
        }
        for (let i = this.ripples.length - 1; i >= 0; i--) {
            const r = this.ripples[i];
            r.radius += r.speed * dt;
            if (r.radius >= r.maxRadius) this.ripples.splice(i, 1);
        }
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            const s = this.shockwaves[i];
            s.radius += s.maxRadius * 2.05 * dt;
            if (s.radius >= s.maxRadius) this.shockwaves.splice(i, 1);
        }
        for (let i = this.filaments.length - 1; i >= 0; i--) {
            const fl = this.filaments[i];
            fl.life += dt;
            if (fl.life >= fl.maxLife) this.filaments.splice(i, 1);
        }
        for (let i = this.sparks.length - 1; i >= 0; i--) {
            const sp = this.sparks[i];
            sp.life += dt;
            sp.vx *= 0.955;
            sp.vy *= 0.955;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            if (sp.life >= sp.maxLife) this.sparks.splice(i, 1);
        }
        for (let i = this.ribbon.length - 1; i >= 0; i--) {
            this.ribbon[i].life += dt;
            if (this.ribbon[i].life >= this.ribbon[i].maxLife) this.ribbon.splice(i, 1);
        }
        for (let i = this.floaters.length - 1; i >= 0; i--) {
            const fl = this.floaters[i];
            fl.life += dt;
            fl.y += fl.vy * dt;
            fl.vy *= 0.95;
            if (fl.life >= fl.maxLife) this.floaters.splice(i, 1);
        }
    }

    /* ----------------------------------------------------------
       High-DPI Generative Renderer
       ---------------------------------------------------------- */

    _render(resNorm) {
        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;
        const cx = w / 2;
        const cy = h / 2;
        const orbRadius = this.getOrbRadius();
        const horizonY = this.getHorizonY();

        // 1. Cohesive sky gradient (fades transparent smoothly as paradise artworks awaken)
        const stages = this.getUnlockedCount();
        const grasslandsOpacity = clamp((stages - 3) / 6, 0, 0.9);
        const alienOpacity = clamp((stages - 10) / 5, 0, 0.94);
        const backdropStrength = Math.max(grasslandsOpacity, alienOpacity);
        if (this.bgGrasslands) {
            this.bgGrasslands.style.opacity = (grasslandsOpacity * (1 - alienOpacity * 0.9)).toFixed(3);
            const gx = -this.pointer.nx * 18 + Math.sin(this.simTime * 0.14) * 8;
            const gy = -this.pointer.ny * 10 + Math.cos(this.simTime * 0.11) * 5;
            const gScale = 1.08 + resNorm * 0.035;
            this.bgGrasslands.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0) scale(${gScale.toFixed(3)})`;
        }
        if (this.bgAlien) {
            this.bgAlien.style.opacity = alienOpacity.toFixed(3);
            const ax = -this.pointer.nx * 24 + Math.sin(this.simTime * 0.12) * 10;
            const ay = -this.pointer.ny * 14 + Math.cos(this.simTime * 0.09) * 6;
            const aScale = 1.09 + resNorm * 0.04;
            this.bgAlien.style.transform = `translate3d(${ax.toFixed(1)}px, ${ay.toFixed(1)}px, 0) scale(${aScale.toFixed(3)})`;
        }

        ctx.clearRect(0, 0, w, h);
        // When live 3D mode is active, keep the 2D canvas completely transparent so Three.js shines through!
        if (!document.body.classList.contains('mode-3d')) {
            const bgGrad = ctx.createRadialGradient(cx, cy, orbRadius * 0.4, cx, cy, Math.max(w, h) * 0.8);
            const skyAlpha = Math.max(0.06, 1 - backdropStrength * 0.94);
            bgGrad.addColorStop(0, rgbStr(this.bgCenter, skyAlpha));
            bgGrad.addColorStop(1, rgbStr(this.bgEdge, Math.max(0.1, 1 - backdropStrength * 0.88)));
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, w, h);
        }

        // 2. Volumetric Nebula Clouds
        if (this.nebulaAlpha > 0.01) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            for (const n of this.nebulaClouds) {
                const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius);
                const pulse = 0.78 + 0.22 * Math.sin(this.simTime * 0.35 + n.phase);
                const c = lerpColor(this.accent, [112, 86, 232], (Math.sin(n.hueShift + this.simTime * 0.1) + 1) * 0.5);
                grad.addColorStop(0, rgbStr(c, 0.14 * this.nebulaAlpha * pulse * (1 + resNorm * 0.4)));
                grad.addColorStop(0.55, rgbStr(c, 0.045 * this.nebulaAlpha));
                grad.addColorStop(1, 'transparent');
                ctx.fillStyle = grad;
                ctx.fillRect(n.x - n.radius, n.y - n.radius, n.radius * 2, n.radius * 2);
            }
            ctx.restore();
        }

        // 3. Full-bleed twinkling Starlight & Cursor Constellations
        if (this.starAlpha > 0.01) {
            this._drawStars(ctx, resNorm);
        }

        // 4. Dreamy soft Aurora Borealis ribbons
        if (this.auroraAlpha > 0.01) {
            this._drawAurora(ctx, resNorm, horizonY);
        }

        // 5. Shockwaves (silky radial light pulse)
        for (const s of this.shockwaves) {
            const p = s.radius / s.maxRadius;
            const alpha = s.alpha * (1 - p);
            const g = ctx.createRadialGradient(cx, cy, Math.max(0, s.radius - 50), cx, cy, s.radius + 14);
            g.addColorStop(0, 'transparent');
            g.addColorStop(0.65, rgbStr(s.color || this.accent, alpha));
            g.addColorStop(1, 'transparent');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, s.radius + 14, 0, Math.PI * 2);
            ctx.fill();
        }

        // 10. Horizon water splash ripples & mist crown droplets
        for (const wr of this.waterRipples) {
            const p = wr.life / wr.maxLife;
            const col = wr.golden ? [255, 226, 152] : [188, 226, 255];
            ctx.strokeStyle = rgbStr(col, wr.alpha * (1 - p) * this.horizonAlpha);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(wr.x, wr.y, wr.rx, wr.rx * 0.25, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = rgbStr([210, 236, 255], 0.55 * this.horizonAlpha);
        for (const sm of this.splashMist) {
            const a = 1 - sm.life / sm.maxLife;
            ctx.globalAlpha = a * 0.6;
            ctx.beginPath();
            ctx.arc(sm.x, sm.y, 1.2 * a, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 11. Dynamic Drizzle / Rain streaks
        if (this.rainDrops.length > 0) {
            ctx.save();
            ctx.lineCap = 'round';
            for (const d of this.rainDrops) {
                const len = Math.hypot(d.vx, d.vy);
                const ux = d.vx / len;
                const uy = d.vy / len;
                const x2 = d.x - ux * d.length;
                const y2 = d.y - uy * d.length;
                const rg = ctx.createLinearGradient(d.x, d.y, x2, y2);
                const c = d.golden ? [255, 228, 152] : [196, 230, 255];
                rg.addColorStop(0, rgbStr(c, d.alpha));
                rg.addColorStop(1, 'transparent');
                ctx.strokeStyle = rg;
                ctx.lineWidth = d.depth > 0.9 ? 1.4 : 0.9;
                ctx.beginPath();
                ctx.moveTo(d.x, d.y);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 12. Back half of accretion rings & orbiting moons
        if (this.singularityAlpha > 0.01) {
            this._drawAccretionRing(ctx, cx, cy, orbRadius + 58, -0.26, this.singularityAlpha, false, resNorm);
        }
        if (this.convergenceAlpha > 0.01) {
            this._drawAccretionRing(ctx, cx, cy, orbRadius + 84, 0.34, this.convergenceAlpha * 0.85, false, resNorm);
        }
        if (this.isUnlocked('satellite')) {
            this._drawMoon(ctx, cx, cy, orbRadius, 0, false, resNorm);
            if (this.isUnlocked('singularity')) {
                this._drawMoon(ctx, cx, cy, orbRadius, 1, false, resNorm);
            }
        }

        // 13. Sacred Geometry Mandala & Cymatic Interference Waves
        this._drawSacredMandala(ctx, cx, cy, orbRadius, resNorm);
        this._drawCymaticWaves(ctx, cx, cy, orbRadius);

        // 14. Expanding orb click ripples
        for (const r of this.ripples) {
            const p = clamp((r.radius - orbRadius * 0.9) / Math.max(1, r.maxRadius - orbRadius * 0.9), 0, 1);
            ctx.strokeStyle = rgbStr(r.color, r.alpha * (1 - p) * (1 - p));
            ctx.lineWidth = r.width * (1 - p * 0.65);
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 15. Subtle breathing harmonic tick ring + glowing Resonance Arc around the static orb
        const breathe = 0.5 + 0.5 * Math.sin(this.simTime * Math.PI * 1.1);
        ctx.strokeStyle = rgbStr(this.accent, 0.07 + breathe * 0.08 + this.flowPulse * 0.18);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, orbRadius + 10 + breathe * 4, 0, Math.PI * 2);
        ctx.stroke();

        if (this.displayResonance > 1.5) {
            const start = -Math.PI / 2;
            const end = start + Math.PI * 2 * resNorm;
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = rgbStr(this.accent, 0.35 + resNorm * 0.6);
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(cx, cy, orbRadius + 11, start, end);
            ctx.stroke();
            // Tiny luminous glowing tip at the leading edge of the resonance arc
            const tx = cx + Math.cos(end) * (orbRadius + 11);
            const ty = cy + Math.sin(end) * (orbRadius + 11);
            const tipG = ctx.createRadialGradient(tx, ty, 0, tx, ty, 9);
            tipG.addColorStop(0, `rgba(255,255,255,${0.85 * Math.min(1, resNorm * 3)})`);
            tipG.addColorStop(1, 'transparent');
            ctx.fillStyle = tipG;
            ctx.beginPath();
            ctx.arc(tx, ty, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // 16. Front arc of accretion rings & orbiting moons
        if (this.singularityAlpha > 0.01) {
            this._drawAccretionRing(ctx, cx, cy, orbRadius + 58, -0.26, this.singularityAlpha, true, resNorm);
        }
        if (this.convergenceAlpha > 0.01) {
            this._drawAccretionRing(ctx, cx, cy, orbRadius + 84, 0.34, this.convergenceAlpha * 0.85, true, resNorm);
        }
        if (this.isUnlocked('satellite')) {
            this._drawMoon(ctx, cx, cy, orbRadius, 0, true, resNorm);
            if (this.isUnlocked('singularity')) {
                this._drawMoon(ctx, cx, cy, orbRadius, 1, true, resNorm);
            }
        }

        // 17. Sympathetic Fireflies with ember wakes
        if (this.fireflies.length > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const f of this.fireflies) {
                const env = Math.pow(Math.sin((f.life / f.maxLife) * Math.PI), 1.15);
                const pulse = 0.66 + 0.34 * Math.sin(this.simTime * 2.6 + f.wanderPhase);
                const a = Math.min(1, env * (pulse + f.syncGlow * 0.8));
                const col = f.warm ? [255, 240, 148] : [182, 255, 202];

                if (f.trail.length > 1) {
                    for (let i = 1; i < f.trail.length; i++) {
                        const ta = (i / f.trail.length) * a * 0.25;
                        ctx.strokeStyle = rgbStr(col, ta);
                        ctx.lineWidth = (i / f.trail.length) * f.size * 0.9;
                        ctx.beginPath();
                        ctx.moveTo(f.trail[i - 1].x, f.trail[i - 1].y);
                        ctx.lineTo(f.trail[i].x, f.trail[i].y);
                        ctx.stroke();
                    }
                }

                const haloR = f.size * (6.2 + f.syncGlow * 5.2);
                const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, haloR);
                g.addColorStop(0, rgbStr(col, 0.95 * a));
                g.addColorStop(0.28, rgbStr(col, 0.38 * a));
                g.addColorStop(1, 'transparent');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(f.x, f.y, haloR, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // 18. Vector-locked Comets & Meteor Showers
        for (const c of this.comets) {
            const fadeIn = Math.min(1, c.life / 0.42);
            const fadeOut = Math.min(1, (c.maxLife - c.life) / 0.65);
            const a = fadeIn * fadeOut;
            const tailX = c.x - c.dirX * c.length;
            const tailY = c.y - c.dirY * c.length;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const grad = ctx.createLinearGradient(c.x, c.y, tailX, tailY);
            grad.addColorStop(0, `rgba(255,255,255,${0.98 * a})`);
            grad.addColorStop(0.22, c.prismatic ? rgbStr(this.accent, 0.72 * a) : `rgba(255,222,135,${0.7 * a})`);
            grad.addColorStop(1, 'transparent');
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            const hg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 20);
            hg.addColorStop(0, `rgba(255,255,255,${a})`);
            hg.addColorStop(0.35, `rgba(255,225,145,${0.65 * a})`);
            hg.addColorStop(1, 'transparent');
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.arc(c.x, c.y, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // 18. Living organic meadow grass growing & thriving with progress
        if (this.getUnlockedCount() > 0 || this.lifetimeEssence >= 20) {
            this._drawLivingGrass(ctx, w, h, resNorm);
        }

        // 19. Homing stardust orbs curving into the core
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const hObj of this.homingOrbs) {
            if (hObj.trail.length > 1) {
                for (let i = 1; i < hObj.trail.length; i++) {
                    const ta = (i / hObj.trail.length) * 0.65;
                    ctx.strokeStyle = rgbStr(hObj.color, ta);
                    ctx.lineWidth = (i / hObj.trail.length) * 3.2;
                    ctx.beginPath();
                    ctx.moveTo(hObj.trail[i - 1].x, hObj.trail[i - 1].y);
                    ctx.lineTo(hObj.trail[i].x, hObj.trail[i].y);
                    ctx.stroke();
                }
            }
            const g = ctx.createRadialGradient(hObj.x, hObj.y, 0, hObj.x, hObj.y, 10);
            g.addColorStop(0, 'rgba(255,255,255,0.95)');
            g.addColorStop(1, 'transparent');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(hObj.x, hObj.y, 10, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // 20. Velocity-sensitive silk pointer ribbon
        if (this.ribbon.length > 2) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            for (let i = 1; i < this.ribbon.length; i++) {
                const p0 = this.ribbon[i - 1];
                const p1 = this.ribbon[i];
                const a = (1 - p1.life / p1.maxLife) * (i / this.ribbon.length) * (0.4 + resNorm * 0.35);
                ctx.strokeStyle = rgbStr(this.accent, a);
                ctx.lineWidth = (i / this.ribbon.length) * (2.6 + resNorm * 1.4);
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(p1.x, p1.y);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 21. Click sparks
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sp of this.sparks) {
            const a = 1 - sp.life / sp.maxLife;
            ctx.fillStyle = rgbStr(sp.color, a * 0.92);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // 22. Floating +N text
        for (const fl of this.floaters) {
            const p = fl.life / fl.maxLife;
            const a = Math.pow(1 - p, 1.3);
            ctx.save();
            ctx.font = `${fl.gold ? 500 : 300} ${fl.size}px Inter, -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = fl.gold
                ? `rgba(255, 232, 168, ${a})`
                : `rgba(248, 249, 255, ${a * 0.92})`;
            ctx.fillText(fl.text, fl.x, fl.y);
            ctx.restore();
        }
    }

    _drawGodRays(ctx, cx, cy, strength, resNorm) {
        const rays = 12;
        const maxLen = Math.max(this.width, this.height) * 0.72;
        const rot = this.simTime * (0.045 + resNorm * 0.05);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(cx, cy);
        ctx.rotate(rot);

        for (let i = 0; i < rays; i++) {
            const angle = (i / rays) * Math.PI * 2;
            const spread = 0.045 + 0.025 * Math.sin(this.simTime * 0.6 + i * 1.7);
            const alpha = (0.032 + 0.025 * Math.sin(this.simTime * 0.8 + i)) * strength;
            const g = ctx.createRadialGradient(0, 0, 52, 0, 0, maxLen);
            g.addColorStop(0, rgbStr(this.accent, alpha * 2.1));
            g.addColorStop(0.35, rgbStr(this.accent, alpha));
            g.addColorStop(1, 'transparent');

            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, maxLen, angle - spread, angle + spread);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }

    _drawSacredMandala(ctx, cx, cy, orbRadius, resNorm) {
        const stages = this.getUnlockedCount();
        const baseAlpha = 0.08 + Math.min(0.22, stages * 0.022) + resNorm * 0.22 + this.flash * 0.14;
        const petals = stages >= 8 ? 16 : stages >= 6 ? 12 : stages >= 3 ? 8 : 6;
        const outerR = orbRadius + 46 + resNorm * 26 + this.cymaticsAlpha * 28;
        const innerR = orbRadius + 24 + resNorm * 10;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalCompositeOperation = 'lighter';

        // Outer hairline precision ring with symmetrical ticks
        ctx.strokeStyle = rgbStr(this.accent, baseAlpha * 0.72);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();

        const ticks = petals * 2;
        const tickRot = this.simTime * 0.08;
        ctx.save();
        ctx.rotate(tickRot);
        for (let i = 0; i < ticks; i++) {
            const a = (i / ticks) * Math.PI * 2;
            const len = i % 2 === 0 ? 7 + resNorm * 4 : 3.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * (outerR - len), Math.sin(a) * (outerR - len));
            ctx.lineTo(Math.cos(a) * (outerR + len), Math.sin(a) * (outerR + len));
            ctx.stroke();
        }
        ctx.restore();

        // Symmetrical star polygon connecting every 2nd/3rd vertex
        const step = petals >= 12 ? 5 : 2;
        ctx.save();
        ctx.rotate(-this.simTime * (0.06 + resNorm * 0.09));
        ctx.strokeStyle = rgbStr([210, 200, 255], baseAlpha * 0.52);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        for (let i = 0; i <= petals; i++) {
            const a = ((i * step) % petals) * (Math.PI * 2 / petals);
            const r = innerR + (outerR - innerR) * 0.78;
            const x = Math.cos(a) * r;
            const y = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Counter-rotating cymatic rose curve (smooth harmonic symmetry)
        ctx.save();
        ctx.rotate(this.simTime * (0.1 + resNorm * 0.14));
        const amp = 7 + resNorm * 10 + this.cymaticsAlpha * 8;
        const roseSteps = 120;
        const drawRose = (col, phaseShift, lw, aScale) => {
            ctx.strokeStyle = rgbStr(col, baseAlpha * aScale);
            ctx.lineWidth = lw;
            ctx.beginPath();
            for (let i = 0; i <= roseSteps; i++) {
                const theta = (i / roseSteps) * Math.PI * 2;
                const r = (innerR + outerR) * 0.5 + Math.sin(theta * petals + this.simTime * 0.8 + phaseShift) * amp;
                const x = Math.cos(theta) * r;
                const y = Math.sin(theta) * r;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.stroke();
        };
        drawRose(this.accent, 0, 1.05, 0.95);
        drawRose([196, 224, 255], Math.PI / petals, 0.75, 0.55);
        ctx.restore();

        // Inner harmonic petal ring (delicate flower-of-life arcs hugging the orb)
        ctx.save();
        ctx.rotate(-this.simTime * 0.05);
        const flowerCount = petals >= 12 ? 12 : 6;
        const flowerDist = orbRadius + 16 + resNorm * 8;
        const flowerR = 14 + resNorm * 8 + this.cymaticsAlpha * 6;
        ctx.strokeStyle = rgbStr(this.accent, baseAlpha * 0.36);
        ctx.lineWidth = 0.65;
        for (let i = 0; i < flowerCount; i++) {
            const a = (i / flowerCount) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * flowerDist, Math.sin(a) * flowerDist, flowerR, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();

        // Outer torus-like orbital ellipse mesh (refined mathematical symmetry)
        const ellipseCount = stages >= 7 ? 6 : stages >= 4 ? 4 : 3;
        const meshRx = outerR + 34 + resNorm * 22;
        const meshRy = meshRx * (0.34 + 0.06 * Math.sin(this.simTime * 0.5));
        ctx.save();
        ctx.rotate(this.simTime * 0.035);
        ctx.strokeStyle = rgbStr([188, 176, 255], baseAlpha * 0.28);
        ctx.lineWidth = 0.6;
        for (let i = 0; i < ellipseCount; i++) {
            ctx.save();
            ctx.rotate((i / ellipseCount) * Math.PI);
            ctx.beginPath();
            ctx.ellipse(0, 0, meshRx, meshRy, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();

        // Harmonic radial filigree spokes pulsing in alternating phase
        ctx.save();
        ctx.rotate(this.simTime * 0.04);
        ctx.lineWidth = 0.5;
        for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2;
            const wave = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.simTime * 2.2 + i * 0.9));
            ctx.strokeStyle = rgbStr(this.accent, baseAlpha * 0.34 * wave);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
            ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
            ctx.stroke();
        }
        ctx.restore();

        // Outer constellation halo ring with counter-rotating diamond markers
        const haloR = outerR + 18 + resNorm * 12;
        ctx.save();
        ctx.rotate(-this.simTime * 0.032);
        ctx.strokeStyle = rgbStr([204, 194, 255], baseAlpha * 0.24);
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, 0, Math.PI * 2);
        ctx.stroke();
        const markerCount = petals >= 12 ? 8 : 4;
        for (let i = 0; i < markerCount; i++) {
            const a = (i / markerCount) * Math.PI * 2;
            const mx = Math.cos(a) * haloR;
            const my = Math.sin(a) * haloR;
            const d = 2.8 + resNorm * 1.4;
            ctx.fillStyle = rgbStr([236, 230, 255], baseAlpha * 0.9);
            ctx.beginPath();
            ctx.moveTo(mx, my - d);
            ctx.lineTo(mx + d, my);
            ctx.lineTo(mx, my + d);
            ctx.lineTo(mx - d, my);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();

        // Luminous symmetrical node dots around the outer ring
        ctx.save();
        ctx.rotate(tickRot);
        for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2;
            const x = Math.cos(a) * outerR;
            const y = Math.sin(a) * outerR;
            const pulse = 0.7 + 0.3 * Math.sin(this.simTime * 2.4 + i);
            const nodeR = 1.6 + resNorm * 1.4;
            ctx.fillStyle = rgbStr([244, 240, 255], baseAlpha * 1.35 * pulse);
            ctx.beginPath();
            ctx.arc(x, y, nodeR, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        ctx.restore();
    }

    _drawCymaticWaves(ctx, cx, cy, orbRadius) {
        if (this.cymaticWaves.length === 0) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (const cw of this.cymaticWaves) {
            const p = clamp((cw.radius - orbRadius * 0.95) / Math.max(1, cw.maxRadius - orbRadius * 0.95), 0, 1);
            const fade = Math.pow(1 - p, 1.35) * cw.alpha;
            const steps = 96;
            const amp = cw.amp * (1 - p * 0.35);

            const drawCurve = (color, offsetPhase, lineW, aScale) => {
                ctx.strokeStyle = rgbStr(color, fade * aScale);
                ctx.lineWidth = lineW;
                ctx.beginPath();
                for (let i = 0; i <= steps; i++) {
                    const theta = (i / steps) * Math.PI * 2;
                    const r = cw.radius + Math.sin(theta * cw.petals + cw.phase + offsetPhase) * amp;
                    const x = cx + Math.cos(theta) * r;
                    const y = cy + Math.sin(theta) * r;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.stroke();
            };

            drawCurve(cw.color, 0, 1.35 * (1 - p * 0.4), 1);
            if (cw.prism) {
                drawCurve([110, 232, 255], 0.25, 0.9, 0.52);
                drawCurve([255, 198, 138], -0.25, 0.85, 0.42);
            }
        }
        ctx.restore();
    }

    _drawMountains(ctx, horizonY, alpha, resNorm) {
        for (const m of this.mountains) {
            ctx.save();
            const isBack = m.layer === 0;
            const base = isBack ? [14, 16, 36] : [9, 10, 24];
            const lit = lerpColor(base, this.accent, (isBack ? 0.14 : 0.08) + this.lightningFlash * 0.4 + resNorm * 0.08);
            const g = ctx.createLinearGradient(0, horizonY - 110, 0, horizonY);
            g.addColorStop(0, rgbStr(lit, alpha * (isBack ? 0.72 : 0.86)));
            g.addColorStop(1, rgbStr(base, alpha * 0.92));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, horizonY);
            for (const p of m.pts) {
                ctx.lineTo(p.x, horizonY - p.h);
            }
            ctx.lineTo(this.width, horizonY);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }

    _drawHorizonWater(ctx, w, h, cx, horizonY, resNorm) {
        const waterH = h - horizonY;
        const a = this.horizonAlpha;

        ctx.save();
        // Base deep reflective water plane
        const wg = ctx.createLinearGradient(0, horizonY, 0, h);
        wg.addColorStop(0, rgbStr(lerpColor(this.bgCenter, this.accent, 0.12), 0.78 * a));
        wg.addColorStop(0.28, rgbStr(this.bgEdge, 0.9 * a));
        wg.addColorStop(1, rgbStr([3, 4, 12], 0.96 * a));
        ctx.fillStyle = wg;
        ctx.fillRect(0, horizonY, w, waterH);

        // Soft mirrored aurora sheen across the water surface
        if (this.auroraAlpha > 0.02) {
            const ag = ctx.createLinearGradient(0, horizonY, 0, horizonY + waterH * 0.85);
            ag.addColorStop(0, rgbStr([76, 232, 198], 0.16 * this.auroraAlpha * a * (1 + resNorm * 0.4)));
            ag.addColorStop(0.5, rgbStr(this.accent, 0.08 * this.auroraAlpha * a));
            ag.addColorStop(1, 'transparent');
            ctx.fillStyle = ag;
            ctx.fillRect(0, horizonY, w, waterH);
        }

        // Shimmering vertical orb reflection column on the water
        const colW = 140 + resNorm * 70 + this.flash * 40;
        const slices = 16;
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < slices; i++) {
            const t = i / slices;
            const y = horizonY + 3 + t * (waterH * 0.86);
            const sway = Math.sin(this.simTime * 1.9 + i * 0.75) * (6 + t * 14);
            const barW = colW * (1 - t * 0.52) * (0.75 + 0.25 * Math.sin(this.simTime * 2.4 + i));
            const alpha = (1 - t) * (0.14 + resNorm * 0.14 + this.flash * 0.18) * a;
            ctx.fillStyle = rgbStr(this.accent, alpha);
            ctx.fillRect(cx - barW / 2 + sway, y, barW, 2.2);
        }

        // Whisper-thin luminous horizon line
        const lineG = ctx.createLinearGradient(0, horizonY, w, horizonY);
        lineG.addColorStop(0, 'transparent');
        lineG.addColorStop(0.2, rgbStr(this.accent, 0.16 * a));
        lineG.addColorStop(0.5, rgbStr([240, 244, 255], (0.34 + this.flash * 0.22 + resNorm * 0.16) * a));
        lineG.addColorStop(0.8, rgbStr(this.accent, 0.16 * a));
        lineG.addColorStop(1, 'transparent');
        ctx.fillStyle = lineG;
        ctx.fillRect(0, horizonY - 0.5, w, 1.4);

        ctx.restore();
    }

    _drawStars(ctx, resNorm) {
        const px = this.pointer.x;
        const py = this.pointer.y;
        const nearStars = [];

        for (const s of this.stars) {
            const twinkle = 0.45 + 0.55 * Math.sin(this.simTime * s.speed + s.phase);
            const a = this.starAlpha * twinkle * (0.58 + resNorm * 0.4);
            ctx.fillStyle = rgbStr(s.tint, a);
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r * (0.85 + twinkle * 0.35), 0, Math.PI * 2);
            ctx.fill();

            if (this.pointer.active && (s.x - px) ** 2 + (s.y - py) ** 2 < 160 * 160) {
                nearStars.push(s);
            }
        }

        if (nearStars.length > 1) {
            ctx.save();
            ctx.lineWidth = 0.8;
            for (let i = 0; i < nearStars.length; i++) {
                for (let j = i + 1; j < nearStars.length; j++) {
                    const a = nearStars[i];
                    const b = nearStars[j];
                    const d = Math.hypot(a.x - b.x, a.y - b.y);
                    if (d < 120) {
                        ctx.strokeStyle = rgbStr([205, 228, 255], (1 - d / 120) * 0.28 * this.starAlpha);
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.stroke();
                    }
                }
            }
            ctx.restore();
        }
    }

    _drawAurora(ctx, resNorm, horizonY) {
        const w = this.width;
        const speedMult = 1 + resNorm * 1.15;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const ribbons = [
            { yBase: horizonY * 0.26, amp: 32, freq: 0.0028, speed: 0.42, height: horizonY * 0.34, colors: [[52, 240, 172], [72, 198, 255]], alpha: 0.22 },
            { yBase: horizonY * 0.35, amp: 40, freq: 0.0022, speed: -0.32, height: horizonY * 0.3, colors: [[142, 92, 255], [52, 238, 198]], alpha: 0.17 },
            { yBase: horizonY * 0.2, amp: 24, freq: 0.0036, speed: 0.54, height: horizonY * 0.24, colors: [[238, 96, 200], [88, 174, 255]], alpha: 0.13 }
        ];

        for (const rb of ribbons) {
            const steps = 28;
            const pts = [];
            for (let i = 0; i <= steps; i++) {
                const x = (i / steps) * w;
                const wave =
                    Math.sin(x * rb.freq + this.simTime * rb.speed * speedMult) * rb.amp +
                    Math.sin(x * rb.freq * 2.1 - this.simTime * rb.speed * 0.7 * speedMult) * (rb.amp * 0.4);
                pts.push({ x, y: rb.yBase + wave });
            }

            const grad = ctx.createLinearGradient(0, rb.yBase - rb.height * 0.85, 0, rb.yBase + rb.amp * 2.2);
            const intensity = rb.alpha * this.auroraAlpha * (0.85 + resNorm * 0.58 + this.lightningFlash * 0.35);
            grad.addColorStop(0, 'transparent');
            grad.addColorStop(0.55, rgbStr(rb.colors[0], intensity));
            grad.addColorStop(0.85, rgbStr(rb.colors[1], intensity * 0.72));
            grad.addColorStop(1, 'transparent');

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, rb.yBase + rb.amp * 2.6);
            for (const p of pts) ctx.lineTo(p.x, p.y);
            ctx.lineTo(w, rb.yBase + rb.amp * 2.6);
            ctx.lineTo(w, 0);
            ctx.lineTo(0, 0);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }

    _drawAccretionRing(ctx, cx, cy, radius, tilt, alpha, frontHalf, resNorm) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        ctx.globalCompositeOperation = 'lighter';

        const rx = radius;
        const ry = radius * 0.28;
        const start = frontHalf ? 0 : Math.PI;
        const end = frontHalf ? Math.PI : Math.PI * 2;

        // Soft glow under-stroke + crisp luminous filament (no shadowBlur cost)
        ctx.strokeStyle = rgbStr(this.accent, (0.18 + resNorm * 0.16) * alpha);
        ctx.lineWidth = frontHalf ? 8 : 5;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, start, end);
        ctx.stroke();

        ctx.strokeStyle = rgbStr([255, 244, 224], (0.34 + resNorm * 0.34) * alpha);
        ctx.lineWidth = frontHalf ? 2.1 : 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, start, end);
        ctx.stroke();

        ctx.restore();
    }

    _drawMoon(ctx, cx, cy, orbRadius, idx, frontHalf, resNorm) {
        const angle = this.moonAngles[idx];
        const isFront = Math.sin(angle) >= 0;
        if (isFront !== frontHalf) return;

        const tilt = idx === 0 ? -0.24 : 0.36;
        const rx = orbRadius + (idx === 0 ? 80 : 116);
        const ry = rx * (idx === 0 ? 0.3 : 0.25);
        const lx = Math.cos(angle) * rx;
        const ly = Math.sin(angle) * ry;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const mx = cx + lx * cosT - ly * sinT;
        const my = cy + lx * sinT + ly * cosT;

        const trail = this.moonTrails[idx];
        trail.push({ x: mx, y: my });
        if (trail.length > 28) trail.shift();

        ctx.save();
        if (trail.length > 1) {
            for (let i = 1; i < trail.length; i++) {
                ctx.strokeStyle = rgbStr(this.accent, (i / trail.length) * (0.2 + resNorm * 0.16));
                ctx.lineWidth = (idx === 0 ? 2.2 : 1.3) * (i / trail.length);
                ctx.beginPath();
                ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
                ctx.lineTo(trail[i].x, trail[i].y);
                ctx.stroke();
            }
        }

        const moonR = idx === 0 ? (isFront ? 7.2 : 5.6) : (isFront ? 4.4 : 3.5);
        const dist = Math.max(1, Math.hypot(cx - mx, cy - my));
        const toOrbX = (cx - mx) / dist;
        const toOrbY = (cy - my) / dist;

        // Soft halo behind moon
        const halo = ctx.createRadialGradient(mx, my, 0, mx, my, moonR * 3.1);
        halo.addColorStop(0, rgbStr(this.accent, 0.38));
        halo.addColorStop(1, 'transparent');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mx, my, moonR * 3.1, 0, Math.PI * 2);
        ctx.fill();

        const g = ctx.createRadialGradient(
            mx + toOrbX * moonR * 0.45,
            my + toOrbY * moonR * 0.45,
            moonR * 0.1,
            mx,
            my,
            moonR
        );
        g.addColorStop(0, '#f8faff');
        g.addColorStop(0.55, rgbStr(this.accent, 0.78));
        g.addColorStop(1, 'rgba(18, 20, 42, 0.94)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(mx, my, moonR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    /* ----------------------------------------------------------
       HUD & Toasts
       ---------------------------------------------------------- */

    updateDisplay() {
        const displayScore = Math.floor(this.essence).toLocaleString();
        this.scoreDisplay.textContent = displayScore;
        document.title = `${displayScore} — Zen Garden`;

        if (this.autoIncome > 0) {
            const formatted = this.autoIncome >= 10
                ? Math.round(this.autoIncome).toLocaleString()
                : this.autoIncome.toFixed(1);
            this.rateDisplay.textContent = `+${formatted} / s`;
            this.rateDisplay.classList.add('visible');
        } else {
            this.rateDisplay.textContent = '';
            this.rateDisplay.classList.remove('visible');
        }

        const mult = this.getMultiplier();
        if (mult > 1) {
            this.multiplierBadge.textContent = `${mult}×`;
            this.multiplierBadge.classList.add('visible');
        } else {
            this.multiplierBadge.classList.remove('visible');
        }

        if (this.flowStreak >= 5) {
            this.flowBadge.textContent = `✦ ${this.flowStreak}`;
            this.flowBadge.classList.add('visible');
        } else {
            this.flowBadge.classList.remove('visible');
        }
    }

    updateProgressBar() {
        const next = this.milestones.find((m) => !m.unlocked);
        if (!next) {
            this.progressTrack.classList.add('complete');
            this.progressFill.style.width = '100%';
            return;
        }
        this.progressTrack.classList.remove('complete');
        const idx = this.milestones.indexOf(next);
        const prevThreshold = idx === 0 ? 0 : this.milestones[idx - 1].threshold;
        const pct = clamp(
            ((this.lifetimeEssence - prevThreshold) / Math.max(1, next.threshold - prevThreshold)) * 100,
            0,
            100
        );
        this.progressFill.style.width = `${pct.toFixed(2)}%`;
    }

    updateStageName(name) {
        this.stageName.style.opacity = '0';
        setTimeout(() => {
            this.stageName.textContent = name;
            this.stageName.style.opacity = '1';
        }, 320);
    }

    showToast(message, durationMs = 6800) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        toast.style.setProperty('--toast-duration', `${durationMs}ms`);
        this.notificationArea.appendChild(toast);

        while (this.notificationArea.children.length > 2) {
            this.notificationArea.firstElementChild.remove();
        }
        setTimeout(() => toast.remove(), durationMs + 120);
    }

    _syncSoundUI() {
        this.soundToggle.setAttribute('aria-pressed', String(this.audio.enabled));
        this.iconSoundOn.hidden = !this.audio.enabled;
        this.iconSoundOff.hidden = this.audio.enabled;
    }

    /* ----------------------------------------------------------
       Persistence (with v6 & v5 migration)
       ---------------------------------------------------------- */

    saveProgress() {
        try {
            const data = {
                essence: this.essence,
                lifetime: this.lifetimeEssence,
                autoNoticeShown: this.autoNoticeShown,
                soundEnabled: this.audio.enabled,
                savedAt: Date.now(),
                milestones: this.milestones.map((m) => ({ id: m.id, unlocked: m.unlocked }))
            };
            localStorage.setItem('zenGardenSave_v7', JSON.stringify(data));
        } catch {
            // Storage unavailable; ignore safely.
        }
    }

    loadProgress() {
        try {
            const raw =
                localStorage.getItem('zenGardenSave_v7') ||
                localStorage.getItem('zenGardenSave_v6') ||
                localStorage.getItem('zenGardenDiffSave_v5');
            if (!raw) return;

            const data = JSON.parse(raw);
            this.essence = Number(data.essence) || 0;
            this.lifetimeEssence = Number(data.lifetime) || 0;
            this.autoNoticeShown = Boolean(data.autoNoticeShown);
            if (typeof data.soundEnabled === 'boolean') {
                this.audio.enabled = data.soundEnabled;
            }

            this.autoIncome = 0;
            if (Array.isArray(data.milestones)) {
                for (const savedM of data.milestones) {
                    const localM = this.milestones.find((m) => m.id === savedM.id);
                    if (localM && savedM.unlocked) {
                        localM.unlocked = true;
                        this.autoIncome += localM.income;
                    }
                }
            }
            for (const m of this.milestones) {
                if (!m.unlocked && this.lifetimeEssence >= m.threshold) {
                    m.unlocked = true;
                    this.autoIncome += m.income;
                }
            }

            const unlocked = this.milestones.filter((m) => m.unlocked);
            if (unlocked.length > 0) {
                this.stageName.textContent = unlocked[unlocked.length - 1].name;
            }

            if (this.autoIncome > 0 && data.savedAt) {
                const elapsedSec = Math.min(7200, Math.max(0, (Date.now() - data.savedAt) / 1000));
                if (elapsedSec > 25) {
                    const gained = Math.floor(this.autoIncome * elapsedSec * 0.5);
                    if (gained > 0) {
                        this.essence += gained;
                        this.lifetimeEssence += gained;
                        setTimeout(() => {
                            this.showToast(`While away, +${gained.toLocaleString()} Essence gathered.`, 6800);
                        }, 600);
                    }
                }
            }
        } catch {
            // Corrupted save; start clean silently.
        }
    }

    _resetProgress() {
        clearTimeout(this.resetConfirmTimer);
        this.resetBtn.classList.remove('confirm');
        this.resetBtn.title = 'Reset progress';

        this.essence = 0;
        this.lifetimeEssence = 0;
        this.autoIncome = 0;
        this.resonance = 0;
        this.displayResonance = 0;
        this.flowStreak = 0;
        this.autoNoticeShown = false;
        this.hasClicked = false;
        this.fireflies = [];
        this.rainDrops = [];
        this.waterRipples = [];
        this.splashMist = [];
        this.cymaticWaves = [];
        this.filaments = [];
        this.homingOrbs = [];
        this.comets = [];
        this.moonTrails = [[], []];
        this.milestones.forEach((m) => { m.unlocked = false; });

        this.stageName.textContent = 'Void';
        this.hintText.classList.remove('hidden');
        this.notificationArea.innerHTML = '';
        this.updateDisplay();
        this.updateProgressBar();

        try {
            localStorage.removeItem('zenGardenSave_v7');
            localStorage.removeItem('zenGardenSave_v6');
            localStorage.removeItem('zenGardenDiffSave_v5');
        } catch {
            // ignore
        }
        this.showToast('Returned to the quiet void.', 4500);
    }
}

window.game = new Game();
