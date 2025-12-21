document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('action-btn');
    const greeting = document.getElementById('greeting');
    
    btn.addEventListener('click', () => {
        // Simple confetti-like effect or text change
        const messages = [
            "You clicked me!",
            "Awesome!",
            "Keep going!",
            "Hello, World!"
        ];
        
        const randomMsg = messages[Math.floor(Math.random() * messages.length)];
        greeting.style.opacity = 0;
        
        setTimeout(() => {
            greeting.textContent = randomMsg;
            greeting.style.opacity = 1;
        }, 200);
        
        // Add a subtle rotation to the card
        const card = document.querySelector('.card');
        card.style.transform = `scale(1.05) rotate(${Math.random() * 4 - 2}deg)`;
        setTimeout(() => {
            card.style.transform = '';
        }, 200);
    });
});
