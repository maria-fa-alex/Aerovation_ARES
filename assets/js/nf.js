/* 404 page: sand drifts across the page. Near the pointer (or a slow automatic
   emitter on touch screens) grains pick up charge, turn cyan and are pushed down
   onto a slotted wall, where they leave through the slits. */
(function () {
  "use strict";
  var canvas = document.querySelector(".nf-canvas");
  var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  if (!ctx) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 0, H = 0, DPR = 1, wallY = 0, grains = [], flashes = [];
  var px = -999, py = -999, pointerAt = 0, t = 0, C = {};
  var SLIT = 26, PITCH = 62; // slit width and spacing along the wall, in px

  function colours() {
    var cs = getComputedStyle(document.documentElement);
    var g = function (n) { return cs.getPropertyValue(n).trim().replace(/\s+/g, ","); };
    C.sand = g("--sc-sand"); C.charge = g("--sc-charge"); C.line = g("--sc-line");
  }
  function size() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    wallY = Math.round(H * 0.82);
  }
  function grain(anywhere) {
    return {
      x: anywhere ? Math.random() * W : -10 - Math.random() * 60,
      y: H * 0.08 + Math.random() * (wallY - H * 0.16),
      v: 26 + Math.random() * 34, r: 0.9 + Math.random() * 1.8, c: 0, vy: 0
    };
  }
  function onSlit(x) { var m = ((x % PITCH) + PITCH) % PITCH; return m < SLIT; }

  function step(dt) {
    t += dt;
    // Automatic emitter when the pointer has been still for a while.
    var ex = px, ey = py;
    if (t - pointerAt > 2.5) { ex = W * (0.5 + 0.32 * Math.sin(t * 0.37)); ey = H * (0.42 + 0.18 * Math.sin(t * 0.61)); }
    for (var i = 0; i < grains.length; i++) {
      var g = grains[i];
      var dx = g.x - ex, dy = g.y - ey, d2 = dx * dx + dy * dy;
      if (d2 < 150 * 150) g.c = Math.min(1, g.c + dt * 2.6);
      g.x += g.v * dt;
      if (g.c > 0.35) g.vy += (90 + 160 * g.c) * dt;
      g.vy *= Math.exp(-dt * 1.2);
      g.y += g.vy * dt;
      if (g.y >= wallY - g.r) {
        if (onSlit(g.x)) {
          if (flashes.length < 40) flashes.push({ x: g.x, t: 0 });
          grains[i] = grain(false);
          continue;
        }
        g.y = wallY - g.r; g.vy = -Math.abs(g.vy) * 0.35;
      }
      if (g.x > W + 12) grains[i] = grain(false);
    }
    for (var j = flashes.length - 1; j >= 0; j--) { flashes[j].t += dt; if (flashes[j].t > 0.5) flashes.splice(j, 1); }
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // the slotted wall
    ctx.strokeStyle = "rgba(" + C.line + ",0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x = 0; x < W; x += PITCH) { ctx.moveTo(x + SLIT, wallY); ctx.lineTo(Math.min(W, x + PITCH), wallY); }
    ctx.stroke();
    for (var i = 0; i < grains.length; i++) {
      var g = grains[i];
      ctx.fillStyle = "rgba(" + (g.c > 0.35 ? C.charge : C.sand) + "," + (0.55 + 0.45 * g.c).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 6.2832); ctx.fill();
    }
    ctx.lineWidth = 1.2;
    for (var j = 0; j < flashes.length; j++) {
      var f = flashes[j], k = f.t / 0.5;
      ctx.strokeStyle = "rgba(" + C.charge + "," + (0.9 * (1 - k)).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(f.x, wallY + 4, 3 + k * 16, 0, 6.2832); ctx.stroke();
    }
  }

  var last = 0, raf = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    step(dt); draw();
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && !reduce) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  colours(); size();
  var n = Math.round(Math.min(180, W * H / 9000));
  for (var i = 0; i < n; i++) grains.push(grain(true));
  draw();
  start();
  window.addEventListener("pointermove", function (e) { px = e.clientX; py = e.clientY; pointerAt = t; }, { passive: true });
  window.addEventListener("resize", function () { size(); draw(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
})();
