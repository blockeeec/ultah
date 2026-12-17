// Music Player Toggle
const musicToggle = document.getElementById('music-toggle');
const musicLabel = document.getElementById('music-label');
const bgMusic = document.getElementById('bg-music');
let isPlaying = false;

if (musicToggle && bgMusic && musicLabel) {
  musicToggle.addEventListener('click', () => {
    if (!isPlaying) {
      bgMusic.play().then(() => {
        isPlaying = true;
        musicLabel.textContent = 'Pause Music';
      }).catch(() => {
        musicLabel.textContent = 'Add birthday.mp3';
      });
    } else {
      bgMusic.pause();
      isPlaying = false;
      musicLabel.textContent = 'Play Music';
    }
  });
}

// Scroll Reveal Animation (aman di semua posisi scroll & muat ulang)
const revealElements = document.querySelectorAll('.reveal');

function showVisibleElements() {
  revealElements.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      el.classList.add('active');
    }
  });
}

window.addEventListener('scroll', showVisibleElements, { passive: true });
window.addEventListener('load', showVisibleElements);
showVisibleElements();

// Gold Confetti Celebration
const canvas = document.getElementById('confetti-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;
let particles = [];
let animationId = null;

function resizeCanvas() {
  if (!canvas) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

if (canvas && ctx) {
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
}

function launchConfetti() {
  if (!canvas || !ctx) return;
  const colors = ['#d4af37', '#f3e5ab', '#ffffff', '#b8860b'];
  for (let i = 0; i < 140; i++) {
    particles.push({
      x: canvas.width / 2,
      y: canvas.height / 2,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.7) * 14,
      size: Math.random() * 6 + 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      gravity: 0.25,
    });
  }
  if (!animationId) updateConfetti();
}

function updateConfetti() {
  if (!canvas || !ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles = particles.filter((p) => p.alpha > 0.02);

  particles.forEach((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.alpha -= 0.012;

    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
  });

  if (particles.length > 0) {
    animationId = requestAnimationFrame(updateConfetti);
  } else {
    animationId = null;
  }
}

// Celebrate Button + Cake Video
const celebrateBtn = document.getElementById('celebrate-btn');
const wishMessage = document.getElementById('wish-message');
const cakeVideo = document.getElementById('cake-video');

if (celebrateBtn) {
  celebrateBtn.addEventListener('click', () => {
    if (wishMessage) {
      wishMessage.classList.remove('hidden');
    }
    launchConfetti();

    if (cakeVideo) {
      cakeVideo.muted = false;
      cakeVideo.play().catch(() => {
        cakeVideo.muted = true;
        cakeVideo.play().catch(() => {});
      });
    }

    if (!isPlaying && bgMusic && musicLabel) {
      bgMusic.play().then(() => {
        isPlaying = true;
        musicLabel.textContent = 'Pause Music';
      }).catch(() => {});
    }
  });
}
