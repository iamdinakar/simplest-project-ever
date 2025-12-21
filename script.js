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
            { threshold: 1000, id: 'aurora', name: 'Aurora', message: 'The sky ignites with color.', unlocked: false, income: 25, visual: this.activateAurora }
        ];

        // DOM Elements
        this.orb = document.getElementById('orb');
        this.scoreDisplay = document.getElementById('score-display');
        this.stageName = document.getElementById('stage-name');
        this.gameContainer = document.getElementById('game-container');
        this.notificationArea = document.getElementById('notification-area');

        // Setup Aurora Container
        this.auroraContainer = document.createElement('div');
        this.auroraContainer.className = 'aurora-container';
        this.auroraContainer.innerHTML = '<div class="aurora-wave"></div><div class="aurora-wave"></div>';
        this.gameContainer.insertBefore(this.auroraContainer, this.gameContainer.firstChild);

        this.init();
    }

    init() {
        this.orb.addEventListener('click', (e) => this.handleClick(e));

        // Setup click ripple on surrounding container to catch misses? No, simpler to stick to orb.
        // But for "Shockwave" effect, we append to body/container.

        this.loadProgress();
        this.updateDisplay();

        this.lastTime = Date.now();
        requestAnimationFrame(() => this.gameLoop());

        // Visual loop for persistent effects
        this.visualLoop();

        // Save Loop
        setInterval(() => this.saveProgress(), 30000);

        // Comet Loop (Rare event)
        setInterval(() => {
            if (Math.random() > 0.6) this.spawnComet();
        }, 45000);
    }

    handleClick(e) {
        // Boost resonance
        this.resonance = Math.min(100, this.resonance + 12); // Slightly harder to max out

        // Multiplier
        let multiplier = 1;
        if (this.resonance > 80) multiplier = 5;
        else if (this.resonance > 50) multiplier = 2;

        const value = this.clickValue * multiplier;

        this.addEssence(value);
        this.createRipple(e.clientX, e.clientY);
        this.createFloatingText(e.clientX, e.clientY, `+${value}`);

        // Micro-interaction: Shockwave on high resonance
        if (this.resonance > 50) {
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
                if (m.id === 'rain') this.spawnRainDrop();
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
                this.resonance = Math.max(0, this.resonance - (8 * dt)); // Faster decay for better rhythm challenge
                this.updateAtmosphere();
            }

            this.lastTime = now;
        }
        requestAnimationFrame(() => this.gameLoop());
    }

    updateAtmosphere() {
        // Dynamic background interpolation
        // Standard: #050511 (Hue 240, Sat 54, Light 4)
        // High Res: #1a0b2e (Hue 265, Sat 60, Light 11) - Purple-ish

        // Simply toggling classes or styles based on tier is safer for perf than constant HSL calc
        // But let's try a subtle opacity overlay approach or direct style if user asks for "intensity"

        if (this.resonance > 90) {
            this.orb.style.boxShadow = `0 0 100px var(--orb-aura), inset 0 0 30px #fff`; // Super glow
            document.body.style.background = `radial-gradient(circle at center, #2e1a47, #050511)`;
        } else if (this.resonance > 50) {
            this.orb.style.boxShadow = `0 0 70px var(--orb-aura)`;
            document.body.style.background = `radial-gradient(circle at center, #1a0b2e, #050511)`;
        } else {
            this.orb.style.boxShadow = ''; // Default
            document.body.style.background = ''; // Revert to CSS
        }
    }

    activateAurora() {
        // Fade in
        this.auroraContainer.style.opacity = 0.6;
    }

    visualLoop() {
        setInterval(() => {
            const fireflyUnlocked = this.milestones.find(m => m.id === 'firefly').unlocked;
            if (fireflyUnlocked && Math.random() > 0.6) {
                this.spawnFirefly();
            }

            const rainUnlocked = this.milestones.find(m => m.id === 'rain').unlocked;
            if (rainUnlocked) {
                this.spawnRainDrop();
            }

            // Re-check aurora visibility (in case of page reload)
            const auroraUnlocked = this.milestones.find(m => m.id === 'aurora').unlocked;
            if (auroraUnlocked && this.auroraContainer.style.opacity === '0') {
                this.activateAurora();
            }

        }, 1000);
    }

    // --- Visuals ---

    createRipple(x, y) {
        const ripple = document.createElement('div');
        ripple.className = 'ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        // Randomize rotation/scale slightly for organic feel
        // handled in CSS or here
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
            this.createShockwave(); // Big impact
            comet.remove();
        });

        this.gameContainer.appendChild(comet);
        setTimeout(() => comet.remove(), 4000);
    }

    spawnRainDrop() {
        if (Math.random() > 0.3) return;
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
        localStorage.setItem('zenGardenDiffSave_v3', JSON.stringify(data));
    }

    loadProgress() {
        const saved = localStorage.getItem('zenGardenDiffSave_v3');
        if (saved) {
            const data = JSON.parse(saved);
            this.essence = data.essence || 0;
            this.lifetimeEssence = data.lifetime || 0;

            if (data.milestones) {
                data.milestones.forEach(savedM => {
                    const localM = this.milestones.find(m => m.id === savedM.id);
                    if (localM) {
                        localM.unlocked = savedM.unlocked;
                        if (localM.unlocked) {
                            this.autoIncome += localM.income;
                            if (localM.id === 'aurora') this.activateAurora();
                        }
                    }
                });
            }
            // Update stage name based on last unlocked
            const unlocked = this.milestones.filter(m => m.unlocked);
            if (unlocked.length > 0) {
                this.stageName.textContent = unlocked[unlocked.length - 1].name;
            }
        }
    }
}

window.game = new Game();
