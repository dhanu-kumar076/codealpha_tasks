(function () {
  "use strict";

  // DOM References
  const audioEl = document.getElementById("audioElement");
  const vinylDisc = document.getElementById("vinylDisc");
  const coverSymbol = document.getElementById("coverSymbol");
  const sourceBadge = document.getElementById("sourceBadge");
  const trackTitle = document.getElementById("trackTitle");
  const trackArtist = document.getElementById("trackArtist");
  const favBtn = document.getElementById("favBtn");

  const progressWrap = document.getElementById("progressWrap");
  const progressFill = document.getElementById("progressFill");
  const progressThumb = document.getElementById("progressThumb");
  const progressTooltip = document.getElementById("progressTooltip");
  const currentTimeEl = document.getElementById("currentTime");
  const durationTimeEl = document.getElementById("durationTime");

  const playPauseBtn = document.getElementById("playPauseBtn");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const repeatBtn = document.getElementById("repeatBtn");

  const muteBtn = document.getElementById("muteBtn");
  const volumeSlider = document.getElementById("volumeSlider");
  const volumeValue = document.getElementById("volumeValue");
  const autoplayCheckbox = document.getElementById("autoplayCheckbox");

  const playlistToggle = document.getElementById("playlistToggle");
  const playlistCard = document.getElementById("playlistCard");
  const playlistCount = document.getElementById("playlistCount");
  const playlistList = document.getElementById("playlistList");
  const fileInput = document.getElementById("fileInput");
  const dropZone = document.getElementById("dropZone");

  const visualizer = document.getElementById("visualizer");
  const vizCtx = visualizer.getContext("2d");

  // Audio engines
  const synth = new window.SynthEngine();

  // Application state
  const state = {
    tracks: [...window.BUILTIN_TRACKS],
    currentIndex: 0,
    isPlaying: false,
    volume: 0.75,
    lastVolume: 0.75,
    muted: false,
    shuffle: false,
    repeatMode: "all", // "off" | "all" | "one"
    autoplay: true,
    favorites: new Set(),
    isDraggingProgress: false,
    dragRatio: 0
  };

  // Pre-allocated frequency buffer for visualizer
  const freqData = new Uint8Array(32);

  // Format seconds -> m:ss
  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function currentTrack() {
    return state.tracks[state.currentIndex];
  }

  function isLocalTrack(track) {
    return track && track.source === "file";
  }

  function getCurrentTime() {
    const track = currentTrack();
    if (!track) return 0;
    return isLocalTrack(track) ? audioEl.currentTime || 0 : synth.getCurrentTime();
  }

  function getDuration() {
    const track = currentTrack();
    if (!track) return 0;
    if (isLocalTrack(track)) {
      return Number.isFinite(audioEl.duration) ? audioEl.duration : track.duration || 0;
    }
    return synth.getDuration();
  }

  // Theme update based on active track
  function applyTrackTheme(track) {
    const root = document.documentElement.style;
    root.setProperty("--accent-1", track.accent1 || "#ff7a59");
    root.setProperty("--accent-2", track.accent2 || "#ffb347");
    root.setProperty("--accent-glow", track.glow || "rgba(255, 122, 89, 0.35)");
  }

  function loadTrack(index, shouldPlay = false) {
    if (state.tracks.length === 0) return;
    const normalized = ((index % state.tracks.length) + state.tracks.length) % state.tracks.length;
    state.currentIndex = normalized;
    const track = currentTrack();

    // Stop both engines before switching
    synth.pause();
    audioEl.pause();

    if (isLocalTrack(track)) {
      audioEl.src = track.url;
      audioEl.currentTime = 0;
      audioEl.volume = state.muted ? 0 : state.volume;
      sourceBadge.textContent = "Local Audio";
    } else {
      audioEl.removeAttribute("src");
      audioEl.load();
      synth.load(track);
      synth.setVolume(state.volume);
      synth.setMuted(state.muted);
      sourceBadge.textContent = "Studio Synth";
    }

    // Update UI text & visuals
    trackTitle.textContent = track.title;
    trackArtist.textContent = track.artist;
    coverSymbol.textContent = track.symbol || "♪";
    applyTrackTheme(track);
    updateFavoriteUI();
    updateProgressUI(0, track.duration || 0);
    renderPlaylist();

    if (shouldPlay) {
      play();
    } else {
      state.isPlaying = false;
      updatePlayStateUI();
    }
  }

  function play() {
    const track = currentTrack();
    if (!track) return;

    if (isLocalTrack(track)) {
      audioEl.volume = state.muted ? 0 : state.volume;
      audioEl.play().catch((err) => {
        console.warn("Playback prevented:", err);
        state.isPlaying = false;
        updatePlayStateUI();
      });
    } else {
      synth.play();
    }
    state.isPlaying = true;
    updatePlayStateUI();
  }

  function pause() {
    const track = currentTrack();
    if (!track) return;

    if (isLocalTrack(track)) {
      audioEl.pause();
    } else {
      synth.pause();
    }
    state.isPlaying = false;
    updatePlayStateUI();
  }

  function togglePlayPause() {
    if (state.isPlaying) {
      pause();
    } else {
      play();
    }
  }

  function seekToRatio(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const dur = getDuration();
    if (dur <= 0) return;
    const target = clamped * dur;
    const track = currentTrack();

    if (isLocalTrack(track)) {
      audioEl.currentTime = target;
    } else {
      synth.seek(target);
    }
    updateProgressUI(target, dur);
  }

  function getRandomNextIndex() {
    if (state.tracks.length <= 1) return state.currentIndex;
    let next;
    do {
      next = Math.floor(Math.random() * state.tracks.length);
    } while (next === state.currentIndex);
    return next;
  }

  function playNext(fromAutoEnd = false) {
    if (state.tracks.length === 0) return;

    if (fromAutoEnd && state.repeatMode === "one") {
      seekToRatio(0);
      play();
      return;
    }

    if (fromAutoEnd && !state.autoplay && state.repeatMode !== "all") {
      state.isPlaying = false;
      updatePlayStateUI();
      return;
    }

    const isLast = state.currentIndex === state.tracks.length - 1;
    if (fromAutoEnd && !state.shuffle && isLast && state.repeatMode === "off") {
      state.isPlaying = false;
      updatePlayStateUI();
      return;
    }

    if (fromAutoEnd && !state.autoplay && state.repeatMode === "off") {
      state.isPlaying = false;
      updatePlayStateUI();
      return;
    }

    const nextIdx = state.shuffle ? getRandomNextIndex() : state.currentIndex + 1;
    loadTrack(nextIdx, true);
  }

  function playPrev() {
    if (state.tracks.length === 0) return;
    // If more than 3 seconds into the song, restart it
    if (getCurrentTime() > 3) {
      seekToRatio(0);
      return;
    }
    const prevIdx = state.shuffle ? getRandomNextIndex() : state.currentIndex - 1;
    loadTrack(prevIdx, true);
  }

  function handleTrackEnded() {
    if (state.repeatMode === "one") {
      seekToRatio(0);
      play();
      return;
    }
    if (state.autoplay) {
      playNext(true);
    } else {
      state.isPlaying = false;
      updatePlayStateUI();
    }
  }

  // Wire ended events
  synth.onEnded = handleTrackEnded;
  audioEl.addEventListener("ended", handleTrackEnded);
  audioEl.addEventListener("loadedmetadata", () => {
    const track = currentTrack();
    if (isLocalTrack(track) && Number.isFinite(audioEl.duration)) {
      track.duration = audioEl.duration;
      durationTimeEl.textContent = formatTime(audioEl.duration);
      renderPlaylist();
    }
  });

  // Volume & Mute
  function applyVolumeUI() {
    const effective = state.muted ? 0 : state.volume;
    const pct = Math.round(effective * 100);
    volumeSlider.value = String(effective);
    volumeSlider.style.setProperty("--vol-pct", `${pct}%`);
    volumeValue.textContent = `${pct}%`;

    if (effective === 0) {
      muteBtn.dataset.state = "muted";
      muteBtn.setAttribute("aria-label", "Unmute");
    } else if (effective < 0.45) {
      muteBtn.dataset.state = "low";
      muteBtn.setAttribute("aria-label", "Mute");
    } else {
      muteBtn.dataset.state = "high";
      muteBtn.setAttribute("aria-label", "Mute");
    }
  }

  function setVolume(val) {
    const clamped = Math.max(0, Math.min(1, Number(val)));
    state.volume = clamped;
    if (clamped > 0) {
      state.lastVolume = clamped;
      state.muted = false;
    } else {
      state.muted = true;
    }
    audioEl.volume = state.muted ? 0 : state.volume;
    synth.setVolume(state.volume);
    synth.setMuted(state.muted);
    applyVolumeUI();
  }

  function toggleMute() {
    if (state.muted || state.volume === 0) {
      state.muted = false;
      if (state.volume === 0) state.volume = state.lastVolume || 0.75;
    } else {
      state.muted = true;
    }
    audioEl.volume = state.muted ? 0 : state.volume;
    synth.setMuted(state.muted);
    applyVolumeUI();
  }

  // UI Sync helpers
  function updatePlayStateUI() {
    playPauseBtn.classList.toggle("playing", state.isPlaying);
    playPauseBtn.setAttribute("aria-label", state.isPlaying ? "Pause" : "Play");
    vinylDisc.classList.toggle("playing", state.isPlaying);

    // Sync equalizer animation in playlist
    const items = playlistList.querySelectorAll(".playlist-item");
    items.forEach((el, idx) => {
      el.classList.toggle("playing", state.isPlaying && idx === state.currentIndex);
    });
  }

  function updateFavoriteUI() {
    const track = currentTrack();
    const isFav = track ? state.favorites.has(track.id) : false;
    favBtn.classList.toggle("active", isFav);
    favBtn.setAttribute("aria-pressed", String(isFav));
  }

  function updateProgressUI(current, duration) {
    const safeDur = duration > 0 ? duration : 0;
    const pct = safeDur > 0 ? Math.min(100, Math.max(0, (current / safeDur) * 100)) : 0;
    progressFill.style.width = `${pct}%`;
    progressThumb.style.left = `${pct}%`;
    progressWrap.setAttribute("aria-valuenow", String(Math.round(pct)));
    currentTimeEl.textContent = formatTime(current);
    durationTimeEl.textContent = formatTime(safeDur);
  }

  function updateShuffleRepeatUI() {
    shuffleBtn.classList.toggle("active", state.shuffle);
    shuffleBtn.setAttribute("aria-pressed", String(state.shuffle));

    const repeatActive = state.repeatMode !== "off";
    repeatBtn.classList.toggle("active", repeatActive);
    repeatBtn.dataset.mode = state.repeatMode;
    repeatBtn.setAttribute("aria-label", `Repeat mode: ${state.repeatMode}`);
  }

  function cycleRepeatMode() {
    const order = ["off", "all", "one"];
    const nextIdx = (order.indexOf(state.repeatMode) + 1) % order.length;
    state.repeatMode = order[nextIdx];
    updateShuffleRepeatUI();
  }

  // Playlist rendering
  function renderPlaylist() {
    playlistCount.textContent = `${state.tracks.length} ${state.tracks.length === 1 ? "track" : "tracks"}`;
    playlistList.innerHTML = "";

    state.tracks.forEach((track, idx) => {
      const item = document.createElement("div");
      item.className = "playlist-item";
      item.setAttribute("role", "option");
      item.setAttribute("tabindex", "0");
      const isActive = idx === state.currentIndex;
      item.setAttribute("aria-selected", String(isActive));
      if (isActive) {
        item.classList.add("active");
        if (state.isPlaying) item.classList.add("playing");
      }

      const thumb = document.createElement("div");
      thumb.className = "item-thumb";
      thumb.style.background = `linear-gradient(135deg, ${track.accent1}, ${track.accent2})`;
      thumb.innerHTML = `
        <span class="item-symbol" aria-hidden="true">${track.symbol || "♪"}</span>
        <span class="eq-bars" aria-hidden="true"><span></span><span></span><span></span></span>
      `;

      const info = document.createElement("div");
      info.className = "item-info";
      const titleEl = document.createElement("div");
      titleEl.className = "item-title";
      titleEl.textContent = track.title;
      const artistEl = document.createElement("div");
      artistEl.className = "item-artist";
      artistEl.textContent = track.artist;
      info.append(titleEl, artistEl);

      const right = document.createElement("div");
      right.className = "item-right";

      const durEl = document.createElement("span");
      durEl.className = "item-duration";
      durEl.textContent = track.duration > 0 ? formatTime(track.duration) : "--:--";
      right.appendChild(durEl);

      if (isLocalTrack(track)) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "remove-track-btn";
        removeBtn.setAttribute("aria-label", `Remove ${track.title}`);
        removeBtn.title = "Remove track";
        removeBtn.textContent = "×";
        removeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          removeTrack(idx);
        });
        right.appendChild(removeBtn);
      }

      item.append(thumb, info, right);

      const selectTrack = () => {
        if (idx === state.currentIndex) {
          togglePlayPause();
        } else {
          loadTrack(idx, true);
        }
      };

      item.addEventListener("click", selectTrack);
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectTrack();
        }
      });

      playlistList.appendChild(item);
    });
  }

  function removeTrack(index) {
    const removed = state.tracks[index];
    if (!removed) return;
    if (removed.url) URL.revokeObjectURL(removed.url);

    state.tracks.splice(index, 1);

    if (state.tracks.length === 0) {
      pause();
      return;
    }

    if (index === state.currentIndex) {
      const nextIdx = Math.min(index, state.tracks.length - 1);
      loadTrack(nextIdx, state.isPlaying);
    } else if (index < state.currentIndex) {
      state.currentIndex--;
      renderPlaylist();
    } else {
      renderPlaylist();
    }
  }

  // Local audio file upload / drag-and-drop
  const localPalettes = [
    ["#38bdf8", "#818cf8", "rgba(56, 189, 248, 0.35)"],
    ["#fb7185", "#f59e0b", "rgba(251, 113, 133, 0.35)"],
    ["#34d399", "#06b6d4", "rgba(52, 211, 153, 0.35)"],
    ["#c084fc", "#f472b6", "rgba(192, 132, 252, 0.35)"]
  ];

  function parseFileMeta(fileName) {
    const clean = fileName.replace(/\.[^/.]+$/, "").replace(/[_]+/g, " ").trim();
    const parts = clean.split(" - ");
    if (parts.length >= 2) {
      return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
    }
    return { artist: "Local File", title: clean || "Untitled Track" };
  }

  function addAudioFiles(fileList) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(f.name));
    if (files.length === 0) return;

    const firstNewIndex = state.tracks.length;
    files.forEach((file, i) => {
      const meta = parseFileMeta(file.name);
      const pal = localPalettes[(firstNewIndex + i) % localPalettes.length];
      const url = URL.createObjectURL(file);

      const newTrack = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: meta.title,
        artist: meta.artist,
        duration: 0,
        symbol: "♫",
        accent1: pal[0],
        accent2: pal[1],
        glow: pal[2],
        source: "file",
        url
      };

      // Probe duration quietly
      const probe = new Audio();
      probe.preload = "metadata";
      probe.src = url;
      probe.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(probe.duration)) {
          newTrack.duration = probe.duration;
          renderPlaylist();
        }
      });

      state.tracks.push(newTrack);
    });

    renderPlaylist();
    loadTrack(firstNewIndex, true);
  }

  // Progress bar interaction (click + drag + hover tooltip)
  function getRatioFromEvent(e) {
    const rect = progressWrap.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  }

  progressWrap.addEventListener("pointerdown", (e) => {
    state.isDraggingProgress = true;
    progressWrap.classList.add("dragging");
    progressWrap.setPointerCapture(e.pointerId);
    state.dragRatio = getRatioFromEvent(e);
    const dur = getDuration();
    updateProgressUI(state.dragRatio * dur, dur);
  });

  progressWrap.addEventListener("pointermove", (e) => {
    const ratio = getRatioFromEvent(e);
    const dur = getDuration();
    progressTooltip.style.left = `${ratio * 100}%`;
    progressTooltip.textContent = formatTime(ratio * dur);

    if (state.isDraggingProgress) {
      state.dragRatio = ratio;
      updateProgressUI(ratio * dur, dur);
    }
  });

  function finishDrag(e) {
    if (!state.isDraggingProgress) return;
    state.isDraggingProgress = false;
    progressWrap.classList.remove("dragging");
    if (progressWrap.hasPointerCapture(e.pointerId)) {
      progressWrap.releasePointerCapture(e.pointerId);
    }
    seekToRatio(state.dragRatio);
  }

  progressWrap.addEventListener("pointerup", finishDrag);
  progressWrap.addEventListener("pointercancel", finishDrag);

  progressWrap.addEventListener("keydown", (e) => {
    const dur = getDuration();
    if (dur <= 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      seekToRatio((getCurrentTime() + 5) / dur);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      seekToRatio((getCurrentTime() - 5) / dur);
    }
  });

  // Button Events
  playPauseBtn.addEventListener("click", togglePlayPause);
  prevBtn.addEventListener("click", playPrev);
  nextBtn.addEventListener("click", () => playNext(false));

  shuffleBtn.addEventListener("click", () => {
    state.shuffle = !state.shuffle;
    updateShuffleRepeatUI();
  });

  repeatBtn.addEventListener("click", cycleRepeatMode);

  favBtn.addEventListener("click", () => {
    const track = currentTrack();
    if (!track) return;
    if (state.favorites.has(track.id)) {
      state.favorites.delete(track.id);
    } else {
      state.favorites.add(track.id);
    }
    updateFavoriteUI();
  });

  volumeSlider.addEventListener("input", (e) => setVolume(e.target.value));
  muteBtn.addEventListener("click", toggleMute);

  autoplayCheckbox.addEventListener("change", (e) => {
    state.autoplay = e.target.checked;
  });

  playlistToggle.addEventListener("click", () => {
    const collapsed = playlistCard.classList.toggle("collapsed");
    document.querySelector(".app-shell").classList.toggle("playlist-collapsed", collapsed);
    playlistToggle.setAttribute("aria-expanded", String(!collapsed));
  });

  fileInput.addEventListener("change", (e) => {
    addAudioFiles(e.target.files);
    fileInput.value = "";
  });

  // Drag & drop support across drop zone and playlist card
  ["dragenter", "dragover"].forEach((evt) => {
    playlistCard.addEventListener(evt, (e) => {
      e.preventDefault();
      dropZone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    playlistCard.addEventListener(evt, (e) => {
      e.preventDefault();
      dropZone.classList.remove("drag-over");
    });
  });

  playlistCard.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files.length) {
      addAudioFiles(e.dataTransfer.files);
    }
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;

    if (e.code === "Space") {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key === "ArrowRight") {
      playNext(false);
    } else if (e.key === "ArrowLeft") {
      playPrev();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setVolume(state.volume + 0.05);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setVolume(state.volume - 0.05);
    } else if (e.key.toLowerCase() === "m") {
      toggleMute();
    } else if (e.key.toLowerCase() === "s") {
      state.shuffle = !state.shuffle;
      updateShuffleRepeatUI();
    } else if (e.key.toLowerCase() === "r") {
      cycleRepeatMode();
    }
  });

  // Animation loop: updates progress bar + visualizer bars
  function drawVisualizer(track, phase) {
    const w = visualizer.width;
    const h = visualizer.height;
    vizCtx.clearRect(0, 0, w, h);

    const bars = 24;
    const gap = 5;
    const barW = (w - gap * (bars - 1)) / bars;

    let hasLiveFFT = false;
    if (state.isPlaying && !isLocalTrack(track)) {
      hasLiveFFT = synth.getFrequencyData(freqData);
    }

    const grad = vizCtx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, track ? track.accent1 : "#ff7a59");
    grad.addColorStop(1, track ? track.accent2 : "#ffb347");
    vizCtx.fillStyle = grad;

    for (let i = 0; i < bars; i++) {
      let norm = 0.08;
      if (state.isPlaying) {
        if (hasLiveFFT) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / bars) * 20));
          norm = Math.max(0.1, freqData[bin] / 255);
        } else {
          // Smooth animated fallback for local audio elements
          norm =
            0.18 +
            0.55 *
              Math.abs(Math.sin(phase * 0.0042 + i * 0.52) * Math.cos(phase * 0.0021 - i * 0.3));
        }
      }

      const barH = Math.max(4, norm * (h - 6));
      const x = i * (barW + gap);
      const y = (h - barH) / 2;
      const radius = Math.min(barW / 2, barH / 2);

      vizCtx.beginPath();
      if (vizCtx.roundRect) {
        vizCtx.roundRect(x, y, barW, barH, radius);
      } else {
        vizCtx.rect(x, y, barW, barH);
      }
      vizCtx.globalAlpha = state.isPlaying ? 0.88 : 0.28;
      vizCtx.fill();
    }
    vizCtx.globalAlpha = 1;
  }

  function tick(timestamp) {
    if (!state.isDraggingProgress) {
      updateProgressUI(getCurrentTime(), getDuration());
    }
    drawVisualizer(currentTrack(), timestamp || 0);
    requestAnimationFrame(tick);
  }

  // Initialize
  applyVolumeUI();
  updateShuffleRepeatUI();
  loadTrack(0, false);
  requestAnimationFrame(tick);
})();
