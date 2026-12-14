(() => {
  "use strict";

  const DB_NAME = "birthdayScrapbookDB";
  const DB_VERSION = 1;
  const STORE_MEDIA = "customMedia";
  const PREVIEW_MODE_KEY = "birthdayScrapbookPreview_v1";

  const baseConfig = window.BIRTHDAY_CONFIG || {};
  let customMedia = [];
  let githubExtraMedia = { photos: [], videos: [], music: [] };

  let lightboxItems = [];
  let lightboxIndex = 0;

  // Music state
  let playlist = [];
  let currentTrackIndex = 0;
  let isPlaying = false;
  let synthTimer = null;
  let synthCtx = null;
  let synthGain = null;
  let synthStep = 0;
  let synthElapsed = 0;
  const SYNTH_DURATION = 28;

  const audioEl = document.getElementById("audioElement");
  const GALLERY_STICKERS = ["🔘", "⭐", "☕", "📷", "🎀", "🧸", "🌿", "💫", "🍂", "🤎"];

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  function cleanFilename(name) {
    return String(name || "Kenangan")
      .replace(/\.[^/.]+$/, "")
      .replace(/^\d+[-_\s]*/, "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  // ---------------------------------------------------------------------------
  // IndexedDB
  // ---------------------------------------------------------------------------
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_MEDIA)) {
          db.createObjectStore(STORE_MEDIA, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadCustomMediaFromDB() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_MEDIA, "readonly");
        const req = tx.objectStore(STORE_MEDIA).getAll();
        req.onsuccess = () => {
          const items = (req.result || []).sort((a, b) => a.createdAt - b.createdAt);
          items.forEach((item) => {
            if (item.blob) item.objectUrl = URL.createObjectURL(item.blob);
          });
          resolve(items);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async function addCustomMediaToDB(record) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, "readwrite");
      tx.objectStore(STORE_MEDIA).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deleteCustomMediaFromDB(id) {
    const existing = customMedia.find((m) => m.id === id);
    if (existing && existing.objectUrl) URL.revokeObjectURL(existing.objectUrl);
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MEDIA, "readwrite");
      tx.objectStore(STORE_MEDIA).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // ---------------------------------------------------------------------------
  // GitHub Pages Auto-Discovery
  // ---------------------------------------------------------------------------
  async function discoverGitHubAssets() {
    const host = window.location.hostname;
    if (!host.endsWith(".github.io")) return;

    const owner = host.replace(".github.io", "");
    const parts = window.location.pathname.split("/").filter(Boolean);
    const repo = parts.length > 0 ? parts[0] : `${owner}.github.io`;

    const existingPhotos = new Set((baseConfig.photos || []).map((p) => p.src.replace(/^\.\//, "")));
    const existingVideos = new Set((baseConfig.videos || []).map((v) => v.src.replace(/^\.\//, "")));
    const existingMusic = new Set((baseConfig.music || []).map((m) => m.src.replace(/^\.\//, "")));

    async function fetchFolder(folder, extRegex) {
      try {
        const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${folder}`);
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data.filter((f) => f.type === "file" && extRegex.test(f.name)) : [];
      } catch {
        return [];
      }
    }

    const [photos, videos, music] = await Promise.all([
      fetchFolder("assets/photos", /\.(png|jpe?g|webp|gif|avif)$/i),
      fetchFolder("assets/videos", /\.(mp4|webm|mov|m4v)$/i),
      fetchFolder("assets/music", /\.(mp3|wav|ogg|m4a|aac)$/i)
    ]);

    githubExtraMedia.photos = photos
      .filter((f) => !existingPhotos.has(f.path))
      .map((f) => ({
        src: `./${f.path}`,
        title: cleanFilename(f.name),
        caption: "Momen tambahan dari album",
        dateLabel: "Sweet"
      }));

    githubExtraMedia.videos = videos
      .filter((f) => !existingVideos.has(f.path))
      .map((f) => ({
        src: `./${f.path}`,
        title: cleanFilename(f.name),
        caption: "Video kenangan"
      }));

    githubExtraMedia.music = music
      .filter((f) => !existingMusic.has(f.path))
      .map((f) => ({
        src: `./${f.path}`,
        title: cleanFilename(f.name),
        artist: "Playlist Pilihan"
      }));

    if (githubExtraMedia.photos.length || githubExtraMedia.videos.length || githubExtraMedia.music.length) {
      renderAll();
    }
  }

  // ---------------------------------------------------------------------------
  // Combined Accessors
  // ---------------------------------------------------------------------------
  function getAllPhotos() {
    const base = (baseConfig.photos || []).map((p, idx) => ({ ...p, source: "config", key: `cfg-p-${idx}` }));
    const gh = githubExtraMedia.photos.map((p, idx) => ({ ...p, source: "github", key: `gh-p-${idx}` }));
    const custom = customMedia
      .filter((m) => m.kind === "photo")
      .map((m) => ({
        id: m.id,
        src: m.objectUrl,
        title: m.title,
        caption: m.caption,
        dateLabel: "New",
        source: "browser"
      }));
    return [...base, ...gh, ...custom];
  }

  function getAllVideos() {
    const base = (baseConfig.videos || []).map((v, idx) => ({ ...v, source: "config", key: `cfg-v-${idx}` }));
    const gh = githubExtraMedia.videos.map((v, idx) => ({ ...v, source: "github", key: `gh-v-${idx}` }));
    const custom = customMedia
      .filter((m) => m.kind === "video")
      .map((m) => ({
        id: m.id,
        src: m.objectUrl,
        title: m.title,
        caption: m.caption,
        source: "browser"
      }));
    return [...base, ...gh, ...custom];
  }

  function getAllTracks() {
    const base = (baseConfig.music || []).map((t) => ({ ...t, isSynth: false, source: "config" }));
    const gh = githubExtraMedia.music.map((t) => ({ ...t, isSynth: false, source: "github" }));
    const custom = customMedia
      .filter((m) => m.kind === "music")
      .map((m) => ({
        id: m.id,
        src: m.objectUrl,
        title: m.title,
        artist: m.artist || "Lagu Tambahan",
        isSynth: false,
        source: "browser"
      }));

    const realTracks = [...base, ...gh, ...custom];
    const builtInSynth = {
      id: "builtin-synth",
      title: "Birthday Chime (Lo-Fi)",
      artist: "Musik Bawaan Website",
      isSynth: true,
      source: "builtin"
    };
    return realTracks.length > 0 ? [...realTracks, builtInSynth] : [builtInSynth];
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function renderPhotos() {
    const photos = getAllPhotos();
    lightboxItems = photos;
    const statEl = document.getElementById("photoCountStat");
    if (statEl) statEl.textContent = String(photos.length);

    const grid = document.getElementById("photoGrid");
    if (!grid) return;

    grid.innerHTML = photos
      .map((photo, idx) => {
        const sideClass = idx % 2 === 0 ? "is-left" : "is-right";
        const sticker = GALLERY_STICKERS[idx % GALLERY_STICKERS.length];
        const word = photo.dateLabel || "Special";
        return `
          <div class="gallery-row ${sideClass}">
            <article class="star-frame-card" data-photo-idx="${idx}" title="${escapeHtml(photo.title)}">
              <span class="frame-sticker" aria-hidden="true">${sticker}</span>
              <div class="star-frame-inner">
                <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.title)}" loading="lazy" />
              </div>
            </article>
            <div class="gallery-word-col">
              <span class="gallery-word">${escapeHtml(word)}</span>
              <span class="gallery-caption-mini">${escapeHtml(photo.title)}</span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderVideos() {
    const videos = getAllVideos();
    const statEl = document.getElementById("videoCountStat");
    if (statEl) statEl.textContent = String(videos.length);

    const grid = document.getElementById("videoGrid");
    if (!grid) return;

    if (videos.length === 0) {
      grid.innerHTML = `<p class="gallery-sub-light" style="text-align:center">Belum ada video di folder assets/videos/.</p>`;
      return;
    }

    grid.innerHTML = videos
      .map(
        (v) => `
          <article class="vintage-video-card">
            <video controls playsinline preload="metadata" src="${escapeHtml(v.src)}"></video>
            <div class="vintage-video-meta">
              <h3>${escapeHtml(v.title || "Video Kenangan")}</h3>
              <p>${escapeHtml(v.caption || "")}</p>
            </div>
          </article>
        `
      )
      .join("");
  }

  function renderPlaylist() {
    const prevTrack = playlist[currentTrackIndex];
    playlist = getAllTracks();

    if (prevTrack) {
      const stillIdx = playlist.findIndex((t) => t.src === prevTrack.src && t.id === prevTrack.id);
      currentTrackIndex = stillIdx >= 0 ? stillIdx : 0;
    } else {
      currentTrackIndex = 0;
    }

    const listEl = document.getElementById("playlistList");
    if (listEl) {
      listEl.innerHTML = playlist
        .map((track, idx) => {
          const activeClass = idx === currentTrackIndex ? "active" : "";
          return `<li class="playlist-item ${activeClass}" data-track-idx="${idx}">${idx + 1}. ${escapeHtml(track.title)}</li>`;
        })
        .join("");
    }
    updatePlayerUI();
  }

  function renderStudioLists() {
    const map = [
      { kind: "photo", el: document.getElementById("customPhotoList"), empty: "Belum ada foto tambahan dari browser." },
      { kind: "video", el: document.getElementById("customVideoList"), empty: "Belum ada video tambahan dari browser." },
      { kind: "music", el: document.getElementById("customMusicList"), empty: "Belum ada lagu tambahan dari browser." }
    ];
    map.forEach(({ kind, el, empty }) => {
      if (!el) return;
      const items = customMedia.filter((m) => m.kind === kind);
      if (!items.length) {
        el.innerHTML = `<p style="font-size:0.78rem;color:#6c5344">${empty}</p>`;
        return;
      }
      el.innerHTML = items
        .map(
          (item) => `
            <div class="studio-item">
              <span>${escapeHtml(item.title)}</span>
              <button class="subtle-pill-btn" data-delete-id="${escapeHtml(item.id)}">Hapus</button>
            </div>
          `
        )
        .join("");
    });
  }

  function renderAll() {
    renderPhotos();
    renderVideos();
    renderPlaylist();
    renderStudioLists();
  }

  // ---------------------------------------------------------------------------
  // Music Player (Audio + Built-in Lo-Fi Synth)
  // ---------------------------------------------------------------------------
  function stopSynth() {
    if (synthTimer) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
    if (synthGain && synthCtx) {
      try {
        synthGain.gain.setTargetAtTime(0.0001, synthCtx.currentTime, 0.08);
      } catch {}
    }
  }

  function playSynthNote(freq, duration = 0.55) {
    if (!synthCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      synthCtx = new AudioCtx();
    }
    if (synthCtx.state === "suspended") synthCtx.resume().catch(() => {});

    const now = synthCtx.currentTime;
    const osc = synthCtx.createOscillator();
    const osc2 = synthCtx.createOscillator();
    const gain = synthCtx.createGain();
    synthGain = gain;

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const subGain = synthCtx.createGain();
    subGain.gain.value = 0.14;
    osc.connect(gain);
    osc2.connect(subGain);
    subGain.connect(gain);
    gain.connect(synthCtx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.06);
    osc2.stop(now + duration + 0.06);
  }

  function startSynth() {
    stopSynth();
    const melody = [
      261.63, 261.63, 293.66, 261.63, 349.23, 329.63, 0,
      261.63, 261.63, 293.66, 261.63, 392.0, 349.23, 0,
      261.63, 261.63, 523.25, 440.0, 349.23, 329.63, 293.66, 0,
      466.16, 466.16, 440.0, 349.23, 392.0, 349.23, 0
    ];

    const stepTick = () => {
      const freq = melody[synthStep % melody.length];
      if (freq > 0) playSynthNote(freq, 0.58);
      synthStep += 1;
      synthElapsed = (synthElapsed + 0.6) % SYNTH_DURATION;
      updateProgressUI(synthElapsed, SYNTH_DURATION);
    };

    stepTick();
    synthTimer = setInterval(stepTick, 600);
  }

  function updateProgressUI(current, total) {
    const curEl = document.getElementById("currentTimeText");
    const durEl = document.getElementById("durationText");
    const slider = document.getElementById("progressSlider");
    if (curEl) curEl.textContent = formatTime(current);
    if (durEl) durEl.textContent = formatTime(total);
    if (slider) slider.value = total > 0 ? String(Math.round((current / total) * 100)) : "0";
  }

  function updatePlayerUI() {
    const track = playlist[currentTrackIndex];
    if (!track) return;

    document.getElementById("currentTrackTitle").textContent = track.title;
    document.getElementById("currentTrackArtist").textContent = track.artist || "Playlist";
    document.getElementById("trackSourceBadge").textContent = track.isSynth ? "Built-in" : "MP3";
    document.getElementById("miniTrackTitle").textContent = track.title;
    document.getElementById("miniTrackState").textContent = isPlaying ? "Sedang diputar" : "Klik untuk putar";

    const icon = isPlaying ? "⏸" : "▶";
    document.getElementById("playPauseBtn").textContent = icon;
    document.getElementById("miniPlayBtn").textContent = icon;
    document.getElementById("vinylDisc").classList.toggle("is-spinning", isPlaying);

    if (track.isSynth) updateProgressUI(synthElapsed, SYNTH_DURATION);
  }

  async function playTrack(idx = currentTrackIndex) {
    if (!playlist.length) return;
    currentTrackIndex = ((idx % playlist.length) + playlist.length) % playlist.length;
    const track = playlist[currentTrackIndex];

    stopSynth();
    audioEl.pause();

    if (track.isSynth) {
      isPlaying = true;
      startSynth();
      renderPlaylist();
      return;
    }

    if (audioEl.src !== new URL(track.src, window.location.href).href) {
      audioEl.src = track.src;
    }

    try {
      await audioEl.play();
      isPlaying = true;
    } catch {
      isPlaying = false;
    }
    renderPlaylist();
  }

  function pauseMusic() {
    stopSynth();
    audioEl.pause();
    isPlaying = false;
    renderPlaylist();
  }

  function togglePlay() {
    if (isPlaying) pauseMusic();
    else playTrack(currentTrackIndex);
  }

  audioEl.addEventListener("timeupdate", () => {
    const track = playlist[currentTrackIndex];
    if (track && !track.isSynth) updateProgressUI(audioEl.currentTime, audioEl.duration || 0);
  });

  audioEl.addEventListener("ended", () => playTrack(currentTrackIndex + 1));

  // ---------------------------------------------------------------------------
  // Confetti
  // ---------------------------------------------------------------------------
  const confettiCanvas = document.getElementById("confettiCanvas");
  const cCtx = confettiCanvas.getContext("2d");
  let particles = [];
  let confettiRaf = null;

  function resizeCanvas() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  function launchConfetti(count = 95) {
    const colors = ["#d8b27c", "#f3e3cc", "#8c5332", "#c87d55", "#a34a3e", "#f7f0e2"];
    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: Math.random() * confettiCanvas.width,
        y: -15 - Math.random() * 110,
        vx: (Math.random() - 0.5) * 4.2,
        vy: 2.2 + Math.random() * 3.8,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        color: colors[i % colors.length],
        life: 140 + Math.random() * 90
      });
    }
    if (!confettiRaf) tickConfetti();
  }

  function tickConfetti() {
    cCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    particles = particles.filter((p) => p.life > 0 && p.y < confettiCanvas.height + 24);
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04;
      p.rot += p.vRot;
      p.life -= 1;
      cCtx.save();
      cCtx.translate(p.x, p.y);
      cCtx.rotate(p.rot);
      cCtx.fillStyle = p.color;
      cCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      cCtx.restore();
    });
    if (particles.length > 0) confettiRaf = requestAnimationFrame(tickConfetti);
    else confettiRaf = null;
  }

  // ---------------------------------------------------------------------------
  // Lightbox
  // ---------------------------------------------------------------------------
  function openLightboxByIndex(idx) {
    if (!lightboxItems.length) return;
    lightboxIndex = ((idx % lightboxItems.length) + lightboxItems.length) % lightboxItems.length;
    const item = lightboxItems[lightboxIndex];
    document.getElementById("lightboxImg").src = item.src;
    document.getElementById("lightboxImg").alt = item.title || "";
    document.getElementById("lightboxTitle").textContent = item.title || "Kenangan";
    document.getElementById("lightboxCaption").textContent = item.caption || "";
    document.getElementById("lightboxModal").classList.remove("hidden");
  }

  function openLightboxBySrc(src) {
    const idx = lightboxItems.findIndex((p) => p.src === src);
    if (idx >= 0) {
      openLightboxByIndex(idx);
    } else {
      document.getElementById("lightboxImg").src = src;
      document.getElementById("lightboxTitle").textContent = "Kenangan Spesial";
      document.getElementById("lightboxCaption").textContent = "";
      document.getElementById("lightboxModal").classList.remove("hidden");
    }
  }

  function closeLightbox() {
    document.getElementById("lightboxModal").classList.add("hidden");
  }

  // ---------------------------------------------------------------------------
  // Studio Modal & File Upload
  // ---------------------------------------------------------------------------
  function openStudio(tab = "photo") {
    document.getElementById("studioModal").classList.remove("hidden");
    document.querySelectorAll(".studio-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.studioTab === tab);
    });
    document.querySelectorAll(".studio-pane").forEach((p) => {
      p.classList.toggle("active", p.dataset.pane === tab);
    });
  }

  function closeStudio() {
    document.getElementById("studioModal").classList.add("hidden");
  }

  async function handleFilesUpload(fileList, kind) {
    const files = Array.from(fileList || []);
    for (const file of files) {
      const id = `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const titleInput = kind === "music" ? document.getElementById("newMusicTitle").value.trim() : "";
      const title = titleInput || cleanFilename(file.name);
      const caption =
        kind === "photo"
          ? document.getElementById("newPhotoCaption").value.trim() || "Momen kenangan spesial ✨"
          : kind === "video"
          ? document.getElementById("newVideoCaption").value.trim() || "Video kenangan seru"
          : "";
      const artist = kind === "music" ? document.getElementById("newMusicArtist").value.trim() || "Playlist Kita" : "";

      const record = { id, kind, title, caption, artist, blob: file, createdAt: Date.now() };
      await addCustomMediaToDB(record);
      customMedia.push({ ...record, objectUrl: URL.createObjectURL(file) });
    }
    renderAll();
  }

  function downloadMediaJs() {
    const payload = {
      photos: getAllPhotos().filter((p) => p.source !== "browser").map(({ src, title, caption, category, dateLabel }) => ({
        src, title, caption, category: category || "adventure", dateLabel: dateLabel || "Special"
      })),
      videos: getAllVideos().filter((v) => v.source !== "browser").map(({ src, title, caption }) => ({
        src, title, caption
      })),
      music: getAllTracks().filter((t) => !t.isSynth && t.source !== "browser").map(({ src, title, artist }) => ({
        src, title, artist
      }))
    };
    const content = `// Auto-generated media.js\nwindow.BIRTHDAY_CONFIG = ${JSON.stringify(payload, null, 2)};\n`;
    const blob = new Blob([content], { type: "application/javascript" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "media.js";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------------------------------------------------------------------------
  // Event Binding
  // ---------------------------------------------------------------------------
  function bindEvents() {
    const openGift = () => {
      const gate = document.getElementById("introGate");
      gate.classList.add("is-closing");
      launchConfetti(110);
      if (!isPlaying) playTrack(0);
    };

    document.getElementById("openGiftBtn").addEventListener("click", openGift);
    document.getElementById("openGiftBoxTrigger").addEventListener("click", openGift);

    // Interactive Cupcake Candle
    let candleOut = false;
    document.getElementById("cupcakeBtn").addEventListener("click", () => {
      candleOut = !candleOut;
      document.getElementById("cupcakeFlame").classList.toggle("is-out", candleOut);
      document.getElementById("cupcakeHint").textContent = candleOut
        ? "Yeay! Make a wish ✨ (klik lagi buat nyalain)"
        : "Tap cupcake buat tiup lilin";
      if (candleOut) launchConfetti(80);
    });

    // Music Controls
    document.getElementById("playPauseBtn").addEventListener("click", togglePlay);
    document.getElementById("miniPlayBtn").addEventListener("click", togglePlay);
    document.getElementById("prevTrackBtn").addEventListener("click", () => playTrack(currentTrackIndex - 1));
    document.getElementById("nextTrackBtn").addEventListener("click", () => playTrack(currentTrackIndex + 1));

    document.getElementById("miniScrollToMusic").addEventListener("click", () => {
      document.getElementById("song-section").scrollIntoView({ behavior: "smooth" });
    });

    document.getElementById("progressSlider").addEventListener("input", (e) => {
      const track = playlist[currentTrackIndex];
      const pct = Number(e.target.value) / 100;
      if (track && !track.isSynth && audioEl.duration) {
        audioEl.currentTime = audioEl.duration * pct;
      } else if (track && track.isSynth) {
        synthElapsed = SYNTH_DURATION * pct;
        updateProgressUI(synthElapsed, SYNTH_DURATION);
      }
    });

    document.getElementById("playlistList").addEventListener("click", (e) => {
      const li = e.target.closest(".playlist-item");
      if (li) playTrack(Number(li.dataset.trackIdx));
    });

    // Gallery & Scrapbook Photo Lightbox
    document.getElementById("photoGrid").addEventListener("click", (e) => {
      const card = e.target.closest(".star-frame-card");
      if (card) openLightboxByIndex(Number(card.dataset.photoIdx));
    });

    document.querySelectorAll("[data-open-src]").forEach((el) => {
      el.addEventListener("click", () => openLightboxBySrc(el.dataset.openSrc));
    });

    document.getElementById("closeLightboxBtn").addEventListener("click", closeLightbox);
    document.getElementById("lightboxPrevBtn").addEventListener("click", () => openLightboxByIndex(lightboxIndex - 1));
    document.getElementById("lightboxNextBtn").addEventListener("click", () => openLightboxByIndex(lightboxIndex + 1));
    document.querySelector('[data-close="lightbox"]').addEventListener("click", closeLightbox);

    // Studio triggers
    document.querySelectorAll(".studio-trigger").forEach((btn) => {
      btn.addEventListener("click", () => openStudio(btn.dataset.tab || "photo"));
    });
    document.getElementById("closeStudioBtn").addEventListener("click", closeStudio);
    document.querySelector('[data-close="studio"]').addEventListener("click", closeStudio);

    document.querySelectorAll(".studio-tab").forEach((tab) => {
      tab.addEventListener("click", () => openStudio(tab.dataset.studioTab));
    });

    document.getElementById("pickPhotoBtn").addEventListener("click", () => document.getElementById("photoFileInput").click());
    document.getElementById("pickVideoBtn").addEventListener("click", () => document.getElementById("videoFileInput").click());
    document.getElementById("pickMusicBtn").addEventListener("click", () => document.getElementById("musicFileInput").click());

    document.getElementById("photoFileInput").addEventListener("change", (e) => handleFilesUpload(e.target.files, "photo"));
    document.getElementById("videoFileInput").addEventListener("change", (e) => handleFilesUpload(e.target.files, "video"));
    document.getElementById("musicFileInput").addEventListener("change", (e) => handleFilesUpload(e.target.files, "music"));

    document.getElementById("studioModal").addEventListener("click", async (e) => {
      const del = e.target.closest("[data-delete-id]");
      if (del) {
        await deleteCustomMediaFromDB(del.dataset.deleteId);
        customMedia = customMedia.filter((m) => m.id !== del.dataset.deleteId);
        renderAll();
      }
    });

    document.getElementById("downloadMediaJsBtn").addEventListener("click", downloadMediaJs);

    // Preview mode toggle
    const previewBtn = document.getElementById("togglePreviewModeBtn");
    if (localStorage.getItem(PREVIEW_MODE_KEY) === "1") {
      document.body.classList.add("preview-mode");
      previewBtn.textContent = "Tampilkan Tombol Edit";
    }
    previewBtn.addEventListener("click", () => {
      const active = document.body.classList.toggle("preview-mode");
      localStorage.setItem(PREVIEW_MODE_KEY, active ? "1" : "0");
      previewBtn.textContent = active ? "Tampilkan Tombol Edit" : "Mode Siap Kirim";
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeLightbox();
        closeStudio();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
        e.preventDefault();
        openStudio("photo");
      }
    });
  }

  async function init() {
    customMedia = await loadCustomMediaFromDB();
    renderAll();
    bindEvents();
    discoverGitHubAssets();
  }

  init();
})();
