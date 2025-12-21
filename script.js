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
            { threshold: 1000, id: 'lotus', name: 'Bloom', message: 'Life takes root. The lotus blooms.', unlocked: false, income: 10, visual: this.spawnLotus }
        ];

        // DOM Elements
        this.orb = document.getElementById('orb');
        this.scoreDisplay = document.getElementById('score-display');
        this.stageName = document.getElementById('stage-name');
        this.gameContainer = document.getElementById('game-container');
        this.notificationArea = document.getElementById('notification-area');

        this.init();
    }

    init() {
        this.orb.addEventListener('click', (e) => this.handleClick(e));

        this.loadProgress();
        this.updateDisplay();

        this.lastTime = Date.now();
        requestAnimationFrame(() => this.gameLoop());

        // Save Loop
        setInterval(() => this.saveProgress(), 30000);

        // Visual loop for persistent effects
        this.visualLoop();

        // Golden Spark Loop (Rare event)
        setInterval(() => {
            if (Math.random() > 0.6) this.spawnGoldenSpark();
        }, 45000); // Check every 45s
    }

    handleClick(e) {
        // Boost resonance
        this.resonance = Math.min(100, this.resonance + 15);

        // Calculate multiplier based on resonance
        // 0-50: 1x, 50-80: 2x, 80+: 5x
        let multiplier = 1;
        if (this.resonance > 80) multiplier = 5;
        else if (this.resonance > 50) multiplier = 2;

        const value = this.clickValue * multiplier;

        this.addEssence(value);
        this.createRipple(e.clientX, e.clientY);
        this.createFloatingText(e.clientX, e.clientY, `+${value}`);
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
                if (m.id === 'lotus') this.spawnLotus();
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
                this.resonance = Math.max(0, this.resonance - (5 * dt)); // Decays 5 per sec
                this.updateResonanceVisuals();
            }

            this.lastTime = now;
        }
        requestAnimationFrame(() => this.gameLoop());
    }

    updateResonanceVisuals() {
        // Subtle background shift or orb glow intensity
        if (this.resonance > 80) {
            this.orb.style.boxShadow = `0 0 ${60 + (this.resonance / 2)}px var(--orb-aura)`;
            document.body.style.background = `radial-gradient(circle at center, #2a1b3d, #050511)`; // Purply shift
        } else {
            this.orb.style.boxShadow = '';
            document.body.style.background = '';
        }
    }

    visualLoop() {
        // Handle periodic visuals based on unlocked milestones
        setInterval(() => {
            const fireflyUnlocked = this.milestones.find(m => m.id === 'firefly').unlocked;
            if (fireflyUnlocked && Math.random() > 0.6) { // Slightly increased rate
                this.spawnFirefly();
            }

            const rainUnlocked = this.milestones.find(m => m.id === 'rain').unlocked;
            if (rainUnlocked) {
                this.spawnRainDrop();
            }

        }, 1000);
    }

    // --- Visuals ---

    createRipple(x, y) {
        const ripple = document.createElement('div');
        ripple.className = 'ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        this.gameContainer.appendChild(ripple);
        setTimeout(() => ripple.remove(), 600); // Shorter duration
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
        setTimeout(() => fly.remove(), 8000); // Longer life
    }

    spawnGoldenSpark() {
        const spark = document.createElement('div');
        spark.className = 'golden-spark';
        spark.style.top = (20 + Math.random() * 60) + '%'; // Random height

        spark.addEventListener('click', (e) => {
            e.stopPropagation(); // Don't click orb
            this.addEssence(50); // Bonus!
            this.createFloatingText(e.clientX, e.clientY, "+50 GOLDEN!");
            spark.remove();
        });

        document.getElementById('game-container').appendChild(spark);
        setTimeout(() => spark.remove(), 10000);
    }

    spawnRainDrop() {
        // Spawn a batch of drops or just one
        if (Math.random() > 0.3) return; // Not too heavy

        const drop = document.createElement('div');
        drop.className = 'rain-drop';
        drop.style.left = Math.random() * 100 + 'vw';
        drop.style.animationDuration = (0.5 + Math.random() * 0.5) + 's';
        document.getElementById('ambient-layer').appendChild(drop);
        setTimeout(() => drop.remove(), 1000);
    }

    spawnLotus() {
        // Persistent visual, only styled once
        const lotus = document.createElement('div');
        lotus.className = 'lotus';
        lotus.style.left = '50%';
        lotus.style.top = '50%';
        lotus.style.zIndex = '0'; // Behind orb
        lotus.style.transform = 'translate(-50%, -50%) scale(2)';
        // Override CSS animation for permanent bloom centered
        document.getElementById('ambient-layer').appendChild(lotus);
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
        localStorage.setItem('zenGardenDiffSave_v2', JSON.stringify(data));
    }

    loadProgress() {
        const saved = localStorage.getItem('zenGardenDiffSave_v2');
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
                            if (localM.id === 'lotus') this.spawnLotus();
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
