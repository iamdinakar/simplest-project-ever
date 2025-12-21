class Game {
    constructor() {
        this.essence = 0;
        this.lifetimeEssence = 0;
        this.clickValue = 1;
        this.autoIncome = 0;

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

        setInterval(() => this.saveProgress(), 30000);

        // Visual loop for persistent effects
        this.visualLoop();
    }

    handleClick(e) {
        this.addEssence(this.clickValue);
        this.createRipple(e.clientX, e.clientY);
        this.createFloatingText(e.clientX, e.clientY, `+${this.clickValue}`);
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
                if (m.id === 'lotus') m.visual.call(this); // specific logic
            }
        });
    }

    gameLoop() {
        const now = Date.now();
        const dt = (now - this.lastTime) / 1000;

        if (dt >= 0.1) {
            if (this.autoIncome > 0) {
                this.addEssence(this.autoIncome * dt);
            }
            this.lastTime = now;
        }
        requestAnimationFrame(() => this.gameLoop());
    }

    visualLoop() {
        // Handle periodic visuals based on unlocked milestones
        setInterval(() => {
            const fireflyUnlocked = this.milestones.find(m => m.id === 'firefly').unlocked;
            if (fireflyUnlocked && Math.random() > 0.7) {
                this.spawnFirefly();
            }

            const rainUnlocked = this.milestones.find(m => m.id === 'rain').unlocked;
            if (rainUnlocked) {
                // Rain is handled by spawned CSS elements usually, but here we spawn drops
                this.spawnRainDrop();
            }

        }, 1000); // Check every second
    }

    // --- Visuals ---

    createRipple(x, y) {
        const ripple = document.createElement('div');
        ripple.className = 'ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        this.gameContainer.appendChild(ripple);
        setTimeout(() => ripple.remove(), 800);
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
        setTimeout(() => fly.remove(), 20000);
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
        localStorage.setItem('zenGardenDiffSave', JSON.stringify(data));
    }

    loadProgress() {
        const saved = localStorage.getItem('zenGardenDiffSave');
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
                            // Trigger persistent visuals if needed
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
