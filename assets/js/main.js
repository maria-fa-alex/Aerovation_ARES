/* Aerovation / ARES: shared site behaviour
   Smooth scrolling, theme switch, header state, the back light that follows the mouse,
   charts that draw in once, the sand budget switch, the slit pass-rate calculator
   and the data page's section nav. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Smooth wheel scrolling (mouse and trackpad on desktop) ----------
     The wheel sets a target and the page glides to it. Keyboard, scrollbar, touch
     and find-in-page scroll natively; any of them stops a glide in progress.
     Off for touch screens and for reduced-motion users. Exposed as window.aresScroll
     so the ARES scene and in-page links can glide too. */
  window.aresScroll = (function () {
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (reduce || !fine || !window.requestAnimationFrame) return null;
    var doc = document.documentElement;
    var target = window.scrollY, cur = window.scrollY, gliding = false, last = 0, raf = 0;
    function maxY() { return Math.max(0, doc.scrollHeight - window.innerHeight); }
    function step(now) {
      var dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      cur += (target - cur) * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - cur) < 0.5) cur = target;
      window.scrollTo(0, cur);
      if (cur !== target) raf = requestAnimationFrame(step);
      else { gliding = false; raf = 0; }
    }
    function glide() {
      if (gliding) return;
      gliding = true; last = 0; cur = window.scrollY;
      raf = requestAnimationFrame(step);
    }
    function to(y) { target = Math.max(0, Math.min(maxY(), y)); glide(); }
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0; gliding = false; target = cur = window.scrollY;
    }
    // A nested element that can still scroll this way keeps the wheel for itself.
    function nestedCanScroll(el, dy) {
      for (; el && el !== document.body && el !== doc; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1) continue;
        var oy = getComputedStyle(el).overflowY;
        if (oy !== "auto" && oy !== "scroll") continue;
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
      return false;
    }
    window.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.defaultPrevented) return;
      var dy = e.deltaY;
      if (Math.abs(e.deltaX) > Math.abs(dy)) return;
      if (e.deltaMode === 1) dy *= 40; else if (e.deltaMode === 2) dy *= window.innerHeight;
      if (nestedCanScroll(e.target, dy)) return;
      e.preventDefault();
      if (!gliding) target = cur = window.scrollY;
      target = Math.max(0, Math.min(maxY(), target + dy));
      glide();
    }, { passive: false });
    window.addEventListener("scroll", function () { if (!gliding) target = cur = window.scrollY; }, { passive: true });
    window.addEventListener("keydown", function (e) {
      if (gliding && /^(Arrow|Page|Home|End| |Tab)/.test(e.key)) stop();
    });
    window.addEventListener("pointerdown", function () { if (gliding) stop(); }, { passive: true });
    window.addEventListener("resize", function () { target = Math.min(target, maxY()); });
    return { to: to, stop: stop };
  })();

  // In-page links glide to their section (and still move focus there).
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !window.aresScroll) return;
    var id = a.getAttribute("href").slice(1);
    var el = id && document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    window.aresScroll.to(el.getBoundingClientRect().top + window.scrollY - pad);
    if (history.pushState) history.pushState(null, "", "#" + id);
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  });

  /* ---------- Theme: dark by default, light ("paper") on request ---------- */
  var themeBtn = document.getElementById("theme-toggle");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function isLight() { return root.getAttribute("data-theme") === "light"; }
  function syncTheme() {
    var light = isLight();
    if (themeMeta) themeMeta.setAttribute("content", light ? "#f2f0eb" : "#07080b");
    if (themeBtn) {
      var label = light ? "Switch to dark mode" : "Switch to light mode";
      themeBtn.setAttribute("aria-label", label);
      themeBtn.setAttribute("title", label);
      themeBtn.setAttribute("aria-pressed", String(light));
    }
  }
  function switchTheme() {
    var next = isLight() ? "dark" : "light";
    if (next === "dark") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", "light");
    try { if (next === "dark") localStorage.removeItem("theme"); else localStorage.setItem("theme", "light"); } catch (e) { }
    syncTheme();
    document.dispatchEvent(new CustomEvent("themechange"));
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      if (document.startViewTransition && !reduce) document.startViewTransition(switchTheme);
      else switchTheme();
    });
  }
  syncTheme();

  /* ---------- Header: a soft backing once the page moves ---------- */
  var header = document.getElementById("site-header");
  var ticking = false;
  function onScroll() {
    ticking = false;
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 24);
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ---------- Back light: a soft light behind the page that follows the mouse ----------
     A wide orange glow trails the pointer and a small cyan core leads it, like a
     charged grain pulling sand behind it. A click charges both for a moment, and
     they brighten a little over anything you can click. Only transform and opacity
     change, so the page never repaints for it. When the mouse leaves the window the
     light drifts back to the top right and dims to half. On touch screens a tap
     moves it; for reduced-motion users it stands still. */
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  (function () {
    var bl = document.createElement("div");
    bl.className = "backlight";
    bl.setAttribute("aria-hidden", "true");
    bl.innerHTML = '<i class="bl-warm"></i><i class="bl-cool"></i>';
    document.body.insertBefore(bl, document.body.firstChild);
    var warm = bl.firstChild, cool = bl.lastChild;
    var art = document.querySelector(".page-hero-art svg");
    var W = window.innerWidth, H = window.innerHeight;
    function homeX() { return W * 0.78; }
    function homeY() { return H * 0.22; }
    var tx = homeX(), ty = homeY(), wx = tx, wy = ty, cx = tx, cy = ty;
    var pulse = 0, lift = 0, liftT = 0, away = true, raf = 0, last = 0;
    // At rest (before the mouse moves, after it leaves, on touch screens) the light
    // burns at half strength; it comes up to full while you are steering it.
    var REST = 0.45, live = REST, liveT = REST;

    function paint() {
      warm.style.transform = "translate3d(" + wx.toFixed(1) + "px," + wy.toFixed(1) + "px,0) translate(-50%,-50%) scale(" + (1 + 0.1 * pulse).toFixed(3) + ")";
      warm.style.opacity = Math.min(1, live * (0.8 + 0.14 * lift) + 0.2 * pulse).toFixed(3);
      cool.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0) translate(-50%,-50%) scale(" + (1 + 0.6 * pulse).toFixed(3) + ")";
      cool.style.opacity = Math.min(1, live * (0.65 + 0.3 * lift) + 0.35 * pulse).toFixed(3);
      if (art) {
        art.style.setProperty("--art-x", ((wx / W - 0.5) * -26).toFixed(1) + "px");
        art.style.setProperty("--art-y", ((wy / H - 0.5) * -16).toFixed(1) + "px");
      }
    }
    function step(now) {
      var dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      var kw = 1 - Math.exp(-dt * 2.4), kc = 1 - Math.exp(-dt * 6.5);
      wx += (tx - wx) * kw; wy += (ty - wy) * kw;
      cx += (tx - cx) * kc; cy += (ty - cy) * kc;
      pulse *= Math.exp(-dt * 3.2);
      lift += (liftT - lift) * (1 - Math.exp(-dt * 6));
      live += (liveT - live) * (1 - Math.exp(-dt * 2));
      paint();
      var moving = Math.abs(tx - wx) + Math.abs(ty - wy) + Math.abs(tx - cx) + Math.abs(ty - cy) > 0.6;
      if (moving || pulse > 0.004 || Math.abs(liftT - lift) > 0.004 || Math.abs(liveT - live) > 0.004) raf = requestAnimationFrame(step);
      else { raf = 0; last = 0; }
    }
    function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(step); }
    function aim(x, y) { tx = x; ty = y; kick(); }

    paint();
    window.addEventListener("resize", function () {
      W = window.innerWidth; H = window.innerHeight;
      if (reduce) { tx = wx = cx = homeX(); ty = wy = cy = homeY(); paint(); }
      else if (away) aim(homeX(), homeY());
    });
    if (reduce) return;

    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      away = false; liveT = 1;
      aim(e.clientX, e.clientY);
    }, { passive: true });
    document.addEventListener("pointerover", function (e) {
      if (e.pointerType === "touch") return;
      var on = e.target.closest && e.target.closest("a, button, summary, label, input, .panel, .check") ? 1 : 0;
      if (on !== liftT) { liftT = on; kick(); }
    }, { passive: true });
    document.addEventListener("mouseout", function (e) {
      if (e.relatedTarget) return;
      away = true; liftT = 0; liveT = REST;
      aim(homeX(), homeY());
    });
    // A click charges the light; on touch screens a tap (not a scroll) moves it there.
    window.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch" || e.button !== 0) return;
      pulse = 1; aim(e.clientX, e.clientY);
    }, { passive: true });
    window.addEventListener("pointerup", function (e) {
      if (e.pointerType !== "touch") return;
      away = false; pulse = 1; aim(e.clientX, e.clientY);
    }, { passive: true });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
      else kick();
    });
  })();

  /* ---------- The same light on card edges and the footer wordmark (desktop) ----------
     Cards near the mouse catch its light on their border, and the big outlined
     "ARES" in the footer fills with orange under it. Only cards on screen are
     measured, once per frame at most. */
  if (finePointer) (function () {
    var els = [].slice.call(document.querySelectorAll(".panel, .check"));
    var word = document.querySelector(".footer-word");
    if (word) els.push(word);
    if (!els.length) return;
    var R = 440, px = -1e4, py = -1e4, queued = false;
    var onScreen = els.map(function () { return !("IntersectionObserver" in window); });
    var dark = els.map(function () { return true; });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { onScreen[els.indexOf(en.target)] = en.isIntersecting; });
      }, { rootMargin: "120px 0px" });
      els.forEach(function (el) { io.observe(el); });
    }
    function paint() {
      queued = false;
      for (var i = 0; i < els.length; i++) {
        if (!onScreen[i]) continue;
        var el = els[i], r = el.getBoundingClientRect(), x = px - r.left, y = py - r.top;
        var off = x < -R || y < -R || x > r.width + R || y > r.height + R;
        if (off && dark[i]) continue;
        dark[i] = off;
        var isWord = el === word;
        el.style.setProperty(isWord ? "--fx" : "--px", (off ? -9999 : Math.round(x)) + "px");
        el.style.setProperty(isWord ? "--fy" : "--py", (off ? -9999 : Math.round(y)) + "px");
      }
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      px = e.clientX; py = e.clientY; queue();
    }, { passive: true });
    window.addEventListener("scroll", queue, { passive: true });
    document.addEventListener("mouseout", function (e) {
      if (e.relatedTarget) return;
      px = py = -1e4; queue();
    });
  })();

  /* ---------- Charts draw in once when they come into view ---------- */
  var growEls = document.querySelectorAll(".grow");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("is-in"); io.unobserve(entry.target); }
      });
    }, { threshold: 0.25 });
    growEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.9 && r.bottom > 0) el.classList.add("is-in");
      else io.observe(el);
    });
  } else {
    growEls.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* ---------- Flight sand budget: planning or nominal case (index.html) ----------
     Sand into the core per dusty flight, per engine, and the share ARES removes
     in each phase for fragmented sand: 3 um mass median, lognormal GSD 2
     (ares_verify.py, recalculated Dec 2026). */
  var budget = document.querySelector("[data-budget]");
  if (budget) {
    var PHASES = { idle: 10.1, takeoff: 4.5, climb: 9.5 };
    var CAPTURE = {
      planning: { idle: 0.426, takeoff: 0.712, climb: 0.703, total: "9.9", pct: "58.9" },
      nominal: { idle: 0.887, takeoff: 0.95, climb: 0.95, total: "1.8", pct: "92.3" }
    };
    var MAX = 10.1;
    var renderBudget = function () {
      var picked = budget.querySelector('input[name="budget-case"]:checked');
      var c = CAPTURE[picked ? picked.value : "planning"];
      Object.keys(PHASES).forEach(function (k) {
        var row = budget.querySelector('[data-phase="' + k + '"]');
        if (!row) return;
        var thru = PHASES[k] * (1 - c[k]);
        row.style.setProperty("--in", (PHASES[k] / MAX * 100) + "%");
        row.style.setProperty("--thru", (thru / MAX * 100) + "%");
        row.querySelector("[data-thru]").textContent = thru.toFixed(1) + " g";
        row.querySelector("[data-pct]").textContent = Math.round(c[k] * 100) + "% removed";
      });
      var t = budget.querySelector("[data-total]");
      if (t) t.textContent = c.total + " g";
      var p = budget.querySelector("[data-total-pct]");
      if (p) p.textContent = c.pct + "% removed";
    };
    budget.addEventListener("change", renderBudget);
    renderBudget();
  }

  /* ---------- Slit pass-rate calculator (ares.html) ----------
     Flight-total removal in the model is close to proportional to the slit pass
     rate e: planning case 39% at e 0.5, 47% at 0.6, 58.9% at 0.75 and 71% at 0.9
     (k = 0.7847); nominal case 92.3% at e 0.95 (k = 0.972). 24.1 g of sand
     reaches the combustor on a dusty flight without ARES. */
  var calc = document.getElementById("calc");
  if (calc) {
    var eps = document.getElementById("calc-eps");
    var K = { planning: 0.7847, nominal: 0.972 };
    var SAND = 24.1;
    var $ = function (id) { return document.getElementById(id); };
    var renderCalc = function () {
      var e = Number(eps.value) / 100;
      var picked = calc.querySelector('input[name="calc-case"]:checked');
      var k = K[picked ? picked.value : "planning"];
      var removed = Math.min(0.99, k * e);
      var thru = SAND * (1 - removed);
      var lo = Number(eps.min), hi = Number(eps.max);
      eps.style.setProperty("--pct", ((Number(eps.value) - lo) / (hi - lo) * 100) + "%");
      $("calc-eps-out").textContent = e.toFixed(2);
      $("calc-pct").textContent = (removed * 100).toFixed(1) + "%";
      $("calc-thru").textContent = thru.toFixed(1) + " g";
      $("calc-out").textContent = (SAND - thru).toFixed(1) + " g";
      $("calc-bar-thru").style.width = (thru / SAND * 100) + "%";
      $("calc-bar-out").style.width = ((SAND - thru) / SAND * 100) + "%";
    };
    // Picking a case also sets the slit pass rate that case assumes.
    calc.querySelectorAll('input[name="calc-case"]').forEach(function (r) {
      r.addEventListener("change", function () { eps.value = r.value === "nominal" ? 95 : 75; });
    });
    calc.addEventListener("input", renderCalc);
    calc.addEventListener("change", renderCalc);
    renderCalc();
  }

  /* ---------- Data page section nav: highlight the section in view ---------- */
  var subnav = document.querySelector(".subnav");
  if (subnav && "IntersectionObserver" in window) {
    var links = Array.prototype.slice.call(subnav.querySelectorAll('a[href^="#"]'));
    var targets = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
    var seen = {};
    var setActive = function () {
      var cur = null;
      for (var i = 0; i < targets.length; i++) if (targets[i] && seen[targets[i].id]) cur = links[i];
      links.forEach(function (a) {
        var on = a === cur;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
      if (cur) {
        var bar = cur.parentElement;
        bar.scrollTo({ left: cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
      }
    };
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen[e.target.id] = e.isIntersecting; });
      setActive();
    }, { rootMargin: "-25% 0px -65% 0px" });
    targets.forEach(function (t) { if (t) navIO.observe(t); });
  }

  /* ---------- Segmented switches: one highlight slides to the chosen option ---------- */
  document.querySelectorAll(".seg").forEach(function (seg) {
    var thumb = document.createElement("span");
    thumb.className = "seg-thumb";
    thumb.setAttribute("aria-hidden", "true");
    seg.insertBefore(thumb, seg.firstChild);
    seg.classList.add("has-thumb");
    var place = function (animate) {
      var input = seg.querySelector("input:checked");
      var label = input && seg.querySelector('label[for="' + input.id + '"]');
      if (!label) return;
      if (!animate) thumb.style.transition = "none";
      thumb.style.width = label.offsetWidth + "px";
      thumb.style.height = label.offsetHeight + "px";
      thumb.style.transform = "translate(" + label.offsetLeft + "px," + label.offsetTop + "px)";
      if (!animate) { void thumb.offsetWidth; thumb.style.transition = ""; }
    };
    seg.addEventListener("change", function () { place(true); });
    if ("ResizeObserver" in window) new ResizeObserver(function () { place(false); }).observe(seg);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(false); });
    place(false);
  });

  /* ---------- Copy the email address ---------- */
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    var label = btn.querySelector(".copy-label");
    var status = btn.parentElement.querySelector(".copy-status");
    var timer = 0;
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var done = function (ok) {
        btn.classList.toggle("is-copied", ok);
        if (label) label.textContent = ok ? "Copied" : "Copy";
        if (status) status.textContent = ok ? "Email address copied" : "Copying failed. The address is " + text;
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.classList.remove("is-copied");
          if (label) label.textContent = "Copy";
          if (status) status.textContent = "";
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });
  });

  /* ---------- Numbers that roll into place once (odometer) ----------
     The real number stays in the page for screen readers; the rolling digits are
     a picture of it. Skipped for reduced-motion users. */
  var rollEls = document.querySelectorAll("[data-roll]");
  if (rollEls.length && "IntersectionObserver" in window && !reduce) {
    rollEls.forEach(function (el) {
      var node = el.firstChild;
      if (!node || node.nodeType !== 3) return;
      var text = node.nodeValue;
      var vis = document.createElement("span");
      vis.className = "odo-row";
      vis.setAttribute("aria-hidden", "true");
      var i = 0;
      text.split("").forEach(function (ch) {
        if (/\d/.test(ch)) {
          var col = document.createElement("span");
          col.className = "odo";
          col.style.setProperty("--d", ch);
          col.style.setProperty("--i", i++);
          var strip = '<span class="odo-ghost">' + ch + '</span><span class="odo-strip">';
          for (var n = 0; n <= 9; n++) strip += "<span>" + n + "</span>";
          col.innerHTML = strip + "</span>";
          vis.appendChild(col);
        } else {
          vis.appendChild(document.createTextNode(ch));
        }
      });
      var sr = document.createElement("span");
      sr.className = "visually-hidden";
      sr.textContent = text;
      el.replaceChild(vis, node);
      el.insertBefore(sr, vis);
    });
    var rollIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-rolled"); rollIO.unobserve(en.target); }
      });
    }, { threshold: 0.6 });
    rollEls.forEach(function (el) { rollIO.observe(el); });
  }

  /* ---------- Section drawing on the data page: still grains for reduced motion ---------- */
  if (reduce) document.querySelectorAll("svg.gap-fig").forEach(function (svg) { if (svg.pauseAnimations) svg.pauseAnimations(); });

  /* ---------- Glossary pop-ups stay inside the screen ---------- */
  document.querySelectorAll(".term").forEach(function (term) {
    var def = term.querySelector(".term-def");
    if (!def) return;
    var place = function () {
      def.style.setProperty("--shift", "0px");
      var r = def.getBoundingClientRect(), g = 12, shift = 0;
      if (r.left < g) shift = g - r.left;
      else if (r.right > window.innerWidth - g) shift = window.innerWidth - g - r.right;
      def.style.setProperty("--shift", shift + "px");
    };
    term.addEventListener("mouseenter", place);
    term.addEventListener("focus", place);
  });
})();
