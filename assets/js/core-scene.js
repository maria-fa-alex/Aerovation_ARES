/* ARES scene (index.html)
   A see-through model of ARES behind the HP compressor, drawn on a 2D canvas
   with a small perspective camera. The page scroll moves the camera through the
   chapters in the pinned section; sand grains (orange) flow through, pick up charge
   (cyan) in the charge stage, drift to the slotted walls in the push stage and leave
   through the slits. Geometry follows the ARES design (metres): charge stage
   z 0-0.06, push stage z 0.06-0.14, 75 ring gaps between r 0.27 and 0.53.
   The visual timescale is slowed down about 400x; ring counts thin out on small
   screens. Captions, counter and rail live in the HTML and are updated here. */
(function () {
  "use strict";

  var section = document.querySelector("[data-core]");
  if (!section) return;
  var canvas = section.querySelector(".core-canvas");
  var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  var items = Array.prototype.slice.call(section.querySelectorAll(".core-item"));
  var strip = section.querySelector(".roll-strip");
  var railLinks = Array.prototype.slice.call(section.querySelectorAll(".core-rail a"));
  var meter = section.querySelector(".core-meter span");
  var N = items.length;
  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduce = reduceQuery.matches;

  /* ---------- Captions, counter and rail (work even without a canvas) ---------- */
  var current = -1;
  function setChapter(k) {
    if (k === current) return;
    current = k;
    items.forEach(function (el, i) {
      el.classList.toggle("is-cur", i === k);
      el.classList.toggle("is-past", i < k);
    });
    if (strip) strip.style.transform = "translateY(" + (-1.3 * k) + "em)";
    railLinks.forEach(function (a, i) {
      if (i === k) a.setAttribute("aria-current", "step");
      else a.removeAttribute("aria-current");
    });
  }

  function sectionMetrics() {
    var rect = section.getBoundingClientRect();
    var total = section.offsetHeight - window.innerHeight;
    var top = rect.top + window.scrollY;
    return { top: top, total: Math.max(1, total), rect: rect };
  }

  function progress() {
    var m = sectionMetrics();
    return Math.min(1, Math.max(0, -m.rect.top / m.total));
  }

  function chapterTop(i) {
    var m = sectionMetrics();
    return m.top + (i / (N - 1)) * m.total + 2;
  }
  function goTo(i, instant) {
    i = Math.max(0, Math.min(N - 1, i));
    var y = chapterTop(i);
    if (!instant && window.aresScroll) window.aresScroll.to(y);
    else window.scrollTo({ top: y, behavior: instant || reduce ? "auto" : "smooth" });
  }
  railLinks.forEach(function (a, i) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      goTo(i);
    });
  });

  // Left and right arrow keys step through the chapters while the scene fills the screen.
  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var r = section.getBoundingClientRect();
    if (r.top > 1 || r.bottom < window.innerHeight - 1) return;
    e.preventDefault();
    goTo(current + (e.key === "ArrowRight" ? 1 : -1));
  });

  // Keyboard users who tab into the first chapter's buttons get the first chapter.
  items.forEach(function (el, i) {
    el.addEventListener("focusin", function () {
      if (current === i) return;
      goTo(i, true);
    });
  });

  /* ---------- Scene geometry ---------- */
  var R_IN = 0.27, R_OUT = 0.53, NGAP = 75;
  var Z_C1 = 0.06, Z_P1 = 0.14;
  var PITCH = (R_OUT - R_IN) / NGAP;
  var NCH = 33; // 8 mm charging channels
  var CH_PITCH = (R_OUT - R_IN) / NCH;
  var R_MAN = 0.585, Z_MAN = 0.155;
  var G_FOCUS = 37; // the gap nearest r = 0.40 m, used for the close-up
  var TH_FOCUS = Math.PI / 2;

  // Camera keyframes, one per chapter: target, yaw/pitch (deg), distance (m),
  // where the scene centre sits on screen (fraction of width/height), lens (deg),
  // and how much of the near half is cut away (0 none, 1 cut at the section plane).
  var KEYS = [
    { t: [0, 0, 0.07], yaw: -32, pitch: 16, dist: 2.3, ox: 0.67, oy: 0.47, fov: 34, cut: 0, phone: 2.05 },
    { t: [0, 0.02, -0.03], yaw: -80, pitch: 9, dist: 3.15, ox: 0.6, oy: 0.5, fov: 34, cut: 0, phone: 1.55 },
    { t: [0, 0.0, 0.0], yaw: -12, pitch: 20, dist: 2.05, ox: 0.66, oy: 0.47, fov: 34, cut: 0, phone: 1.8 },
    { t: [0, 0.4, 0.094], yaw: -90, pitch: 2.5, dist: 0.096, ox: 0.56, oy: 0.42, fov: 40, cut: 1, phone: 1 },
    { t: [0, 0.05, 0.1], yaw: -146, pitch: 20, dist: 2.25, ox: 0.66, oy: 0.47, fov: 34, cut: 0, phone: 2 },
    { t: [0, 0, 0.07], yaw: -218, pitch: 13, dist: 2.45, ox: 0.67, oy: 0.47, fov: 34, cut: 0, phone: 1.95 }
  ];

  /* ---------- Canvas setup ---------- */
  var W = 0, H = 0, DPR = 1, phone = false;
  var SEG = 128, SHEET_STEP = 1;
  var COS = [], SIN = [];
  function buildTables() {
    COS = []; SIN = [];
    for (var i = 0; i <= SEG; i++) {
      var a = (i / SEG) * Math.PI * 2;
      COS.push(Math.cos(a)); SIN.push(Math.sin(a));
    }
  }

  function resize() {
    if (!ctx) return;
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    phone = W < 768;
    DPR = Math.min(window.devicePixelRatio || 1, phone ? 2 : 1.5);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    SEG = phone ? 84 : 128;
    SHEET_STEP = W < 520 ? 3 : (W < 1100 ? 2 : 1);
    buildTables();
    readColours();
    draw();
  }

  /* ---------- Colours (from CSS, so both themes work) ---------- */
  var C = {};
  function readColours() {
    var cs = getComputedStyle(document.documentElement);
    function rgb(name) { return cs.getPropertyValue(name).trim().replace(/\s+/g, ","); }
    C.line = rgb("--sc-line");
    C.sand = rgb("--sc-sand");
    C.charge = rgb("--sc-charge");
    C.text = rgb("--sc-text");
    C.glow = parseFloat(cs.getPropertyValue("--sc-glow")) || 0;
    C.font = cs.getPropertyValue("--f-ui").trim() || "sans-serif";
    C.mono = cs.getPropertyValue("--f-mono").trim() || "monospace";
  }
  function col(c, a) { return "rgba(" + c + "," + a.toFixed(3) + ")"; }

  /* ---------- Camera ---------- */
  var cam = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0, fx: 0, fy: 0, fz: 0, f: 1, cx: 0, cy: 0, cut: -9 };
  var PX = 0, PY = 0, PZ = 0; // last projection

  function setCamera(k) {
    var tx = k.t[0], ty = k.t[1], tz = k.t[2];
    var yaw = k.yaw * Math.PI / 180, pitch = k.pitch * Math.PI / 180;
    var cp = Math.cos(pitch);
    cam.px = tx + k.dist * cp * Math.sin(yaw);
    cam.py = ty + k.dist * Math.sin(pitch);
    cam.pz = tz - k.dist * cp * Math.cos(yaw);
    var fx = tx - cam.px, fy = ty - cam.py, fz = tz - cam.pz;
    var fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    // right = forward x worldUp(0,1,0); up = right x forward
    var rx = -fz, ry = 0, rz = fx;
    var rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    var ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
    cam.fx = fx; cam.fy = fy; cam.fz = fz;
    cam.rx = rx; cam.ry = ry; cam.rz = rz;
    cam.ux = ux; cam.uy = uy; cam.uz = uz;
    cam.f = (H / 2) / Math.tan((k.fov * Math.PI / 180) / 2);
    cam.cx = W * k.ox; cam.cy = H * k.oy;
    cam.cut = k.cut;
  }

  // Projects a world point; returns false when it is behind the near plane.
  var NEAR = 0.006;
  function project(x, y, z) {
    var dx = x - cam.px, dy = y - cam.py, dz = z - cam.pz;
    var vz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (vz < NEAR) return false;
    var vx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    var vy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
    PX = cam.cx + cam.f * vx / vz;
    PY = cam.cy - cam.f * vy / vz;
    PZ = vz;
    return true;
  }
  function depthOfAxis(z) {
    return (0 - cam.px) * cam.fx + (0 - cam.py) * cam.fy + (z - cam.pz) * cam.fz;
  }

  // Cutaway: hides geometry in front of the section plane x = 0 (close-up chapters).
  // cutX is -1 (nothing cut) .. 0 (cut at the plane).
  var cutX = -9;

  /* ---------- Path batches ---------- */
  function Batch() { this.near = new Path2D(); this.far = new Path2D(); this.n = 0; }

  var ringX = new Float32Array(200), ringY = new Float32Array(200), ringD = new Float32Array(200), ringOk = new Uint8Array(200);
  function addRing(b, r, z, x0, y0) {
    x0 = x0 || 0; y0 = y0 || 0;
    var dC = depthOfAxis(z);
    var i;
    for (i = 0; i <= SEG; i++) {
      var x = x0 + r * COS[i], y = y0 + r * SIN[i];
      if (x < cutX || !project(x, y, z)) { ringOk[i] = 0; continue; }
      ringOk[i] = 1; ringX[i] = PX; ringY[i] = PY; ringD[i] = PZ;
    }
    for (i = 0; i < SEG; i++) {
      if (!ringOk[i] || !ringOk[i + 1]) continue;
      var p = (ringD[i] + ringD[i + 1]) * 0.5 < dC ? b.near : b.far;
      p.moveTo(ringX[i], ringY[i]);
      p.lineTo(ringX[i + 1], ringY[i + 1]);
    }
    b.n++;
  }
  function addLine(b, x1, y1, z1, x2, y2, z2) {
    if (x1 < cutX && x2 < cutX) return;
    if (!project(x1, y1, z1)) return;
    var ax = PX, ay = PY, ad = PZ;
    if (!project(x2, y2, z2)) return;
    var mid = (ad + PZ) * 0.5 < depthOfAxis((z1 + z2) / 2) ? b.near : b.far;
    mid.moveTo(ax, ay); mid.lineTo(PX, PY);
  }
  // Generators: straight lines along z on a cylinder at evenly spaced angles.
  function addGenerators(b, r, z1, z2, count, phase) {
    for (var i = 0; i < count; i++) {
      var a = (i / count) * Math.PI * 2 + (phase || 0);
      var x = r * Math.cos(a), y = r * Math.sin(a);
      addLine(b, x, y, z1, x, y, z2);
    }
  }
  function stroke(b, colour, aNear, aFar, width) {
    ctx.lineWidth = width;
    ctx.strokeStyle = col(colour, aNear);
    ctx.stroke(b.near);
    ctx.strokeStyle = col(colour, aFar);
    ctx.stroke(b.far);
  }

  /* ---------- Particles ---------- */
  var SIZES = [0.5, 1, 2, 3, 5, 10];
  var DRIFT = [0.131, 0.217, 0.341, 0.428, 0.548, 0.716]; // w / V from the drift table
  var SIZE_P = [0.1, 0.18, 0.24, 0.22, 0.15, 0.11];
  var parts = [];
  var flashes = [];
  var PASS = 0.8; // share of grains that go through a slit when they reach the wall

  function pickSize() {
    var r = Math.random(), s = 0;
    for (var i = 0; i < SIZE_P.length; i++) { s += SIZE_P[i]; if (r <= s) return i; }
    return 3;
  }
  function gapR(g, f) { return R_IN + (g + f) * PITCH; }
  function earthedWall(g) { return (g % 2 === 0) ? gapR(g, 1) : gapR(g, 0); }

  function spawn(p, focus, anywhere) {
    p.focus = focus;
    p.s = pickSize();
    if (focus) {
      p.g = G_FOCUS - 7 + Math.floor(Math.random() * 15);
      p.th = TH_FOCUS - (0.006 + Math.random() * 0.01);
      p.z = anywhere ? -0.05 + Math.random() * 0.22 : -0.05 - Math.random() * 0.03;
    } else {
      p.g = Math.floor(Math.random() * NGAP);
      p.th = Math.random() * Math.PI * 2;
      p.z = anywhere ? -0.64 + Math.random() * 1.1 : -0.66 + Math.random() * 0.05;
    }
    p.f = 0.2 + Math.random() * 0.6; // position across the gap
    p.r = gapR(p.g, p.f);
    p.c = 0;
    p.state = 0; // 0 flowing, 1 in plenum, 2 dumping, 3 through to combustor
    p.u = 0;
    p.wall = earthedWall(p.g);
    p.duct = Math.round(p.th / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4;
    if (anywhere) settle(p);
  }
  // Puts a particle spawned mid-path into a plausible state.
  function settle(p) {
    if (p.z > Z_C1) p.c = 0.5;
    else if (p.z > 0) p.c = 0.5 * (p.z / Z_C1) / ((p.z / Z_C1) + 1) * 2;
    if (p.z > Z_C1 + 0.01 && Math.random() < 0.7) {
      if (p.z < Z_P1) { p.state = 1; p.r = p.wall + (p.wall > p.r ? 0.0007 : -0.0007); }
      else p.state = 3;
    } else if (p.z > Z_P1) p.state = 3;
  }

  // A short running log of what the model is doing, like an instrument readout.
  var logEl = section.querySelector(".core-log");
  var logLast = 0, logLines = [];
  function logEvent(kind, p) {
    if (!logEl || !running || clock - logLast < 0.42) return;
    logLast = clock;
    var mm = function (m) { return Math.round(m * 1000); };
    var line = (kind === "captured" ? "captured  " : "bounced   ") + pad(SIZES[p.s] + " µm", 7) +
      "r " + mm(p.r) + " mm  z " + mm(p.z) + " mm";
    logLines.push(line);
    if (logLines.length > 6) logLines.shift();
    var html = "";
    for (var i = 0; i < logLines.length; i++) {
      html += '<li class="' + (logLines[i].indexOf("bounced") === 0 ? "is-bounce" : "") + '">' + logLines[i] + "</li>";
    }
    logEl.innerHTML = html;
  }
  function pad(s, n) { while (s.length < n) s += " "; return s; }

  function initParticles() {
    parts = [];
    var n = phone ? 240 : 520, nf = phone ? 110 : 190;
    var i, p;
    for (i = 0; i < n; i++) { p = {}; spawn(p, false, true); parts.push(p); }
    for (i = 0; i < nf; i++) { p = {}; spawn(p, true, true); parts.push(p); }
  }

  function smooth(e0, e1, x) { var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

  function update(dt) {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.state === 2) {
        // Dumping: out along a duct towards the IP8 bleed.
        p.u += dt * 0.7;
        if (p.u >= 1) { spawn(p, p.focus, false); }
        continue;
      }
      var v = p.z < -0.04 ? 0.2 : (p.z < Z_P1 + 0.01 ? 0.055 : 0.14);
      if (p.state === 1) v = 0.04;
      p.z += v * dt;

      if (p.state === 0 && p.z < 0) {
        // Diffuser: grains spread from the compressor annulus into the ring gaps.
        var rc = 0.375 + (p.g + p.f) / NGAP * 0.05;
        p.r = rc + (gapR(p.g, p.f) - rc) * smooth(-0.13, 0, p.z);
      } else if (p.state === 0 && p.z < Z_C1) {
        var tt = p.z / Z_C1; // 3 ms in the charge stage, tau about 3 ms
        p.c = tt / (tt + 1);
      } else if (p.state === 0 && p.z < Z_P1) {
        // Push stage: drift towards the slotted (earthed) wall of this gap.
        var dir = p.wall > p.r ? 1 : -1;
        var dr = DRIFT[p.s] * (PITCH / 0.002) * v * dt * dir;
        p.r += dr;
        if ((dir > 0 && p.r >= p.wall) || (dir < 0 && p.r <= p.wall)) {
          if (Math.random() < PASS) {
            p.state = 1;
            p.r = p.wall + dir * 0.0008;
            if (flashes.length < 60) flashes.push({ r: p.wall, th: p.th, z: p.z, t: 0, focus: p.focus });
            logEvent("captured", p);
          } else {
            p.r = p.wall - dir * 0.0004;
            p.state = 3;
            logEvent("bounced", p);
          }
        }
      } else if (p.state === 0 && p.z >= Z_P1) {
        p.state = 3;
      }
      if (p.state === 1 && p.z >= Z_P1 + 0.004) { p.state = 2; p.u = 0; p.r0 = p.r; }
      if (p.state === 3 && p.z > 0.5) spawn(p, p.focus, false);
      if (p.focus && p.z > 0.22 && p.state !== 2) spawn(p, true, false);
    }
    for (var j = flashes.length - 1; j >= 0; j--) {
      flashes[j].t += dt;
      if (flashes[j].t > 0.45) flashes.splice(j, 1);
    }
  }

  // Where a dumping grain is: plenum exit -> manifold ring -> duct to the IP8 bleed.
  function dumpPos(p) {
    var u = p.u, r, th, z;
    if (u < 0.35) {
      var a = u / 0.35;
      r = p.r0 + (R_MAN - p.r0) * a; th = p.th; z = Z_P1 + 0.004 + (Z_MAN - Z_P1) * a;
    } else {
      var b = (u - 0.35) / 0.65;
      var dth = ((p.duct - p.th + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      th = p.th + dth * Math.min(1, b * 3);
      r = R_MAN + 0.27 * Math.max(0, b - 0.25);
      z = Z_MAN - 0.2 * Math.max(0, b - 0.25);
    }
    return [r * Math.cos(th), r * Math.sin(th), z];
  }

  /* ---------- Drawing ---------- */
  var u = 0, uTarget = 0, uShown = -1, chapterW = [];
  var dragYaw = 0, dragPitch = 0, dragVel = 0, dragging = false;
  var mouseX = 0, mouseY = 0, mx = 0, my = 0, clock = 0;

  function lerp(a, b, t) { return a + (b - a) * t; }
  function interp(uu) {
    var i = Math.min(N - 2, Math.floor(uu));
    var f = reduce ? Math.round(uu - i) : smooth(0.14, 0.86, uu - i);
    var a = KEYS[i], b = KEYS[i + 1] || a;
    var k = {
      t: [lerp(a.t[0], b.t[0], f), lerp(a.t[1], b.t[1], f), lerp(a.t[2], b.t[2], f)],
      yaw: lerp(a.yaw, b.yaw, f), pitch: lerp(a.pitch, b.pitch, f),
      dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), f)),
      ox: lerp(a.ox, b.ox, f), oy: lerp(a.oy, b.oy, f), fov: lerp(a.fov, b.fov, f),
      cut: lerp(a.cut, b.cut, f)
    };
    var phoneMul = lerp(a.phone, b.phone, f);
    var eff = i + f;
    for (var c = 0; c < N; c++) chapterW[c] = Math.max(0, 1 - Math.abs(eff - c));
    // Portrait screens (phones, upright tablets): centre the model above the captions
    // and pull the camera back as the screen gets narrower.
    var aspect = W / H;
    if (aspect < 0.85) {
      var narrow = Math.min(1, Math.max(0, (0.85 - aspect) / 0.4));
      k.dist *= lerp(1, phoneMul, narrow);
      k.ox = 0.5; k.oy = phone ? 0.36 : 0.38;
    }
    // Slow drift in the hero and result chapters, plus a little pointer parallax.
    var drift = reduce ? 0 : Math.sin(clock * 0.16) * 7 * (chapterW[0] + chapterW[N - 1]);
    var free = 1 - chapterW[3];
    k.yaw += drift + (mx * 3 + dragYaw) * free;
    k.pitch += (my * 2 + dragPitch) * free;
    return k;
  }

  var navH = 0;
  function cssNav() {
    if (!navH) { var h = document.getElementById("site-header"); navH = h ? h.offsetHeight : 76; }
    return navH;
  }
  function label(text, value, x, y, z, dx, dy, alpha) {
    if (alpha < 0.02 || !project(x, y, z)) return;
    var ax = PX, ay = PY;
    var sc = Math.min(1, Math.max(0.55, W / 1300));
    dx *= sc; dy *= sc;
    ctx.font = "650 13px " + C.font;
    var tw = Math.max(ctx.measureText(text).width, value ? ctx.measureText(value).width * 1.05 : 0) + 30;
    if (dx >= 0 && ax + dx + tw > W - 12) dx = -dx;
    else if (dx < 0 && ax + dx - tw < 12) dx = -dx;
    var lx = ax + dx, ly = Math.min(H - 20, Math.max(cssNav() + 26, ay + dy));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col(C.text, 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(lx, ly);
    ctx.lineTo(lx + (dx >= 0 ? 10 : -10), ly); ctx.stroke();
    ctx.fillStyle = col(C.text, 0.95);
    ctx.beginPath(); ctx.arc(ax, ay, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = dx >= 0 ? "left" : "right";
    ctx.textBaseline = "middle";
    var tx = lx + (dx >= 0 ? 16 : -16);
    ctx.font = "650 13px " + C.font;
    ctx.fillText(text, tx, ly - (value ? 8 : 0));
    if (value) {
      ctx.font = "500 12px " + C.mono;
      ctx.fillStyle = col(C.text, 0.62);
      ctx.fillText(value, tx, ly + 9);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (!ctx || !W) return;
    var k = interp(u);
    setCamera(k);
    cutX = k.cut > 0.001 ? lerp(-0.7, 0.0, k.cut) : -9;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";

    var w = chapterW;
    var glow = C.glow > 0.5;
    var thin = phone ? 0.8 : 1;

    // --- Engine around it: casing, HP compressor, combustor (strongest in chapter 2)
    var eng = 0.08 + 0.92 * w[1];
    if (eng > 0.03) {
      var e = new Batch();
      addRing(e, 0.66, -0.66); addRing(e, 0.66, 0.56);
      addGenerators(e, 0.66, -0.66, 0.56, 10, 0.3);
      for (var s = 0; s < 6; s++) {
        var zs = -0.6 + s * 0.095;
        var hub = 0.355 + s * 0.003, tip = 0.47 - s * 0.007;
        addRing(e, hub, zs); addRing(e, tip, zs);
        var blades = phone ? 18 : 36;
        for (var bl = 0; bl < blades; bl++) {
          var a = (bl / blades) * Math.PI * 2 + s * 0.11;
          addLine(e, hub * Math.cos(a), hub * Math.sin(a), zs, tip * Math.cos(a + 0.05), tip * Math.sin(a + 0.05), zs + 0.02);
        }
      }
      addRing(e, 0.37, -0.028); addRing(e, 0.43, -0.028);
      // combustor liners and dome
      addRing(e, 0.3, 0.17); addRing(e, 0.52, 0.17); addRing(e, 0.3, 0.48); addRing(e, 0.52, 0.48);
      addGenerators(e, 0.3, 0.17, 0.48, 12); addGenerators(e, 0.52, 0.17, 0.48, 12, 0.13);
      addRing(e, 0.41, 0.19);
      // shaft
      addLine(e, 0, 0, -0.66, 0, 0, 0.56);
      stroke(e, C.line, 0.34 * eng, 0.14 * eng, thin);
      // fuel injectors on the dome
      ctx.fillStyle = col(C.sand, 0.6 * eng);
      for (var fi = 0; fi < 20; fi++) {
        var fa = (fi / 20) * Math.PI * 2;
        if (0.41 * Math.cos(fa) < cutX) continue;
        if (project(0.41 * Math.cos(fa), 0.41 * Math.sin(fa), 0.19)) { ctx.fillRect(PX - 1.5, PY - 1.5, 3, 3); }
      }
    }

    // --- ARES: push stage sheets (HV and slotted earthed, alternating)
    var hv = new Batch(), earth = new Batch(), shell = new Batch();
    var step = SHEET_STEP * (w[3] > 0.5 ? 1 : 1);
    for (var i = 0; i <= NGAP; i += step) {
      var r = R_IN + i * PITCH;
      var b = (i % 2 === 0) ? hv : earth;
      addRing(b, r, Z_C1); addRing(b, r, Z_P1);
    }
    // charge stage channel walls
    var chW = new Batch(), emit = new Batch();
    var cstep = SHEET_STEP > 2 ? 2 : 1;
    for (var c = 0; c <= NCH; c += cstep) addRing(chW, R_IN + c * CH_PITCH, 0);
    for (var c2 = 0; c2 < NCH; c2 += cstep) addRing(emit, R_IN + (c2 + 0.5) * CH_PITCH, 0.03);
    // outer and inner walls of the unit
    addRing(shell, R_IN, 0); addRing(shell, R_OUT, 0); addRing(shell, R_IN, Z_P1); addRing(shell, R_OUT, Z_P1);
    addGenerators(shell, R_OUT, 0, Z_P1, 24); addGenerators(shell, R_IN, 0, Z_P1, 16, 0.1);

    var fade = 1 - 0.55 * w[1];
    var pushF = fade * (1 - 0.6 * w[2] - 0.55 * w[4]);
    var chargeF = fade * (1 - 0.45 * w[4]);
    stroke(earth, C.line, 0.3 * pushF, 0.11 * pushF, thin);
    stroke(hv, C.charge, 0.32 * pushF, 0.12 * pushF, thin);
    stroke(chW, C.line, 0.26 * chargeF + 0.12 * w[2], 0.1 * chargeF, thin);
    stroke(shell, C.line, 0.7 * fade, 0.3 * fade, 1.2);
    // emitter rows: a corona glow, brightest in the charge chapter
    var pulse = reduce ? 1 : 0.85 + 0.15 * Math.sin(clock * 6);
    var eg = (0.3 + 0.7 * w[2]) * fade * pulse * (1 - 0.5 * w[4]);
    if (glow) stroke(emit, C.charge, 0.09 * eg, 0.04 * eg, 6);
    stroke(emit, C.charge, 0.75 * eg, 0.35 * eg, thin + 0.3 * w[2]);

    // --- Dump path: manifold ring and ducts to the IP8 bleed (chapter 5)
    var dumpA = 0.1 + 0.9 * w[4];
    var man = new Batch();
    addRing(man, R_MAN, Z_MAN);
    for (var d = 0; d < 4; d++) {
      var da = Math.PI / 4 + d * Math.PI / 2;
      var cx1 = Math.cos(da), sy1 = Math.sin(da);
      addLine(man, R_MAN * cx1, R_MAN * sy1, Z_MAN, 0.7 * cx1, 0.7 * sy1, Z_MAN - 0.04);
      addLine(man, 0.7 * cx1, 0.7 * sy1, Z_MAN - 0.04, 0.86 * cx1, 0.86 * sy1, Z_MAN - 0.22);
    }
    if (glow) stroke(man, C.charge, 0.12 * dumpA, 0.06 * dumpA, 6);
    stroke(man, C.charge, 0.8 * dumpA, 0.45 * dumpA, 1.6);

    // --- Section plane for the close-up: sheets cut through, slits, emitter teeth
    var sec = w[3];
    if (sec > 0.02) drawSection(sec);

    // --- Particles
    drawParticles(k);

    // --- Labels
    if (C.font) {
      var la = w[1];
      label("HP compressor", "6 stages, pressure ratio 6.5", 0, 0.47, -0.36, -40, -70, la);
      label("ARES", "719 °C · 44 bar · 14 cm long", 0, R_OUT, 0.07, 30, -84, la);
      label("Combustor", "", 0, 0.52, 0.4, 44, -30, la);
      var lc = w[2];
      var rEm = R_IN + 20.5 * CH_PITCH;
      label("Toothed emitters", "−34.8 kV, 0.1 mm tips", rEm * Math.cos(0.5), rEm * Math.sin(0.5), 0.03, 46, -46, lc);
      label("Charge stage", "6 cm", -R_OUT * 0.7071, -R_OUT * 0.7071, 0.0, -40, 60, lc);
      var ld = w[3];
      var xs = 0.004;
      label("HV sheet", "−14.6 kV", xs, gapR(G_FOCUS + 2, 0), 0.084, 30, -40, ld);
      label("Slotted earthed sheet", "0.5 mm slits, 30% open", xs, gapR(G_FOCUS + 5, 0), 0.1, 30, -40, ld);
      label("2 mm gap", "7.3 MV/m across it", xs, gapR(G_FOCUS - 2, 0.5), 0.112, 34, 44, ld);
      label("Toothed emitter", "−34.8 kV", xs, R_IN + 16.5 * CH_PITCH, 0.05, 24, -70, ld);
      var le = w[4];
      label("Manifold", "sand and 0.1% of the core air", R_MAN * Math.cos(2.4), R_MAN * Math.sin(2.4), Z_MAN, -30, -56, le);
      label("To the IP8 bleed", "then out into the bypass", 0.7 * 0.7071, -0.7 * 0.7071, Z_MAN - 0.04, 40, 36, le);
    }
  }

  function drawSection(a) {
    var xs = 0.004; // just behind the cut plane
    var lo = Math.max(0, G_FOCUS - 12), hi = Math.min(NGAP, G_FOCUS + 13);
    var hvP = new Path2D(), slitP = new Path2D(), wallP = new Path2D(), field = new Path2D();
    var i, r;
    for (i = lo; i <= hi; i++) {
      r = R_IN + i * PITCH;
      if (i % 2 === 0) {
        if (project(xs, r, Z_C1) ) { var x1 = PX, y1 = PY; if (project(xs, r, Z_P1)) { hvP.moveTo(x1, y1); hvP.lineTo(PX, PY); } }
      } else {
        // Slotted sheet: 0.5 mm slits, 30% open (drawn as gaps in the line)
        var slitPitch = 0.00167;
        for (var z = Z_C1; z < Z_P1 - 1e-6; z += slitPitch) {
          var z2 = Math.min(Z_P1, z + slitPitch * 0.7);
          if (project(xs, r, z)) { var sx = PX, sy = PY; if (project(xs, r, z2)) { slitP.moveTo(sx, sy); slitP.lineTo(PX, PY); } }
        }
      }
    }
    // charge stage walls and toothed emitters in section
    var teeth = new Path2D();
    for (i = 0; i <= NCH; i++) {
      r = R_IN + i * CH_PITCH;
      if (r < gapR(lo, 0) - 0.01 || r > gapR(hi, 0) + 0.01) continue;
      if (project(xs, r, 0)) { var wx = PX, wy = PY; if (project(xs, r, Z_C1)) { wallP.moveTo(wx, wy); wallP.lineTo(PX, PY); } }
      if (i < NCH) {
        var re = r + CH_PITCH / 2;
        if (project(xs, re, 0.002)) { var ex = PX, ey = PY; if (project(xs, re, Z_C1 - 0.002)) { teeth.moveTo(ex, ey); teeth.lineTo(PX, PY); } }
        for (var tz = 0.004; tz < Z_C1 - 0.002; tz += 0.0025) {
          var t0 = project(xs, re + 0.0011, tz), tx0 = PX, ty0 = PY;
          if (t0 && project(xs, re - 0.0011, tz)) { teeth.moveTo(tx0, ty0); teeth.lineTo(PX, PY); }
        }
      }
    }
    // field arrows across the gaps, HV towards the slotted wall
    if (!reduce || true) {
      for (i = lo; i < hi; i++) {
        var rHV = (i % 2 === 0) ? gapR(i, 0) : gapR(i, 1);
        var rE = earthedWall(i);
        for (var fz = Z_C1 + 0.008; fz < Z_P1; fz += 0.016) {
          var s1 = rHV + (rE - rHV) * 0.22, s2 = rHV + (rE - rHV) * 0.78;
          if (project(xs, s1, fz)) { var fx1 = PX, fy1 = PY; if (project(xs, s2, fz)) { field.moveTo(fx1, fy1); field.lineTo(PX, PY); var hd = (PY > fy1 ? 1 : -1) * 4; field.moveTo(PX - 3, PY - hd); field.lineTo(PX, PY); field.lineTo(PX + 3, PY - hd); } }
        }
      }
    }
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = col(C.charge, 0.85 * a); ctx.stroke(hvP);
    ctx.strokeStyle = col(C.line, 0.8 * a); ctx.stroke(slitP);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = col(C.line, 0.55 * a); ctx.stroke(wallP);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = col(C.charge, 0.75 * a); ctx.stroke(teeth);
    ctx.lineWidth = 1;
    ctx.strokeStyle = col(C.charge, 0.28 * a); ctx.stroke(field);
  }

  function drawParticles(k) {
    var w = chapterW;
    var closeUp = w[3];
    var genA = 1 - 0.75 * closeUp;
    var focA = Math.min(1, Math.max(0, closeUp * 1.6 - 0.25));
    var useGlow = C.glow > 0.5;
    if (useGlow) ctx.globalCompositeOperation = "lighter";
    var sandP = new Path2D(), chargeP = new Path2D(), midP = new Path2D(), thruP = new Path2D(), dumpP = new Path2D();
    var sandG = new Path2D(), chargeG = new Path2D(), thruG = new Path2D();
    var scale = cam.f;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var x, y, z;
      if (p.state === 2) { var q = dumpPos(p); x = q[0]; y = q[1]; z = q[2]; }
      else { x = p.r * Math.cos(p.th); y = p.r * Math.sin(p.th); z = p.z; }
      if (!p.focus && x < cutX) continue;
      if (!project(x, y, z)) continue;
      if (PX < -20 || PX > W + 20 || PY < -20 || PY > H + 20) continue;
      var a = p.focus ? focA : genA;
      if (a < 0.03) continue;
      // grain size on screen: real size is far too small, so a readable size that
      // still grows with the grain and with closeness
      var rad = Math.min(5.5, Math.max(0.9, (0.55 + SIZES[p.s] * 0.11) * Math.min(2.4, Math.max(0.6, scale * 0.0016 / PZ))));
      if (p.state === 2) rad *= 1 + 0.8 * w[4];
      var target;
      if (p.state === 2 || p.state === 1) target = dumpP;
      else if (p.state === 3) target = thruP;
      else if (p.c > 0.32) target = chargeP;
      else if (p.c > 0.12) target = midP;
      else target = sandP;
      if (a < 0.6 && target !== dumpP) { /* faint */ }
      target.moveTo(PX + rad, PY); target.arc(PX, PY, rad, 0, Math.PI * 2);
      if (useGlow && rad > 1.2) {
        var g = target === thruP ? thruG : (target === chargeP || target === dumpP ? chargeG : sandG);
        g.moveTo(PX + rad * 3, PY); g.arc(PX, PY, rad * 3, 0, Math.PI * 2);
      }
    }
    var base = genA * 0.75 + focA * 0.25;
    if (useGlow) {
      ctx.fillStyle = col(C.sand, 0.07 * base); ctx.fill(sandG);
      ctx.fillStyle = col(C.charge, 0.08 * base); ctx.fill(chargeG);
      ctx.fillStyle = col(C.sand, 0.1 * base); ctx.fill(thruG);
    }
    var alpha = Math.max(genA, focA);
    ctx.fillStyle = col(C.sand, 0.85 * alpha); ctx.fill(sandP);
    ctx.fillStyle = "rgba(" + mixRGB(C.sand, C.charge, 0.5) + "," + (0.85 * alpha).toFixed(3) + ")"; ctx.fill(midP);
    ctx.fillStyle = col(C.charge, 0.95 * alpha); ctx.fill(chargeP);
    ctx.fillStyle = col(C.charge, 0.7 * alpha); ctx.fill(dumpP);
    ctx.fillStyle = col(C.sand, 1 * alpha); ctx.fill(thruP);

    // slit flashes: a small ring where a grain passed through the wall
    ctx.lineWidth = 1.2;
    for (var j = 0; j < flashes.length; j++) {
      var fl = flashes[j];
      var fa = fl.focus ? focA : genA * 0.6;
      if (fa < 0.05) continue;
      var fx = fl.r * Math.cos(fl.th), fy = fl.r * Math.sin(fl.th);
      if (!fl.focus && fx < cutX) continue;
      if (!project(fx, fy, fl.z)) continue;
      var t = fl.t / 0.45;
      var rr = 2 + t * (fl.focus ? 14 : 6) * Math.min(2, scale * 0.0016 / PZ);
      ctx.strokeStyle = col(C.charge, (1 - t) * 0.9 * fa);
      ctx.beginPath(); ctx.arc(PX, PY, rr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function mixRGB(a, b, t) {
    var A = a.split(","), B = b.split(",");
    return [0, 1, 2].map(function (i) { return Math.round(+A[i] + (+B[i] - +A[i]) * t); }).join(",");
  }

  /* ---------- Loop ---------- */
  var running = false, visible = true, last = 0, raf = 0;
  function frame(now) {
    raf = 0;
    if (!running) return;
    var dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    clock += dt;
    mx += (mouseX - mx) * Math.min(1, dt * 3);
    my += (mouseY - my) * Math.min(1, dt * 3);
    // Ease the camera towards the scroll position instead of jumping with each wheel step.
    u += (uTarget - u) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(uTarget - u) < 0.0005) u = uTarget;
    // After a drag, the model keeps spinning briefly, then settles back to the chapter's view.
    if (!dragging) {
      dragYaw += dragVel * dt;
      dragVel *= Math.exp(-dt * 3);
      dragYaw *= Math.exp(-dt * 0.45);
      dragPitch *= Math.exp(-dt * 0.8);
    }
    update(dt * (1 - 0.7 * (chapterW[3] || 0)));
    draw();
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || reduce || !ctx) return;
    running = true; last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    u = uTarget;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function onScroll() {
    var p = progress();
    uTarget = p * (N - 1);
    if (!running) u = uTarget;
    setChapter(Math.min(N - 1, Math.max(0, Math.round(uTarget))));
    if (meter) meter.style.transform = "scaleX(" + p.toFixed(4) + ")";
    section.classList.toggle("is-moved", p > 0.02);
    if (!running && ctx) {
      var shown = reduce ? Math.round(u) : u;
      if (shown !== uShown) { uShown = shown; draw(); }
    }
  }

  var scrollQueued = false;
  window.addEventListener("scroll", function () {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () { scrollQueued = false; onScroll(); });
  }, { passive: true });

  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    window.addEventListener("pointermove", function (e) {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  // Drag to turn the model (mouse or a sideways finger; vertical swipes still scroll).
  var pin = section.querySelector(".core-pin");
  var dragX = 0, dragY = 0, dragT = 0, dragId = null;
  if (pin && ctx) {
    pin.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || reduce || e.target.closest("a, button, input, label")) return;
      dragging = true; dragId = e.pointerId;
      dragX = e.clientX; dragY = e.clientY; dragT = performance.now(); dragVel = 0;
      section.classList.add("is-dragging");
      try { pin.setPointerCapture(e.pointerId); } catch (err) { }
    });
    pin.addEventListener("pointermove", function (e) {
      if (!dragging || e.pointerId !== dragId) return;
      var now = performance.now(), dx = e.clientX - dragX, dy = e.clientY - dragY;
      var dtm = Math.max(1, now - dragT) / 1000;
      dragYaw = Math.max(-140, Math.min(140, dragYaw - dx * 0.28));
      dragPitch = Math.max(-18, Math.min(24, dragPitch + dy * 0.12));
      dragVel = (-dx * 0.28) / dtm * 0.6 + dragVel * 0.4;
      dragX = e.clientX; dragY = e.clientY; dragT = now;
      section.classList.add("is-moved");
    });
    var endDrag = function (e) {
      if (!dragging || (e && e.pointerId !== dragId)) return;
      dragging = false; dragId = null;
      if (performance.now() - dragT > 90) dragVel = 0;
      dragVel = Math.max(-260, Math.min(260, dragVel));
      section.classList.remove("is-dragging");
    };
    pin.addEventListener("pointerup", endDrag);
    pin.addEventListener("pointercancel", endDrag);
    pin.addEventListener("lostpointercapture", endDrag);
    window.addEventListener("blur", function () { endDrag(); });
  }

  setChapter(0);
  onScroll();

  if (!ctx) return;

  // Start once fonts are in (canvas labels use them) and the layout is final.
  function boot() {
    resize();
    initParticles();
    if (reduce) {
      // A still frame: grains spread along their paths, no flight between chapters.
      update(0);
      draw();
    }
    section.classList.add("is-live");
    onScroll();
    if (visible) start();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot); else boot();

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { var was = phone; resize(); if (was !== phone) initParticles(); onScroll(); }, 120);
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !document.hidden) start(); else stop();
    }, { rootMargin: "80px 0px" }).observe(section);
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else if (visible) start();
  });
  document.addEventListener("themechange", function () { readColours(); draw(); });
  var onReduce = function () {
    reduce = reduceQuery.matches;
    if (reduce) { stop(); draw(); } else if (visible) start();
  };
  if (reduceQuery.addEventListener) reduceQuery.addEventListener("change", onReduce);
})();
