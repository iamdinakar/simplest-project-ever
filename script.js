class Game {
    constructor() {
        // State
        this.essence = 0;
        this.lifetimeEssence = 0;
        this.clickValue = 1;
        this.autoIncome = 0;
        this.resonance = 0; // 0 to 100

        // Milestones
        this.milestones = [
            { threshold: 50, id: 'firefly', name: 'Spark', message: 'The darkness stirs... Fireflies appear.', unlocked: false, income: 0.5, visual: this.spawnFirefly },
            { threshold: 200, id: 'rain', name: 'Drizzle', message: 'A gentle rain begins to fall.', unlocked: false, income: 2, visual: this.startRain },
            { threshold: 500, id: 'satellite', name: 'Gravity', message: 'The core exerts influence. A satellite enters orbit.', unlocked: false, income: 8, visual: this.spawnSatellite },
            { threshold: 1000, id: 'aurora', name: 'Aurora', message: 'The sky ignites with color.', unlocked: false, income: 25, visual: this.activateAurora },
            { threshold: 2500, id: 'starfield', name: 'Stardust', message: 'The void fills with light.', unlocked: false, income: 60, visual: this.activateStars },
            { threshold: 5000, id: 'singularity', name: 'Singularity', message: 'The center pulses with infinite gravity.', unlocked: false, income: 150, visual: this.activateSingularity }
        ];

        // DOM Elements
        this.orb = document.getElementById('orb');
        this.scoreDisplay = document.getElementById('score-display');
        this.stageName = document.getElementById('stage-name');
        this.gameContainer = document.getElementById('game-container');
        this.notificationArea = document.getElementById('notification-area');

        // Setup Aurora Container
        this.auroraContainer = document.querySelector('.aurora-container');
        if (!this.auroraContainer) {
            this.auroraContainer = document.createElement('div');
            this.auroraContainer.className = 'aurora-container';
            this.auroraContainer.innerHTML = '<div class="aurora-wave"></div><div class="aurora-wave"></div>';
            this.gameContainer.insertBefore(this.auroraContainer, this.gameContainer.firstChild);
        }

        // Setup Star Field
        this.starContainer = document.querySelector('.star-field');
        if (!this.starContainer) {
            this.starContainer = document.createElement('div');
            this.starContainer.className = 'star-field';
            this.gameContainer.insertBefore(this.starContainer, this.gameContainer.firstChild);
        }

        this.init();
    }

    init() {
        this.orb.addEventListener('click', (e) => this.handleClick(e));

        // Parallax & Trail
        document.addEventListener('mousemove', (e) => this.handleMouseMove(e));

        this.loadProgress();
        this.updateDisplay();

        this.lastTime = Date.now();
        requestAnimationFrame(() => this.gameLoop());

        // Save Loop
        setInterval(() => this.saveProgress(), 30000);

        // Visual loop for persistent effects
        this.visualLoop();

        // Comet Loop (Rare event)
        setInterval(() => {
            if (Math.random() > 0.5) this.spawnComet();
        }, 40000);
    }

    handleMouseMove(e) {
        // Star Trail (Throttled)
        if (Math.random() > 0.7) {
            this.createTrailDot(e.clientX, e.clientY);
        }

        // Orb Parallax
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        const percentX = (e.clientX - centerX) / centerX;
        const percentY = (e.clientY - centerY) / centerY;

        const lightX = 30 + (percentX * 20);
        const lightY = 30 + (percentY * 20);

        this.orb.style.background = `radial-gradient(circle at ${lightX}% ${lightY}%, var(--orb-core), var(--orb-aura))`;
    }

    createTrailDot(x, y) {
        const dot = document.createElement('div');
        dot.className = 'trail-dot';
        dot.style.left = x + 'px';
        dot.style.top = y + 'px';
        document.body.appendChild(dot);
        setTimeout(() => dot.remove(), 600);
    }

    handleClick(e) {
        // Boost resonance
        this.resonance = Math.min(100, this.resonance + 12);

        // Multiplier
        let multiplier = 1;
        if (this.resonance > 80) multiplier = 5;
        else if (this.resonance > 50) multiplier = 2;

        const value = this.clickValue * multiplier;

        this.addEssence(value);
        this.createRipple(e.clientX, e.clientY);
        this.createFloatingText(e.clientX, e.clientY, `+${value}`);

        // Score Bump
        this.scoreDisplay.classList.remove('score-bump');
        void this.scoreDisplay.offsetWidth; // Trigger reflow
        this.scoreDisplay.classList.add('score-bump');

        // Micro-interaction: Shockwave on high resonance
        if (this.resonance > 60) {
            this.createShockwave();
        }
    }

    addEssence(amount) {
        this.essence += amount;
        this.lifetimeEssence += amount;
        this.updateDisplay();
        this.checkMilestones();
    }

    checkMilestones() {
        this.milestones.forEach(m => {
            if (!m.unlocked && this.lifetimeEssence >= m.threshold) {
                m.unlocked = true;
                this.autoIncome += m.income;
                this.showToast(m.message);
                this.updateStageName(m.name);

                // Trigger immediate visual
                if (m.id === 'aurora') this.activateAurora();
                if (m.id === 'starfield') this.activateStars();
                if (m.id === 'satellite') this.spawnSatellite();
            }
        });
    }

    gameLoop() {
        const now = Date.now();
        const dt = (now - this.lastTime) / 1000;

        if (dt >= 0.1) {
            // Auto Income
            if (this.autoIncome > 0) {
                this.addEssence(this.autoIncome * dt);
            }

            // Resonance Decay
            if (this.resonance > 0) {
                this.resonance = Math.max(0, this.resonance - (8 * dt));
                this.updateAtmosphere();
            }

            this.lastTime = now;
        }
        requestAnimationFrame(() => this.gameLoop());
    }

    updateAtmosphere() {
        if (this.resonance > 90) {
            this.orb.style.boxShadow = `0 0 100px var(--orb-aura), inset 0 0 30px #fff`;
            document.body.style.background = `radial-gradient(circle at center, #2e1a47, #050511)`;
        } else if (this.resonance > 50) {
            this.orb.style.boxShadow = `0 0 70px var(--orb-aura)`;
            document.body.style.background = `radial-gradient(circle at center, #1a0b2e, #050511)`;
        } else {
            this.orb.style.boxShadow = '';
            document.body.style.background = '';
        }
    }

    activateAurora() {
        if (this.auroraContainer) this.auroraContainer.style.opacity = 0.6;
    }

    activateStars() {
        if (this.starContainer) {
            this.starContainer.style.opacity = 1;
            if (this.starContainer.children.length === 0) {
                for (let i = 0; i < 100; i++) {
                    const star = document.createElement('div');
                    star.className = 'star';
                    star.style.left = Math.random() * 100 + '%';
                    star.style.top = Math.random() * 100 + '%';
                    star.style.animationDelay = Math.random() * 4 + 's';
                    this.starContainer.appendChild(star);
                }
            }
        }
    }

    spawnSatellite() {
        if (document.querySelector('.satellite-container')) return;
        const container = document.createElement('div');
        container.className = 'satellite-container';
        const sat = document.createElement('div');
        sat.className = 'satellite';
        container.appendChild(sat);
        this.gameContainer.appendChild(container); // Center it in the display
    }

    activateSingularity() {
        // Reserved for future expansion
    }

    visualLoop() {
        setInterval(() => {
            const fireflyUnlocked = this.milestones.find(m => m.id === 'firefly').unlocked;
            if (fireflyUnlocked && Math.random() > 0.6) {
                this.spawnFirefly();
            }

            const rainUnlocked = this.milestones.find(m => m.id === 'rain').unlocked;
            if (rainUnlocked) {
                // Adjust rain frequency based on resonance
                const threshold = this.resonance > 70 ? 0.8 : 0.3;
                if (Math.random() < threshold) {
                    this.spawnRainDrop();
                }
            }

            // Ensure persistent milestones persist across loads
            const auroraUnlocked = this.milestones.find(m => m.id === 'aurora').unlocked;
            if (auroraUnlocked && this.auroraContainer && this.auroraContainer.style.opacity === '0') this.activateAurora();

            const starsUnlocked = this.milestones.find(m => m.id === 'starfield').unlocked;
            if (starsUnlocked && this.starContainer && this.starContainer.children.length === 0) this.activateStars();

            const satelliteUnlocked = this.milestones.find(m => m.id === 'satellite').unlocked;
            if (satelliteUnlocked && !document.querySelector('.satellite-container')) this.spawnSatellite();

        }, 500); // Faster interval for dynamic rain
    }

    // --- Visuals ---

    createRipple(x, y) {
        const ripple = document.createElement('div');
        ripple.className = 'ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        this.gameContainer.appendChild(ripple);
        setTimeout(() => ripple.remove(), 600);
    }

    createShockwave() {
        const wave = document.createElement('div');
        wave.className = 'shockwave';
        this.gameContainer.appendChild(wave);
        setTimeout(() => wave.remove(), 500);
    }

    createFloatingText(x, y, text) {
        const floater = document.createElement('div');
        floater.className = 'floater';
        floater.textContent = text;
        const rx = x + (Math.random() * 40 - 20);
        const ry = y - 20;
        floater.style.left = `${rx}px`;
        floater.style.top = `${ry}px`;
        this.gameContainer.appendChild(floater);
        setTimeout(() => floater.remove(), 1000);
    }

    spawnFirefly() {
        const fly = document.createElement('div');
        fly.className = 'firefly';
        const startX = Math.random() * window.innerWidth;
        const startY = Math.random() * window.innerHeight;
        const dx = (Math.random() * 200 - 100) + 'px';
        const dy = (Math.random() * 200 - 100) + 'px';
        fly.style.left = startX + 'px';
        fly.style.top = startY + 'px';
        fly.style.setProperty('--dx', dx);
        fly.style.setProperty('--dy', dy);
        document.getElementById('particle-layer').appendChild(fly);
        setTimeout(() => fly.remove(), 8000);
    }

    spawnComet() {
        const comet = document.createElement('div');
        comet.className = 'comet';

        comet.addEventListener('click', (e) => {
            e.stopPropagation();
            this.addEssence(50);
            this.createFloatingText(e.clientX, e.clientY, "+50 STARDUST!");
            this.createShockwave();
            comet.remove();
        });

        this.gameContainer.appendChild(comet);
        setTimeout(() => comet.remove(), 4000);
    }

    spawnRainDrop() {
        const drop = document.createElement('div');
        drop.className = 'rain-drop';
        drop.style.left = Math.random() * 100 + 'vw';
        drop.style.animationDuration = (0.5 + Math.random() * 0.5) + 's';
        document.getElementById('ambient-layer').appendChild(drop);
        setTimeout(() => drop.remove(), 1000);
    }

    // --- UI ---

    updateDisplay() {
        this.scoreDisplay.textContent = Math.floor(this.essence).toLocaleString();
        document.title = `${Math.floor(this.essence)} Essence`;
    }

    updateStageName(name) {
        this.stageName.style.opacity = 0;
        setTimeout(() => {
            this.stageName.textContent = name;
            this.stageName.style.opacity = 0.6;
        }, 500);
    }

    showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        this.notificationArea.appendChild(toast);
        setTimeout(() => toast.remove(), 6000);
    }

    // --- Persistence ---
    saveProgress() {
        const data = {
            essence: this.essence,
            lifetime: this.lifetimeEssence,
            milestones: this.milestones.map(m => ({ id: m.id, unlocked: m.unlocked }))
        };
        localStorage.setItem('zenGardenDiffSave_v5', JSON.stringify(data));
    }

    loadProgress() {
        const saved = localStorage.getItem('zenGardenDiffSave_v5');
        if (saved) {
            const data = JSON.parse(saved);
            this.essence = data.essence || 0;
            this.lifetimeEssence = data.lifetime || 0;

            if (data.milestones) {
                data.milestones.forEach(savedM => {
                    const localM = this.milestones.find(m => m.id === savedM.id);
                    if (localM) {
                        localM.unlocked = savedM.unlocked;
                    }
                });
            }
            const unlocked = this.milestones.filter(m => m.unlocked);
            if (unlocked.length > 0) {
                this.stageName.textContent = unlocked[unlocked.length - 1].name;
            }
        }
    }
}

window.game = new Game();
