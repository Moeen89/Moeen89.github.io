(function () {
  "use strict";

  var root = document.documentElement;
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Lightweight Living Liquid Background (72x44 fluid mesh, GPU-scaled)
        Computes only ~3,168 pixels at ~30fps -> negligible CPU, 0 scroll lag.
     ------------------------------------------------------------------------ */
  var canvas = document.getElementById("liquid-bg");
  var ctx = canvas ? canvas.getContext("2d", { alpha: false }) : null;
  var W = 72;
  var H = 44;
  var imgData = null;
  var buf = null;

  var pointerX = 0.5;
  var pointerY = 0.35;
  var smoothX = 0.5;
  var smoothY = 0.35;
  var phase = 0;
  var lastFrame = 0;

  // Palettes: [baseRGB, wave1RGB, wave2RGB, wave3RGB]
  var PALETTES = {
    light: [
      [234, 241, 252], // soft porcelain ice
      [147, 210, 255], // luminous sky aqua
      [188, 178, 255], // pearlescent lavender
      [126, 236, 224]  // crisp liquid cyan
    ],
    dark: [
      [7, 11, 22],     // deep midnight ink
      [24, 72, 168],   // liquid sapphire
      [82, 48, 158],   // twilight iris
      [14, 118, 138]   // deep ocean cyan
    ]
  };

  function getPalette() {
    return root.getAttribute("data-theme") === "dark" ? PALETTES.dark : PALETTES.light;
  }

  function renderFluid(t) {
    if (!ctx || !imgData) return;
    var p = getPalette();
    var b = p[0], c1 = p[1], c2 = p[2], c3 = p[3];

    // Smooth pointer inertia so moving the mouse gently stirs the liquid
    smoothX += (pointerX - smoothX) * 0.04;
    smoothY += (pointerY - smoothY) * 0.04;

    var mx = (smoothX - 0.5) * 1.4;
    var my = (smoothY - 0.5) * 1.4;

    var idx = 0;
    for (var y = 0; y < H; y++) {
      var ny = y / H;
      for (var x = 0; x < W; x++) {
        var nx = x / W;

        // Domain-warped organic fluid waves
        var warpX = nx + 0.14 * Math.sin(ny * 4.2 + t * 0.75 + mx);
        var warpY = ny + 0.14 * Math.cos(nx * 3.8 - t * 0.65 + my);

        var w1 = 0.5 + 0.5 * Math.sin(warpX * 4.1 + warpY * 2.4 + t * 0.85);
        var w2 = 0.5 + 0.5 * Math.cos(warpX * 3.1 - warpY * 4.3 + t * 0.62);
        var w3 = 0.5 + 0.5 * Math.sin((warpX + warpY) * 3.5 - t * 0.72);

        // Soften weights for luminous fluid ribbons
        w1 = w1 * w1 * 0.52;
        w2 = w2 * w2 * 0.44;
        w3 = w3 * w3 * 0.36;

        var r = b[0] + (c1[0] - b[0]) * w1 + (c2[0] - b[0]) * w2 + (c3[0] - b[0]) * w3;
        var g = b[1] + (c1[1] - b[1]) * w1 + (c2[1] - b[1]) * w2 + (c3[1] - b[1]) * w3;
        var bl = b[2] + (c1[2] - b[2]) * w1 + (c2[2] - b[2]) * w2 + (c3[2] - b[2]) * w3;

        buf[idx++] = r < 0 ? 0 : r > 255 ? 255 : r;
        buf[idx++] = g < 0 ? 0 : g > 255 ? 255 : g;
        buf[idx++] = bl < 0 ? 0 : bl > 255 ? 255 : bl;
        buf[idx++] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function tick(now) {
    if (!document.hidden && now - lastFrame >= 33) {
      lastFrame = now;
      phase += 0.018;
      renderFluid(phase);
    }
    requestAnimationFrame(tick);
  }

  if (canvas && ctx) {
    canvas.width = W;
    canvas.height = H;
    imgData = ctx.createImageData(W, H);
    buf = imgData.data;
    renderFluid(0.4);

    if (!reducedMotion) {
      window.addEventListener(
        "pointermove",
        function (e) {
          pointerX = e.clientX / (window.innerWidth || 1);
          pointerY = e.clientY / (window.innerHeight || 1);
        },
        { passive: true }
      );
      requestAnimationFrame(tick);
    }
  }

  /* ------------------------------------------------------------------------
     1b. Immersive Portrait Color Aura (drawn ONCE at 14x14 -> GPU-upscaled)
         Bleeds the photo's real colors softly into the surrounding glass card
         with zero CSS filter: blur() cost and automatic adaptation on swap.
     ------------------------------------------------------------------------ */
  var portraitImg = document.getElementById("portrait-img");
  var portraitAura = document.getElementById("portrait-aura");
  function paintPortraitAura() {
    if (!portraitImg || !portraitAura || !portraitImg.naturalWidth) return;
    var auraCtx = portraitAura.getContext("2d");
    if (!auraCtx) return;
    auraCtx.imageSmoothingEnabled = true;
    auraCtx.imageSmoothingQuality = "high";
    auraCtx.clearRect(0, 0, portraitAura.width, portraitAura.height);
    auraCtx.drawImage(portraitImg, 0, 0, portraitAura.width, portraitAura.height);
  }
  if (portraitImg) {
    if (portraitImg.complete) {
      paintPortraitAura();
    } else {
      portraitImg.addEventListener("load", paintPortraitAura);
    }
  }

  /* ------------------------------------------------------------------------
     2. Theme Toggle
     ------------------------------------------------------------------------ */
  var themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      renderFluid(phase);
      try {
        localStorage.setItem("theme", next);
      } catch (e) {}
    });
  }

  /* ------------------------------------------------------------------------
     3. Gliding Liquid Droplet Indicator in Floating Navbar
        Pure GPU transform + IntersectionObserver scrollspy (0 scroll listeners!)
     ------------------------------------------------------------------------ */
  var navLinksWrap = document.getElementById("nav-links");
  var droplet = document.getElementById("nav-droplet");
  var allNavLinks = navLinksWrap ? Array.prototype.slice.call(navLinksWrap.querySelectorAll(".nav-link")) : [];
  var sectionLinks = allNavLinks.filter(function (a) {
    var href = a.getAttribute("href");
    return href && href.charAt(0) === "#";
  });

  function moveDropletTo(linkEl) {
    if (!droplet || !linkEl || !linkEl.offsetWidth) return;
    droplet.style.width = linkEl.offsetWidth + "px";
    droplet.style.transform = "translate3d(" + linkEl.offsetLeft + "px, 0, 0)";
    droplet.classList.add("ready");
  }

  function getActiveLink() {
    return navLinksWrap ? navLinksWrap.querySelector(".nav-link.active") || sectionLinks[0] : null;
  }

  if (navLinksWrap && droplet && allNavLinks.length) {
    // Hover previews the liquid droplet smoothly; leaving snaps back to active section
    allNavLinks.forEach(function (link) {
      link.addEventListener("pointerenter", function () {
        moveDropletTo(link);
      });
    });

    navLinksWrap.addEventListener("pointerleave", function () {
      moveDropletTo(getActiveLink());
    });

    // Position droplet on load & resize
    window.addEventListener(
      "resize",
      function () {
        moveDropletTo(getActiveLink());
      },
      { passive: true }
    );

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        moveDropletTo(getActiveLink());
      });
    }
    requestAnimationFrame(function () {
      moveDropletTo(getActiveLink());
    });
  }

  // Zero-cost IntersectionObserver Scrollspy
  if ("IntersectionObserver" in window && sectionLinks.length) {
    var linkById = {};
    var observedSections = [];
    sectionLinks.forEach(function (link) {
      var id = link.getAttribute("href").slice(1);
      var sec = document.getElementById(id);
      if (sec) {
        linkById[id] = link;
        observedSections.push(sec);
      }
    });

    var spyObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var targetLink = linkById[entry.target.id];
            if (!targetLink) return;
            sectionLinks.forEach(function (l) {
              l.classList.toggle("active", l === targetLink);
            });
            moveDropletTo(targetLink);
          }
        });
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );

    observedSections.forEach(function (sec) {
      spyObserver.observe(sec);
    });
  }

  /* ------------------------------------------------------------------------
     4. Subtle Liquid Ripple on Glass Pill Buttons
     ------------------------------------------------------------------------ */
  if (!reducedMotion) {
    document.querySelectorAll(".pill-btn").forEach(function (btn) {
      btn.addEventListener("pointerdown", function (e) {
        var rect = btn.getBoundingClientRect();
        var size = Math.max(rect.width, rect.height);
        var ripple = document.createElement("span");
        ripple.className = "liquid-ripple";
        ripple.style.width = size + "px";
        ripple.style.height = size + "px";
        ripple.style.left = (e.clientX - rect.left - size / 2) + "px";
        ripple.style.top = (e.clientY - rect.top - size / 2) + "px";
        btn.appendChild(ripple);
        setTimeout(function () {
          ripple.remove();
        }, 560);
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Copy Email + Toast
     ------------------------------------------------------------------------ */
  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  var copyEmailBtn = document.getElementById("copy-email");

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2200);
  }

  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", function () {
      var email = copyEmailBtn.getAttribute("data-email");
      if (!email) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(
          function () {
            showToast("Copied " + email);
          },
          function () {
            window.location.href = "mailto:" + email;
          }
        );
      } else {
        window.location.href = "mailto:" + email;
      }
    });
  }

  var yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
})();
