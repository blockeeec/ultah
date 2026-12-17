document.addEventListener('DOMContentLoaded', () => {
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

  // Scroll Reveal Animation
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

  function launchConfetti(xPos, yPos, count = 160) {
    if (!canvas || !ctx) return;
    const colors = ['#d4af37', '#f3e5ab', '#ffffff', '#b8860b'];
    const originX = typeof xPos === 'number' ? xPos : canvas.width / 2;
    const originY = typeof yPos === 'number' ? yPos : canvas.height / 2;

    for (let i = 0; i < count; i++) {
      particles.push({
        x: originX,
        y: originY,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.8) * 14,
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

  // Interactive Number 20 Candles & Secret Notebook
  const candles = Array.from(document.querySelectorAll('.number-candle'));
  const candleStatus = document.getElementById('candle-status');
  const relightBtn = document.getElementById('relight-btn');
  const notebookWrap = document.getElementById('notebook-wrap');

  function updateCandleUI(lastBlownEl) {
    const litCount = candles.filter((c) => c.classList.contains('lit')).length;

    if (candleStatus) {
      candleStatus.textContent = litCount > 0
        ? `Lilin menyala: ${litCount} / ${candles.length}`
        : 'Semua lilin sudah padam!';
    }

    if (candles.length > 0 && litCount === 0) {
      if (notebookWrap) {
        notebookWrap.classList.remove('hidden');
        notebookWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (relightBtn) {
        relightBtn.classList.remove('hidden');
      }
      const rect = lastBlownEl ? lastBlownEl.getBoundingClientRect() : null;
      launchConfetti(
        rect ? rect.left + rect.width / 2 : undefined,
        rect ? rect.top : undefined,
        160
      );
      if (!isPlaying && bgMusic && musicLabel) {
        bgMusic.play().then(() => {
          isPlaying = true;
          musicLabel.textContent = 'Pause Music';
        }).catch(() => {});
      }
    }
  }

  function blowOutCandle(candleEl) {
    if (!candleEl || !candleEl.classList.contains('lit')) return;
    candleEl.classList.remove('lit');
    candleEl.classList.remove('blown');
    void candleEl.offsetWidth;
    candleEl.classList.add('blown');
    updateCandleUI(candleEl);
  }

  candles.forEach((candle) => {
    candle.addEventListener('click', (e) => {
      e.preventDefault();
      blowOutCandle(candle);
    });
  });

  if (relightBtn) {
    relightBtn.addEventListener('click', () => {
      candles.forEach((c) => {
        c.classList.remove('blown');
        c.classList.add('lit');
      });
      if (notebookWrap) {
        notebookWrap.classList.add('hidden');
      }
      relightBtn.classList.add('hidden');
      updateCandleUI();
    });
  }

  updateCandleUI();
});
