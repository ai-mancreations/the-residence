(function () {
  "use strict";

  /* ============================================================
     CONFIG
  ============================================================ */
  var FRAME_COUNT = 256;
  var FRAME_PATH = function (i) {
    var n = String(i).padStart(3, "0");
    return "frames/villa/f_" + n + ".jpg";
  };

  var CHAPTERS = [
    { from: 1,   to: 50,  num: "01", location: "APPROACH",
      line1: "Above", line2: "Everything",
      material: "HILLTOP POSITION · 680 M² FOOTPRINT",
      copy: "The residence emerges from the ridge line as the camera descends — glass, concrete, and stone folded into the hillside above the sea.",
      iso: 400, kelvin: "5200K" },
    { from: 51,  to: 100, num: "02", location: "ENTRANCE",
      line1: "Corridor", line2: "with View",
      material: "POLISHED CONCRETE · GOLDEN OAK CEILING",
      copy: "A warm golden oak ceiling draws you through the entrance. Polished concrete underfoot — the sea visible at both ends of the corridor.",
      iso: 800, kelvin: "5600K" },
    { from: 101, to: 150, num: "03", location: "KITCHEN",
      line1: "Calacatta", line2: "in Morning Light",
      material: "ITALIAN MARBLE · BRUSHED BRASS FIXTURES",
      copy: "Veined marble catches the low sun through the sliding glass. Every surface here was chosen to age well and photograph better.",
      iso: 640, kelvin: "4800K" },
    { from: 151, to: 205, num: "04", location: "LIVING",
      line1: "Open to", line2: "the Valley",
      material: "FULL-HEIGHT GLAZING · WIDE-PLANK OAK FLOOR",
      copy: "Sliding walls disappear into the structure. The living room has no true edge — only where the terrace begins.",
      iso: 320, kelvin: "5400K" },
    { from: 206, to: 256, num: "05", location: "TERRACE",
      line1: "The", line2: "Infinity Edge",
      material: "TRAVERTINE DECK · GLASS-EDGE OVERFLOW",
      copy: "Eighteen metres of water resolve into the horizon. This is where the walkthrough ends — and where every morning here begins.",
      iso: 200, kelvin: "6000K" }
  ];
  var TOTAL_TIMECODE_SECONDS = 480; // fictional 8-minute "take" for the REC readout

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ============================================================
     ELEMENTS
  ============================================================ */
  var canvas = document.getElementById("scrubCanvas");
  var ctx = canvas.getContext("2d");
  var scrubSection = document.querySelector(".scrub-section");
  var preloader = document.getElementById("preloader");
  var preloaderFill = document.getElementById("preloaderFill");
  var preloaderPct = document.getElementById("preloaderPct");

  var scrubTitle = document.getElementById("scrubTitle");
  var scrubChapter = document.getElementById("scrubChapter");
  var chapterIndexEl = document.getElementById("chapterIndex");
  var chapterLocationEl = document.getElementById("chapterLocation");
  var chapterLine1El = document.getElementById("chapterLine1");
  var chapterLine2El = document.getElementById("chapterLine2");
  var chapterMaterialEl = document.getElementById("chapterMaterial");
  var chapterCopyEl = document.getElementById("chapterCopy");
  var chapterLabelFullEl = document.getElementById("chapterLabelFull");

  var scrubTopbar = document.querySelector(".scrub-topbar");
  var hudTimecode = document.getElementById("hudTimecode");
  var viewfinder = document.querySelector(".viewfinder");
  var railLeft = document.querySelector(".rail-left");
  var railRight = document.querySelector(".rail-right");
  var railDots = document.getElementById("railDots").children;
  var scrubBottombar = document.querySelector(".scrub-bottombar");
  var hudIso = document.getElementById("hudIso");
  var hudKelvin = document.getElementById("hudKelvin");
  var hudChapterFrac = document.getElementById("hudChapterFrac");
  var hudFrame = document.getElementById("hudFrame");
  var timelineFill = document.getElementById("timelineFill");
  var timelineHandle = document.getElementById("timelineHandle");

  /* ============================================================
     PRELOAD FRAMES
  ============================================================ */
  var images = new Array(FRAME_COUNT + 1);
  var loadedCount = 0;

  function preload() {
    for (var i = 1; i <= FRAME_COUNT; i++) {
      (function (idx) {
        var img = new Image();
        img.onload = onFrameLoaded;
        img.onerror = onFrameLoaded; // don't block on a missing frame
        img.src = FRAME_PATH(idx);
        images[idx] = img;
      })(i);
    }
  }

  function onFrameLoaded() {
    loadedCount++;
    var pct = Math.round((loadedCount / FRAME_COUNT) * 100);
    preloaderFill.style.width = pct + "%";
    preloaderPct.textContent = (pct < 10 ? "0" : "") + pct + "%";

    if (loadedCount >= FRAME_COUNT) {
      // small delay so the bar visibly reaches 100%
      setTimeout(function () {
        preloader.classList.add("hide");
        document.body.style.overflow = "";
        drawFrame(1);
        revealHeroUI();
      }, 250);
    }
  }

  function revealHeroUI() {
    scrubChapter.classList.add("show");
    scrubTopbar.classList.add("show");
    railLeft.classList.add("show");
    railRight.classList.add("show");
    scrubBottombar.classList.add("show");
  }

  /* ============================================================
     CANVAS SIZING (cover behavior)
  ============================================================ */
  function resizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (currentFrame) drawFrame(currentFrame);
  }

  var currentFrame = 0;

  function drawFrame(index) {
    index = Math.max(1, Math.min(FRAME_COUNT, index));
    var img = images[index];
    if (!img || !img.complete || img.naturalWidth === 0) return;
    currentFrame = index;

    var cw = window.innerWidth;
    var ch = window.innerHeight;
    var iw = img.naturalWidth;
    var ih = img.naturalHeight;

    var scale = Math.max(cw / iw, ch / ih);
    var dw = iw * scale;
    var dh = ih * scale;
    var dx = (cw - dw) / 2;
    var dy = (ch - dh) / 2;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  /* ============================================================
     CHAPTER / HUD UPDATES
  ============================================================ */
  var activeChapterIdx = -1;

  function getChapter(frameIdx) {
    for (var i = 0; i < CHAPTERS.length; i++) {
      var c = CHAPTERS[i];
      if (frameIdx >= c.from && frameIdx <= c.to) return { chapter: c, i: i };
    }
    return { chapter: CHAPTERS[CHAPTERS.length - 1], i: CHAPTERS.length - 1 };
  }

  function updateChapter(frameIdx) {
    var found = getChapter(frameIdx);
    if (found.i === activeChapterIdx) return;
    activeChapterIdx = found.i;
    var c = found.chapter;

    chapterIndexEl.textContent = c.num;
    chapterLocationEl.textContent = c.location;
    chapterLine1El.textContent = c.line1;
    chapterLine2El.textContent = c.line2;
    chapterMaterialEl.textContent = c.material;
    chapterCopyEl.textContent = c.copy;
    chapterLabelFullEl.textContent = c.num + " · " + c.location;
    hudIso.textContent = c.iso;
    hudKelvin.textContent = c.kelvin;
    hudChapterFrac.textContent = c.num + "/" + ("0" + CHAPTERS.length);

    for (var d = 0; d < railDots.length; d++) {
      railDots[d].classList.toggle("active", d === found.i);
    }
  }

  function formatTimecode(seconds) {
    var h = Math.floor(seconds / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    var s = Math.floor(seconds % 60);
    var f = Math.floor((seconds - Math.floor(seconds)) * 24);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return pad(h) + ":" + pad(m) + ":" + pad(s) + ":" + pad(f);
  }

  function updateHud(frameIdx, progress) {
    var found = getChapter(frameIdx);
    var c = found.chapter;
    var localProgress = (frameIdx - c.from) / Math.max(1, (c.to - c.from));
    var localFrame = Math.max(1, Math.round(localProgress * 100));
    hudFrame.textContent = (localFrame < 100 ? (localFrame < 10 ? "00" : "0") : "") + localFrame + "/100";

    hudTimecode.textContent = formatTimecode(progress * TOTAL_TIMECODE_SECONDS);

    timelineFill.style.width = (progress * 100) + "%";
    timelineHandle.style.left = (progress * 100) + "%";
  }

  /* ============================================================
     HORIZONTAL PIN-PAN — "THE ROOMS"
  ============================================================ */
  var panSection = document.querySelector(".pan-section");
  var panTrack = document.getElementById("panTrack");
  var panProgressFill = document.getElementById("panProgressFill");

  function updatePan() {
    if (!panSection) return;
    var rect = panSection.getBoundingClientRect();
    var scrollable = panSection.offsetHeight - window.innerHeight;
    var scrolled = -rect.top;
    var progress = scrollable > 0 ? scrolled / scrollable : 0;
    progress = Math.max(0, Math.min(1, progress));

    var panelCount = panTrack.children.length;
    var maxTranslate = (panelCount - 1) * window.innerWidth;
    panTrack.style.transform = "translateX(-" + (progress * maxTranslate) + "px)";
    panProgressFill.style.width = (progress * 100) + "%";
  }

  /* ============================================================
     SCROLL-DRIVEN SCRUB
  ============================================================ */
  var ticking = false;

  function onScroll() {
    if (!ticking) {
      window.requestAnimationFrame(update);
      ticking = true;
    }
  }

  function update() {
    ticking = false;
    updatePan();
    var rect = scrubSection.getBoundingClientRect();
    var sectionHeight = scrubSection.offsetHeight - window.innerHeight;
    var scrolled = -rect.top;
    var progress = sectionHeight > 0 ? scrolled / sectionHeight : 0;
    progress = Math.max(0, Math.min(1, progress));

    var frameIdx = Math.round(1 + progress * (FRAME_COUNT - 1));
    if (frameIdx !== currentFrame) drawFrame(frameIdx);

    updateChapter(frameIdx);
    updateHud(frameIdx, progress);

    // title fades out early
    var titleOpacity = 1 - Math.min(1, progress / 0.12);
    scrubTitle.style.opacity = titleOpacity;
    scrubTitle.style.transform = "translateY(" + (-progress * 60) + "px)";
    scrubTitle.style.pointerEvents = titleOpacity <= 0.02 ? "none" : "auto";

    // nav background once scrub completes
    var nav = document.getElementById("siteNav");
    if (progress >= 0.995) {
      nav.classList.add("solid");
    } else {
      nav.classList.remove("solid");
    }
  }

  /* ============================================================
     INIT
  ============================================================ */
  function init() {
    document.body.style.overflow = "hidden";
    resizeCanvas();
    preload();

    window.addEventListener("resize", function () {
      resizeCanvas();
      updatePan();
    });
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();