// Efeito de Cursor Tecnológico
const cursor = document.getElementById('cursor');
const cursorDot = document.getElementById('cursor-dot');

if (cursor && cursorDot) {
    window.addEventListener('mousemove', (e) => {
        cursor.style.transform = `translate(${e.clientX - 15}px, ${e.clientY - 15}px)`;
        cursorDot.style.transform = `translate(${e.clientX - 3}px, ${e.clientY - 3}px)`;
    });

    // Esconde o cursor customizado suavemente ao pairar sobre elementos interativos
    document.addEventListener('mouseover', (e) => {
        if (e.target.closest('a, button, .btn, [role="button"], input, select, textarea, label')) {
            cursor.classList.add('cursor-hidden');
            cursorDot.classList.add('cursor-hidden');
        }
    });

    document.addEventListener('mouseout', (e) => {
        const interactive = e.target.closest('a, button, .btn, [role="button"], input, select, textarea, label');
        if (interactive) {
            // Verifica se o destino do cursor também é interativo para evitar oscilações
            const nextTarget = e.relatedTarget ? e.relatedTarget.closest('a, button, .btn, [role="button"], input, select, textarea, label') : null;
            if (!nextTarget) {
                cursor.classList.remove('cursor-hidden');
                cursorDot.classList.remove('cursor-hidden');
            }
        }
    });
}

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('active');
    });
}, { threshold: 0.1 });

document.querySelectorAll('[data-reveal]').forEach(el => observer.observe(el));

// Slider Logic (run only if slider exists)
const slides = document.querySelectorAll('.slide');
if (slides.length > 0) {
    let currentSlide = 0;
    function nextSlide() {
        slides[currentSlide].classList.remove('active');
        currentSlide = (currentSlide + 1) % slides.length;
        slides[currentSlide].classList.add('active');
    }
    setInterval(nextSlide, 5000);
}

// Theme Toggle Logic
const themeToggles = document.querySelectorAll('#theme-toggle, #theme-toggle-logged');
const currentTheme = localStorage.getItem('orbic_theme');

if (currentTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
} else {
    document.documentElement.removeAttribute('data-theme');
}

themeToggles.forEach(btn => {
    btn.addEventListener('click', () => {
        let theme = document.documentElement.getAttribute('data-theme');
        if (theme === 'light') {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('orbic_theme', 'dark');
        } else {
            document.documentElement.setAttribute('data-theme', 'light');
            localStorage.setItem('orbic_theme', 'light');
        }
    });
});
