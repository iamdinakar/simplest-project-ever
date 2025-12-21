class Game {
    constructor() {
        this.essence = 0;
        this.lifetimeEssence = 0;
        this.clickValue = 1;

        // Upgrades Configuration
        this.upgrades = [
            {
                id: 'firefly',
                name: 'Firefly',
                baseCost: 15,
                baseIncome: 0.5, // Per second
                count: 0,
                description: 'A tiny spark in the dark.',
                visual: this.spawnFirefly.bind(this)
            },
            {
                id: 'droplet',
                name: 'Rain Droplet',
                baseCost: 100,
                baseIncome: 3,
                count: 0,
                description: 'Nourishes the void.',
                visual: this.spawnDroplet.bind(this)
            },
            {
                id: 'lotus',
                name: 'Neon Lotus',
                baseCost: 500,
                baseIncome: 12,
                count: 0,
                description: 'Techno-organic beauty.',
                visual: this.spawnLotus.bind(this) // Placeholder
            }
        ];

        // DOM Elements
        this.orb = document.getElementById('orb');
        this.scoreDisplay = document.getElementById('score-display');
        this.upgradesList = document.getElementById('upgrades-list');
        this.panelToggle = document.getElementById('panel-toggle');
        this.upgradesPanel = document.getElementById('upgrades-panel');
        this.gameContainer = document.getElementById('game-container');

        this.init();
    }

    init() {
        // Event Listeners
        this.orb.addEventListener('click', (e) => this.handleClick(e));
        this.panelToggle.addEventListener('click', () => this.togglePanel());

        // Load Data
        this.loadProgress();

        // Render Initial State
        this.renderUpgrades();
        this.updateDisplay();

        // Start Loop
        this.lastTime = Date.now();
        requestAnimationFrame(() => this.gameLoop());

        // Auto-save
        setInterval(() => this.saveProgress(), 30000);
    }

    handleClick(e) {
        this.addEssence(this.clickValue);
        this.createRipple(e.clientX, e.clientY);
        this.createFloatingText(e.clientX, e.clientY, `+${this.clickValue}`);

        // Slight randomness to sound pitch could go here
    }

    addEssence(amount) {
        this.essence += amount;
        this.lifetimeEssence += amount;
        this.updateDisplay();
        this.checkUpgradeAvailability();
    }

    buyUpgrade(id) {
        const upgrade = this.upgrades.find(u => u.id === id);
        const cost = this.calculateCost(upgrade);

        if (this.essence >= cost) {
            this.essence -= cost;
            upgrade.count++;

            // Visual Payoff
            upgrade.visual();

            this.updateDisplay();
            this.renderUpgrades(); // Re-render to update cost
        }
    }

    calculateCost(upgrade) {
        return Math.floor(upgrade.baseCost * Math.pow(1.15, upgrade.count));
    }

    calculateIncome() {
        return this.upgrades.reduce((total, u) => total + (u.baseIncome * u.count), 0);
    }

    gameLoop() {
        const now = Date.now();
        const dt = (now - this.lastTime) / 1000; // Delta time in seconds

        if (dt >= 0.1) { // Update every 100ms logic-wise for smoothness
            const income = this.calculateIncome();
            if (income > 0) {
                this.addEssence(income * dt);
            }
            this.lastTime = now;
        }

        requestAnimationFrame(() => this.gameLoop());
    }

    // --- Visuals ---

    createRipple(x, y) {
        const ripple = document.createElement('div');
        ripple.className = 'ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        ripple.style.width = '20px'; // Start size
        ripple.style.height = '20px';

        this.gameContainer.appendChild(ripple);

        // Cleanup
        setTimeout(() => ripple.remove(), 800);
    }

    createFloatingText(x, y, text) {
        const floater = document.createElement('div');
        floater.className = 'floater';
        floater.textContent = text;
        // Randomize slight position
        const rx = x + (Math.random() * 40 - 20);
        const ry = y - 20;

        floater.style.left = `${rx}px`;
        floater.style.top = `${ry}px`;

        this.gameContainer.appendChild(floater);
        setTimeout(() => floater.remove(), 1000);
    }

    spawnFirefly() {
        // Implementation for visual flair
        const fly = document.createElement('div');
        fly.className = 'firefly';

        // Random start pos
        const startX = Math.random() * window.innerWidth;
        const startY = Math.random() * window.innerHeight;

        // Random drift vector
        const dx = (Math.random() * 200 - 100) + 'px';
        const dy = (Math.random() * 200 - 100) + 'px';

        fly.style.left = startX + 'px';
        fly.style.top = startY + 'px';
        fly.style.setProperty('--dx', dx);
        fly.style.setProperty('--dy', dy);

        document.getElementById('particle-layer').appendChild(fly);

        // Maybe limit total DOM elements for performance?
    }

    spawnDroplet() {
        // For now, simpler visual or just rely on CSS
        console.log("Droplet spawned");
    }

    spawnLotus() {
        console.log("Lotus spawned");
    }

    // --- UI ---

    updateDisplay() {
        this.scoreDisplay.textContent = Math.floor(this.essence).toLocaleString();

        // Also update title for fun
        document.title = `${Math.floor(this.essence)} Essence - Zen Garden`;
    }

    renderUpgrades() {
        this.upgradesList.innerHTML = '';
        this.upgrades.forEach(u => {
            const cost = this.calculateCost(u);
            const el = document.createElement('div');
            el.className = `upgrade-item ${this.essence < cost ? 'disabled' : ''}`;
            el.innerHTML = `
                <span class="upgrade-name">${u.name} <span class="upgrade-count">${u.count}</span></span>
                <span class="upgrade-cost">${cost.toLocaleString()} Essence</span>
            `;
            el.onclick = () => this.buyUpgrade(u.id);
            this.upgradesList.appendChild(el);
        });
    }

    checkUpgradeAvailability() {
        // Toggle disabled classes live
        const items = this.upgradesList.children;
        this.upgrades.forEach((u, index) => {
            const cost = this.calculateCost(u);
            if (this.essence >= cost) {
                items[index].classList.remove('disabled');
            } else {
                items[index].classList.add('disabled');
            }
        });
    }

    togglePanel() {
        this.upgradesPanel.classList.toggle('open');
    }

    // --- Persistence ---
    saveProgress() {
        const data = {
            essence: this.essence,
            lifetime: this.lifetimeEssence,
            upgrades: this.upgrades.map(u => ({ id: u.id, count: u.count }))
        };
        localStorage.setItem('zenGardenSave', JSON.stringify(data));
    }

    loadProgress() {
        const saved = localStorage.getItem('zenGardenSave');
        if (saved) {
            const data = JSON.parse(saved);
            this.essence = data.essence || 0;
            this.lifetimeEssence = data.lifetime || 0;

            if (data.upgrades) {
                data.upgrades.forEach(savedU => {
                    const localU = this.upgrades.find(u => u.id === savedU.id);
                    if (localU) {
                        localU.count = savedU.count;
                        // Respawn visuals for loaded upgrades?
                        // For performance, maybe just spawn X random ones
                    }
                });
            }
        }
    }
}

// Start Game
window.game = new Game();
