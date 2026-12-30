const GALLERY_ITEMS = [
  {
    id: "arch-atrium",
    title: "Solar Atrium",
    category: "architecture",
    categoryLabel: "Architecture",
    src: "assets/images/arch-atrium.svg",
    alt: "Modern concrete museum atrium bathed in diagonal golden sunlight beams",
    caption: "Geometric skylights slicing warm afternoon sun across cast concrete and travertine stairs.",
    meta: "Plate 01 · Concrete & Daylight"
  },
  {
    id: "arch-pavilion",
    title: "Still Pavilion",
    category: "architecture",
    categoryLabel: "Architecture",
    src: "assets/images/arch-pavilion.svg",
    alt: "Curved brutalist pavilion reflected in a calm dark pool at twilight",
    caption: "Brutalist curvature mirrored across still dark water at the edge of blue hour.",
    meta: "Plate 02 · Blue Hour Study"
  },
  {
    id: "nature-ridges",
    title: "Nordic Mist",
    category: "nature",
    categoryLabel: "Nature",
    src: "assets/images/nature-ridges.svg",
    alt: "Layered pine ridges emerging through cool slate blue and amber morning mist",
    caption: "Layered boreal ridgelines emerging softly through drifting dawn mist and amber light.",
    meta: "Plate 03 · Dawn Horizon"
  },
  {
    id: "nature-basalt",
    title: "Basalt Tide",
    category: "nature",
    categoryLabel: "Nature",
    src: "assets/images/nature-basalt.svg",
    alt: "Volcanic basalt sea stacks standing in silky long-exposure Atlantic water",
    caption: "Volcanic sea stacks anchored in long-exposure Atlantic surf under silver overcast skies.",
    meta: "Plate 04 · Long Exposure"
  },
  {
    id: "minimal-vessel",
    title: "Terracotta & Sphere",
    category: "minimal",
    categoryLabel: "Minimal",
    src: "assets/images/minimal-vessel.svg",
    alt: "Matte terracotta vessel and limestone sphere casting crisp diagonal shadows",
    caption: "Matte stoneware and carved limestone resting in quiet diagonal afternoon shadow.",
    meta: "Plate 05 · Still Life"
  },
  {
    id: "minimal-arches",
    title: "Cobalt Arches",
    category: "minimal",
    categoryLabel: "Minimal",
    src: "assets/images/minimal-arches.svg",
    alt: "Fluted white plaster arches framed against a deep cobalt blue sky",
    caption: "Fluted plaster colonnade rhythm set sharply against an unbroken Mediterranean sky.",
    meta: "Plate 06 · Form & Shadow"
  },
  {
    id: "abstract-glass",
    title: "Amber Refraction",
    category: "abstract",
    categoryLabel: "Abstract",
    src: "assets/images/abstract-glass.svg",
    alt: "Macro view of translucent amber, indigo, and ivory swirled liquid glass",
    caption: "Translucent waves of amber and indigo blown glass bending light into fluid ribbons.",
    meta: "Plate 07 · Macro Glass"
  },
  {
    id: "abstract-paper",
    title: "Sculpted Paper",
    category: "abstract",
    categoryLabel: "Abstract",
    src: "assets/images/abstract-paper.svg",
    alt: "Layered sculpted paper ribbons in sand, charcoal, and burnt sienna",
    caption: "Side-lit folds of tactile cotton paper casting deep shadows in sand and sienna.",
    meta: "Plate 08 · Material Relief"
  }
];

const state = {
  activeCategory: "all",
  searchQuery: "",
  filteredItems: [...GALLERY_ITEMS],
  lightboxOpen: false,
  currentIndex: 0,
  isZoomed: false,
  autoplayTimer: null,
  lastFocusedElement: null
};

const dom = {
  galleryGrid: document.getElementById("galleryGrid"),
  emptyState: document.getElementById("emptyState"),
  filterBar: document.getElementById("filterBar"),
  searchInput: document.getElementById("searchInput"),
  resultsStatus: document.getElementById("resultsStatus"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  openSlideshowBtn: document.getElementById("openSlideshowBtn"),
  lightbox: document.getElementById("lightbox"),
  lightboxImg: document.getElementById("lightboxImg"),
  lightboxImageFrame: document.getElementById("lightboxImageFrame"),
  lightboxTitle: document.getElementById("lightboxTitle"),
  lightboxDesc: document.getElementById("lightboxDesc"),
  lightboxMeta: document.getElementById("lightboxMeta"),
  lightboxCategory: document.getElementById("lightboxCategory"),
  lightboxCounter: document.getElementById("lightboxCounter"),
  lightboxPrevBtn: document.getElementById("lightboxPrevBtn"),
  lightboxNextBtn: document.getElementById("lightboxNextBtn"),
  lightboxCloseBtn: document.getElementById("lightboxCloseBtn"),
  lightboxZoomBtn: document.getElementById("lightboxZoomBtn"),
  lightboxAutoplayBtn: document.getElementById("lightboxAutoplayBtn"),
  lightboxThumbs: document.getElementById("lightboxThumbs")
};

function updateCategoryCounts() {
  const counts = { all: GALLERY_ITEMS.length };
  for (const item of GALLERY_ITEMS) {
    counts[item.category] = (counts[item.category] || 0) + 1;
  }
  document.querySelectorAll("[data-count-for]").forEach((badge) => {
    const key = badge.dataset.countFor;
    badge.textContent = counts[key] ?? 0;
  });
}

function getFilteredItems() {
  const query = state.searchQuery.trim().toLowerCase();
  return GALLERY_ITEMS.filter((item) => {
    const matchesCategory =
      state.activeCategory === "all" || item.category === state.activeCategory;
    if (!matchesCategory) return false;
    if (!query) return true;
    return (
      item.title.toLowerCase().includes(query) ||
      item.categoryLabel.toLowerCase().includes(query) ||
      item.caption.toLowerCase().includes(query) ||
      item.meta.toLowerCase().includes(query)
    );
  });
}

function renderGallery() {
  state.filteredItems = getFilteredItems();
  const total = GALLERY_ITEMS.length;
  const visible = state.filteredItems.length;

  dom.resultsStatus.textContent = `Showing ${visible} of ${total} plates`;
  dom.openSlideshowBtn.disabled = visible === 0;

  if (visible === 0) {
    dom.galleryGrid.innerHTML = "";
    dom.emptyState.hidden = false;
    return;
  }

  dom.emptyState.hidden = true;

  const fragment = document.createDocumentFragment();
  state.filteredItems.forEach((item, index) => {
    const article = document.createElement("article");
    article.className = "gallery-card";
    article.style.animationDelay = `${Math.min(index * 45, 270)}ms`;

    article.innerHTML = `
      <button type="button" class="card-trigger" data-index="${index}" aria-label="Open ${item.title} in lightbox">
        <div class="card-media">
          <img src="${item.src}" alt="${item.alt}" loading="lazy" />
          <div class="card-overlay">
            <div class="overlay-top">
              <span class="expand-badge" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <polyline points="9 21 3 21 3 15"></polyline>
                  <line x1="21" y1="3" x2="14" y2="10"></line>
                  <line x1="3" y1="21" x2="10" y2="14"></line>
                </svg>
              </span>
            </div>
            <div class="overlay-bottom">
              <span class="overlay-kicker">${item.meta}</span>
              <p class="overlay-caption">${item.caption}</p>
            </div>
          </div>
        </div>
        <div class="card-footer">
          <h2 class="card-title">${item.title}</h2>
          <span class="card-tag">${item.categoryLabel}</span>
        </div>
      </button>
    `;

    fragment.appendChild(article);
  });

  dom.galleryGrid.replaceChildren(fragment);
}

function renderLightboxThumbnails() {
  const fragment = document.createDocumentFragment();
  state.filteredItems.forEach((item, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "thumb-btn";
    if (index === state.currentIndex) {
      btn.classList.add("is-active");
    }
    btn.dataset.thumbIndex = String(index);
    btn.setAttribute("aria-label", `View ${item.title}`);
    btn.innerHTML = `<img src="${item.src}" alt="" />`;
    fragment.appendChild(btn);
  });
  dom.lightboxThumbs.replaceChildren(fragment);
}

function setZoom(zoomed) {
  state.isZoomed = zoomed;
  dom.lightboxImageFrame.classList.toggle("is-zoomed", zoomed);
  dom.lightboxZoomBtn.setAttribute("aria-pressed", String(zoomed));
}

function updateLightboxView(withTransition = true) {
  const items = state.filteredItems;
  if (!items.length) return;

  const item = items[state.currentIndex];
  const singleItem = items.length <= 1;

  dom.lightboxPrevBtn.disabled = singleItem;
  dom.lightboxNextBtn.disabled = singleItem;
  setZoom(false);

  const applyContent = () => {
    dom.lightboxImg.src = item.src;
    dom.lightboxImg.alt = item.alt;
    dom.lightboxTitle.textContent = item.title;
    dom.lightboxDesc.textContent = item.caption;
    dom.lightboxMeta.textContent = item.meta;
    dom.lightboxCategory.textContent = item.categoryLabel;
    dom.lightboxCounter.textContent = `${state.currentIndex + 1} / ${items.length}`;

    dom.lightboxThumbs.querySelectorAll(".thumb-btn").forEach((thumb, idx) => {
      const active = idx === state.currentIndex;
      thumb.classList.toggle("is-active", active);
      if (active) {
        thumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
  };

  if (!withTransition) {
    applyContent();
    return;
  }

  dom.lightboxImageFrame.classList.add("is-transitioning");
  window.setTimeout(() => {
    applyContent();
    dom.lightboxImageFrame.classList.remove("is-transitioning");
  }, 130);
}

function openLightbox(index) {
  if (!state.filteredItems.length) return;
  state.lastFocusedElement = document.activeElement;
  state.currentIndex = Math.max(0, Math.min(index, state.filteredItems.length - 1));
  state.lightboxOpen = true;

  renderLightboxThumbnails();
  updateLightboxView(false);

  dom.lightbox.classList.add("is-open");
  dom.lightbox.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  dom.lightboxCloseBtn.focus();
}

function stopAutoplay() {
  if (state.autoplayTimer) {
    window.clearInterval(state.autoplayTimer);
    state.autoplayTimer = null;
  }
  dom.lightboxAutoplayBtn.setAttribute("aria-pressed", "false");
  dom.lightboxAutoplayBtn.setAttribute("aria-label", "Start slideshow");
}

function toggleAutoplay() {
  if (state.autoplayTimer) {
    stopAutoplay();
    return;
  }
  if (state.filteredItems.length <= 1) return;
  dom.lightboxAutoplayBtn.setAttribute("aria-pressed", "true");
  dom.lightboxAutoplayBtn.setAttribute("aria-label", "Pause slideshow");
  state.autoplayTimer = window.setInterval(() => {
    stepLightbox(1);
  }, 3200);
}

function closeLightbox() {
  stopAutoplay();
  setZoom(false);
  state.lightboxOpen = false;
  dom.lightbox.classList.remove("is-open");
  dom.lightbox.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";

  if (state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }
}

function stepLightbox(delta) {
  const count = state.filteredItems.length;
  if (count <= 1) return;
  state.currentIndex = (state.currentIndex + delta + count) % count;
  updateLightboxView(true);
}

function setActiveCategory(category) {
  state.activeCategory = category;
  dom.filterBar.querySelectorAll(".filter-btn").forEach((btn) => {
    const active = btn.dataset.category === category;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  renderGallery();
}

// Event Listeners
dom.filterBar.addEventListener("click", (event) => {
  const btn = event.target.closest(".filter-btn");
  if (!btn) return;
  setActiveCategory(btn.dataset.category);
});

dom.searchInput.addEventListener("input", (event) => {
  state.searchQuery = event.target.value;
  renderGallery();
});

dom.resetFiltersBtn.addEventListener("click", () => {
  state.searchQuery = "";
  dom.searchInput.value = "";
  setActiveCategory("all");
});

dom.openSlideshowBtn.addEventListener("click", () => {
  openLightbox(0);
});

dom.galleryGrid.addEventListener("click", (event) => {
  const trigger = event.target.closest(".card-trigger");
  if (!trigger) return;
  const index = Number(trigger.dataset.index);
  if (!Number.isNaN(index)) {
    openLightbox(index);
  }
});

dom.lightboxPrevBtn.addEventListener("click", () => stepLightbox(-1));
dom.lightboxNextBtn.addEventListener("click", () => stepLightbox(1));
dom.lightboxCloseBtn.addEventListener("click", closeLightbox);
dom.lightboxZoomBtn.addEventListener("click", () => setZoom(!state.isZoomed));
dom.lightboxAutoplayBtn.addEventListener("click", toggleAutoplay);

dom.lightboxImageFrame.addEventListener("click", () => {
  setZoom(!state.isZoomed);
});

dom.lightboxThumbs.addEventListener("click", (event) => {
  const thumb = event.target.closest(".thumb-btn");
  if (!thumb) return;
  const index = Number(thumb.dataset.thumbIndex);
  if (!Number.isNaN(index) && index !== state.currentIndex) {
    state.currentIndex = index;
    updateLightboxView(true);
  }
});

dom.lightbox.addEventListener("click", (event) => {
  if (event.target.hasAttribute("data-close-lightbox")) {
    closeLightbox();
  }
});

document.addEventListener("keydown", (event) => {
  if (!state.lightboxOpen) return;

  if (event.key === "Escape") {
    event.preventDefault();
    closeLightbox();
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    stepLightbox(-1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    stepLightbox(1);
  } else if (event.key === "z" || event.key === "Z") {
    event.preventDefault();
    setZoom(!state.isZoomed);
  } else if (event.key === " " && document.activeElement !== dom.lightboxCloseBtn) {
    if (document.activeElement?.tagName !== "BUTTON") {
      event.preventDefault();
      toggleAutoplay();
    }
  }
});

// Touch swipe navigation inside lightbox
let touchStartX = 0;
let touchStartY = 0;

dom.lightboxImageFrame.addEventListener(
  "touchstart",
  (event) => {
    if (event.changedTouches.length !== 1) return;
    touchStartX = event.changedTouches[0].clientX;
    touchStartY = event.changedTouches[0].clientY;
  },
  { passive: true }
);

dom.lightboxImageFrame.addEventListener(
  "touchend",
  (event) => {
    if (event.changedTouches.length !== 1 || state.isZoomed) return;
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      stepLightbox(dx < 0 ? 1 : -1);
    }
  },
  { passive: true }
);

// Initialize
updateCategoryCounts();
renderGallery();
