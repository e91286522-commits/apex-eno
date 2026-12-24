(() => {
  const CHANNEL_URL = "https://www.youtube.com/@APEX_.0307";
  const ADMIN_PASS = "enes3637";
  const LOCAL_PLACES_KEY = "apex-eno-custom-places-v1";
  const LANG_KEY = "apex-eno-lang";
  const THEME_KEY = "apex-eno-theme";
  const ADMIN_SESSION_KEY = "apex-eno-admin-session";

  const BUILTIN_PLACES = [
    {
      id: "atakule",
      builtin: true,
      status: "visited",
      photo: "assets/atakule.jpg",
      ytThumb: "assets/atakule-yt.jpg",
      ytCropBars: false,
      youtubeId: "buuhbtU3OLM",
      youtubeUrl: "https://www.youtube.com/watch?v=buuhbtU3OLM"
    },
    {
      id: "ankaraKalesi",
      builtin: true,
      status: "visited",
      photo: "assets/ankara-kalesi.jpg",
      ytThumb: "assets/ankara-kalesi-yt.jpg",
      ytCropBars: true,
      youtubeId: "lY4Be1D0txk",
      youtubeUrl: "https://www.youtube.com/watch?v=lY4Be1D0txk"
    }
  ];

  const I18N = window.APEX_I18N || {};
  const LANG_ORDER = ["tr", "en", "ja", "de", "fr", "es", "ar", "ru", "ko", "it"];

  let currentLang = "tr";
  let currentTheme = "system";
  let customPlaces = [];
  let cloudDb = null;
  let cloudActive = false;

  const $ = (id) => document.getElementById(id);

  function t() {
    return I18N[currentLang] || I18N.tr;
  }

  function sanitizeUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (trimmed.startsWith("assets/")) return trimmed;
    try {
      const u = new URL(trimmed);
      if (u.protocol === "https:" || u.protocol === "http:") {
        return u.href;
      }
    } catch (_) {}
    return "";
  }

  function extractYoutubeId(raw) {
    if (!raw || typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    try {
      const u = new URL(trimmed);
      if (u.hostname === "youtu.be") {
        const id = u.pathname.replace("/", "").slice(0, 11);
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : "";
      }
      if (u.hostname.endsWith("youtube.com")) {
        const v = u.searchParams.get("v");
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        const m = u.pathname.match(/\/(?:embed|shorts)\/([a-zA-Z0-9_-]{11})/);
        if (m) return m[1];
      }
    } catch (_) {}
    return "";
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  // Theme (auto-follows system by default, user can override)
  const mediaDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function applyTheme(choice) {
    currentTheme = ["system", "dark", "light"].includes(choice) ? choice : "system";
    try {
      localStorage.setItem(THEME_KEY, currentTheme);
    } catch (_) {}
    const resolved =
      currentTheme === "system"
        ? mediaDark && !mediaDark.matches
          ? "light"
          : "dark"
        : currentTheme;
    document.documentElement.setAttribute("data-theme", resolved);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "light" ? "#f6f7fa" : "#0b0d12");

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-theme-choice") === currentTheme);
    });
  }

  function initTheme() {
    let saved = "system";
    try {
      saved = localStorage.getItem(THEME_KEY) || "system";
    } catch (_) {}
    applyTheme(saved);

    mediaDark?.addEventListener?.("change", () => {
      if (currentTheme === "system") applyTheme("system");
    });

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      btn.addEventListener("click", () => applyTheme(btn.getAttribute("data-theme-choice")));
    });
  }

  // Language
  function detectInitialLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && I18N[saved]) return saved;
    } catch (_) {}
    const nav = (navigator.language || "tr").slice(0, 2).toLowerCase();
    return I18N[nav] ? nav : "tr";
  }

  function renderLanguageButtons() {
    const grid = $("langGrid");
    if (!grid) return;
    grid.innerHTML = "";
    LANG_ORDER.filter((code) => I18N[code]).forEach((code) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `opt-btn${code === currentLang ? " active" : ""}`;
      btn.textContent = I18N[code].langName;
      btn.addEventListener("click", () => {
        currentLang = code;
        try {
          localStorage.setItem(LANG_KEY, code);
        } catch (_) {}
        applyTranslations();
        renderPlaces();
      });
      grid.appendChild(btn);
    });
  }

  function applyTranslations() {
    const dict = t();
    document.documentElement.lang = currentLang;
    document.documentElement.dir = dict.dir || "ltr";

    $("brandSub").textContent = dict.brandSub;
    $("navPlaces").textContent = dict.navPlaces;
    $("navChannel").textContent = dict.navChannel;
    $("settingsLabel").textContent = dict.settings;
    $("heroEyebrow").textContent = dict.heroEyebrow;
    $("heroTitle").textContent = dict.heroTitle;
    $("heroDesc").textContent = dict.heroDesc;
    $("heroCta").textContent = dict.heroCta;
    $("heroYt").textContent = dict.heroYt;
    $("sectionPlaces").textContent = dict.sectionPlaces;
    $("footerText").textContent = dict.footerText;
    $("year").textContent = String(new Date().getFullYear());

    $("settingsTitle").textContent = dict.settingsTitle;
    $("themeLabel").textContent = dict.themeLabel;
    $("languageLabel").textContent = dict.languageLabel;
    document.querySelector('[data-theme-choice="system"]').textContent = dict.themeSystem;
    document.querySelector('[data-theme-choice="dark"]').textContent = dict.themeDark;
    document.querySelector('[data-theme-choice="light"]').textContent = dict.themeLight;

    const unlocked = isAdminUnlocked();
    $("adminHeading").textContent = unlocked ? dict.adminUnlockedTitle : dict.adminSection;
    $("adminLockedDesc").textContent = dict.adminLockedDesc;
    $("adminPassword").placeholder = dict.adminPasswordPlaceholder;
    $("adminLoginBtn").textContent = dict.adminLoginBtn;
    $("adminLogoutBtn").textContent = dict.adminLogoutBtn;
    $("storageBadge").textContent = cloudActive ? dict.storageCloud : dict.storageLocal;

    $("lblName").textContent = dict.fieldName;
    $("lblStatus").textContent = dict.fieldStatus;
    $("optVisited").textContent = dict.statusVisited;
    $("optPlanned").textContent = dict.statusPlanned;
    $("lblLocation").textContent = dict.fieldLocation;
    $("lblInfo").textContent = dict.fieldInfo;
    $("lblTip").textContent = dict.fieldTip;
    $("lblDesc").textContent = dict.fieldDesc;
    $("lblPhoto").textContent = dict.fieldPhoto;
    $("lblVideo").textContent = dict.fieldVideo;
    $("addPlaceBtn").textContent = dict.addPlaceBtn;

    renderLanguageButtons();
    applyTheme(currentTheme);
  }

  // Storage (Local first, upgrades automatically when Firebase config is populated)
  function loadLocalPlaces() {
    try {
      const raw = localStorage.getItem(LOCAL_PLACES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      customPlaces = Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      customPlaces = [];
    }
  }

  function saveLocalPlaces() {
    try {
      localStorage.setItem(LOCAL_PLACES_KEY, JSON.stringify(customPlaces));
    } catch (_) {}
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function initCloudIfConfigured() {
    const fc = window.FIREBASE_CONFIG;
    if (!fc || !fc.apiKey || !fc.projectId) return;
    try {
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js");
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(fc);
      }
      cloudDb = window.firebase.firestore();
      cloudActive = true;
      applyTranslations();

      cloudDb
        .collection("places")
        .orderBy("createdAt", "desc")
        .onSnapshot(
          (snap) => {
            customPlaces = snap.docs.map((doc) => ({ id: doc.id, builtin: false, ...doc.data() }));
            renderPlaces();
          },
          () => {
            cloudActive = false;
            applyTranslations();
          }
        );
    } catch (_) {
      cloudActive = false;
    }
  }

  async function addPlaceRecord(record) {
    if (cloudActive && cloudDb) {
      await cloudDb.collection("places").add({
        ...record,
        createdAt: Date.now()
      });
    } else {
      customPlaces.unshift({ id: `custom-${Date.now()}`, builtin: false, ...record });
      saveLocalPlaces();
      renderPlaces();
    }
  }

  async function deletePlaceRecord(id) {
    if (cloudActive && cloudDb) {
      await cloudDb.collection("places").doc(id).delete();
    } else {
      customPlaces = customPlaces.filter((p) => p.id !== id);
      saveLocalPlaces();
      renderPlaces();
    }
  }

  function resolvePlaceText(place) {
    const dict = t();
    if (place.builtin && dict.places && dict.places[place.id]) {
      return dict.places[place.id];
    }
    return {
      name: place.name || "",
      location: place.location || "",
      info: place.info || "",
      tip: place.tip || "",
      shortDesc: place.desc || "",
      fullDesc: place.desc || "",
      videoTitle: place.name || ""
    };
  }

  // Detail Modal
  function openPlaceDetail(place) {
    const dict = t();
    const text = resolvePlaceText(place);
    const modal = $("detailModal");
    const content = $("detailContent");
    $("detailTitle").textContent = text.name;
    content.innerHTML = "";

    const safePhoto = sanitizeUrl(place.photo);
    if (safePhoto) {
      const img = document.createElement("img");
      img.className = "detail-photo";
      img.src = safePhoto;
      img.alt = text.name;
      content.appendChild(img);
    }

    const facts = document.createElement("div");
    facts.className = "facts-grid";
    [
      [dict.factLocation, text.location],
      [dict.factInfo, text.info],
      [dict.factTip, text.tip]
    ]
      .filter(([, val]) => val)
      .forEach(([label, val]) => {
        const box = document.createElement("div");
        box.className = "fact-box";
        const sp = document.createElement("span");
        sp.textContent = label;
        const st = document.createElement("strong");
        st.textContent = val;
        box.appendChild(sp);
        box.appendChild(st);
        facts.appendChild(box);
      });
    content.appendChild(facts);

    const p = document.createElement("p");
    p.className = "detail-text";
    p.textContent = text.fullDesc;
    content.appendChild(p);

    const ytId = extractYoutubeId(place.youtubeId || place.youtubeUrl || "");
    if (ytId) {
      const box = document.createElement("div");
      box.className = "video-box";

      const h4 = document.createElement("h4");
      h4.textContent = `${dict.videoSection}: ${text.videoTitle}`;
      box.appendChild(h4);

      const mediaHolder = document.createElement("div");
      const thumbWrap = document.createElement("div");
      thumbWrap.className = `yt-thumb-wrap${place.ytCropBars ? " crop-bars" : ""}`;
      const thumbImg = document.createElement("img");
      thumbImg.src = sanitizeUrl(place.ytThumb) || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
      thumbImg.alt = text.videoTitle;
      thumbWrap.appendChild(thumbImg);
      mediaHolder.appendChild(thumbWrap);
      box.appendChild(mediaHolder);

      const actions = document.createElement("div");
      actions.className = "place-actions";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "btn btn-secondary btn-sm";
      playBtn.textContent = dict.playInline;
      playBtn.addEventListener("click", () => {
        mediaHolder.innerHTML = "";
        const iframe = document.createElement("iframe");
        iframe.className = "yt-embed";
        iframe.src = `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`;
        iframe.title = text.videoTitle;
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        mediaHolder.appendChild(iframe);
        playBtn.hidden = true;
      });
      actions.appendChild(playBtn);

      const watchLink = document.createElement("a");
      watchLink.className = "btn btn-primary btn-sm";
      watchLink.href = `https://www.youtube.com/watch?v=${ytId}`;
      watchLink.target = "_blank";
      watchLink.rel = "noopener noreferrer";
      watchLink.textContent = dict.watchYoutube;
      actions.appendChild(watchLink);

      box.appendChild(actions);
      content.appendChild(box);
    }

    modal.hidden = false;
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = true;
    if (id === "detailModal") {
      $("detailContent").innerHTML = "";
    }
  }

  // Reveal Animation
  const observer =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                observer.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.1 }
        )
      : null;

  function renderPlaces() {
    const dict = t();
    const grid = $("placesGrid");
    if (!grid) return;
    grid.innerHTML = "";

    const all = [...BUILTIN_PLACES, ...customPlaces];
    const unlocked = isAdminUnlocked();

    all.forEach((place, idx) => {
      const text = resolvePlaceText(place);
      const card = document.createElement("article");
      card.className = "place-card";
      card.style.transitionDelay = `${Math.min(idx * 70, 280)}ms`;

      const media = document.createElement("div");
      media.className = "place-media";
      const safePhoto =
        sanitizeUrl(place.photo) ||
        (extractYoutubeId(place.youtubeId || place.youtubeUrl || "")
          ? `https://i.ytimg.com/vi/${extractYoutubeId(place.youtubeId || place.youtubeUrl)}/hqdefault.jpg`
          : "assets/apex-icon.svg");
      const img = document.createElement("img");
      img.src = safePhoto;
      img.alt = text.name;
      img.loading = idx === 0 ? "eager" : "lazy";
      media.appendChild(img);

      const badge = document.createElement("span");
      badge.className = `status-badge${place.status === "planned" ? " planned" : ""}`;
      badge.textContent = place.status === "planned" ? dict.statusPlanned : dict.statusVisited;
      media.appendChild(badge);
      card.appendChild(media);

      const body = document.createElement("div");
      body.className = "place-body";

      const meta = document.createElement("div");
      meta.className = "place-meta";
      const locSpan = document.createElement("span");
      locSpan.textContent = text.location;
      const infoSpan = document.createElement("span");
      infoSpan.textContent = text.info ? `· ${text.info}` : "";
      meta.appendChild(locSpan);
      if (text.info) meta.appendChild(infoSpan);

      const h3 = document.createElement("h3");
      h3.textContent = text.name;

      const desc = document.createElement("p");
      desc.className = "place-desc";
      desc.textContent = text.shortDesc;

      const actions = document.createElement("div");
      actions.className = "place-actions";

      const detailBtn = document.createElement("button");
      detailBtn.type = "button";
      detailBtn.className = "btn btn-primary btn-sm";
      detailBtn.textContent = dict.readMore;
      detailBtn.addEventListener("click", () => openPlaceDetail(place));
      actions.appendChild(detailBtn);

      const ytId = extractYoutubeId(place.youtubeId || place.youtubeUrl || "");
      if (ytId) {
        const ytBtn = document.createElement("a");
        ytBtn.className = "btn btn-secondary btn-sm";
        ytBtn.href = `https://www.youtube.com/watch?v=${ytId}`;
        ytBtn.target = "_blank";
        ytBtn.rel = "noopener noreferrer";
        ytBtn.textContent = dict.watchYoutube;
        actions.appendChild(ytBtn);
      }

      if (unlocked && !place.builtin) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-danger";
        delBtn.textContent = dict.deleteBtn;
        delBtn.addEventListener("click", async () => {
          await deletePlaceRecord(place.id);
          showToast(t().deletedToast);
        });
        actions.appendChild(delBtn);
      }

      body.appendChild(meta);
      body.appendChild(h3);
      body.appendChild(desc);
      body.appendChild(actions);
      card.appendChild(body);
      grid.appendChild(card);

      if (observer) {
        observer.observe(card);
      } else {
        card.classList.add("visible");
      }
    });
  }

  // Admin
  function isAdminUnlocked() {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function updateAdminView() {
    const unlocked = isAdminUnlocked();
    $("adminLocked").hidden = unlocked;
    $("adminUnlocked").hidden = !unlocked;
    $("adminHeading").textContent = unlocked ? t().adminUnlockedTitle : t().adminSection;
    $("storageBadge").textContent = cloudActive ? t().storageCloud : t().storageLocal;
    renderPlaces();
  }

  function initAdmin() {
    $("adminLoginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = ($("adminPassword").value || "").trim();
      const err = $("adminError");
      if (val === ADMIN_PASS) {
        try {
          sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
        } catch (_) {}
        $("adminPassword").value = "";
        err.hidden = true;
        updateAdminView();
      } else {
        err.textContent = t().adminWrongPass;
        err.hidden = false;
      }
    });

    $("adminLogoutBtn").addEventListener("click", () => {
      try {
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
      } catch (_) {}
      updateAdminView();
    });

    $("addPlaceForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const ytUrlRaw = $("placeVideo").value.trim();
      const ytId = extractYoutubeId(ytUrlRaw);
      const record = {
        name: $("placeName").value.trim(),
        status: $("placeStatus").value === "planned" ? "planned" : "visited",
        location: $("placeLocation").value.trim(),
        info: $("placeInfo").value.trim(),
        tip: $("placeTip").value.trim(),
        desc: $("placeDesc").value.trim(),
        photo: sanitizeUrl($("placePhoto").value.trim()),
        youtubeId: ytId,
        youtubeUrl: ytId ? `https://www.youtube.com/watch?v=${ytId}` : ""
      };
      if (!record.name || !record.location || !record.desc) return;
      await addPlaceRecord(record);
      $("addPlaceForm").reset();
      showToast(t().addedToast);
    });
  }

  function initModals() {
    $("settingsBtn").addEventListener("click", () => {
      applyTranslations();
      $("settingsModal").hidden = false;
    });

    document.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => closeModal(el.getAttribute("data-close")));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal("detailModal");
        closeModal("settingsModal");
      }
    });
  }

  function initServiceWorker() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  // Boot
  currentLang = detectInitialLang();
  loadLocalPlaces();
  initTheme();
  initAdmin();
  initModals();
  applyTranslations();
  updateAdminView();
  initServiceWorker();
  initCloudIfConfigured();
})();
