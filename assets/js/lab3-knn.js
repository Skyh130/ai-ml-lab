(function () {
  "use strict";
  const { C, Plot, seeded, gauss } = Lab;

  function initial() {
    const r = seeded(5), out = [];
    for (let i = 0; i < 28; i++) {
      const red = i % 2 === 0;
      const cx = red ? 6.9 : 3.2, cy = red ? 3.2 : 6.6;
      out.push({ x: clamp(cx + gauss(r) * 1.35), y: clamp(cy + gauss(r) * 1.35), red });
    }
    return out;
  }
  function clamp(v) { return Math.max(0.3, Math.min(9.7, v)); }

  let pts = initial();
  const star = { x: 5, y: 5 };
  let team = "red", showMap = false, dragging = false, mapCache = null;
  const seenK = new Set();
  let lastAnswer = null;

  const kEl = document.getElementById("k");
  const plot = new Plot(document.getElementById("plot"), { xmin: 0, xmax: 10, ymin: 0, ymax: 10, gridStep: 1, tickStep: 2, xlabel: "운동을 좋아하는 정도", ylabel: "그림을 좋아하는 정도" });

  function neighbors(x, y, k) {
    return pts.map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d).slice(0, k);
  }
  function classify(x, y, k) {
    const nb = neighbors(x, y, k);
    let red = 0; nb.forEach((n) => { if (n.p.red) red++; });
    return { red, blue: nb.length - red, nb };
  }

  function buildMap() {
    const k = +kEl.value, cell = 6;
    const off = document.createElement("canvas");
    const { l, r, t, b } = plot.box;
    off.width = Math.ceil((r - l) / cell); off.height = Math.ceil((b - t) / cell);
    const c = off.getContext("2d"), img = c.createImageData(off.width, off.height);
    for (let j = 0; j < off.height; j++) for (let i = 0; i < off.width; i++) {
      const [x, y] = plot.toData(l + (i + 0.5) * cell, t + (j + 0.5) * cell);
      const v = classify(x, y, k), idx = (j * off.width + i) * 4;
      if (!pts.length) { img.data[idx + 3] = 0; continue; }
      const red = v.red > v.blue;
      img.data[idx] = red ? 240 : 47; img.data[idx + 1] = red ? 67 : 107; img.data[idx + 2] = red ? 90 : 255; img.data[idx + 3] = 50;
    }
    c.putImageData(img, 0, 0);
    mapCache = off;
  }

  function draw() {
    const k = +kEl.value;
    plot.clear();
    const { l, r, t, b } = plot.box;
    if (showMap && pts.length) {
      if (!mapCache) buildMap();
      plot.ctx.imageSmoothingEnabled = true;
      plot.ctx.drawImage(mapCache, l, t, r - l, b - t);
    }
    const v = classify(star.x, star.y, k);
    if (v.nb.length) {
      const far = v.nb[v.nb.length - 1].d;
      const c = plot.ctx;
      plot.clip(() => {
        c.save(); c.setLineDash([6, 6]); c.strokeStyle = C.ink; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(plot.X(star.x), plot.Y(star.y), Math.abs(plot.X(far) - plot.X(0)), Math.abs(plot.Y(far) - plot.Y(0)), 0, 0, Math.PI * 2); c.stroke(); c.restore();
        v.nb.forEach((n) => plot.line(star.x, star.y, n.p.x, n.p.y, n.p.red ? C.red : C.blue, 2));
      });
    }
    const near = new Set(v.nb.map((n) => n.p));
    pts.forEach((p) => plot.dot(p.x, p.y, p.red ? C.red : C.blue, near.has(p) ? { r: 9, stroke: C.ink, lw: 2.5 } : { r: 7 }));
    drawStar(v);
  }

  function drawStar(v) {
    const c = plot.ctx, cx = plot.X(star.x), cy = plot.Y(star.y), R = 15;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R;
      c.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
    }
    c.closePath();
    c.fillStyle = v.red === v.blue ? C.marker : v.red > v.blue ? C.red : C.blue;
    c.fill(); c.lineWidth = 3; c.strokeStyle = C.ink; c.stroke();
  }

  function update(reason) {
    const k = +kEl.value;
    document.getElementById("kOut").textContent = k;
    const v = classify(star.x, star.y, k);
    document.getElementById("vote").textContent = "축구 " + v.red + " : 미술 " + v.blue;
    const ans = v.red === v.blue ? "동점" : v.red > v.blue ? "축구부" : "미술부";
    const el = document.getElementById("answer");
    el.textContent = ans; el.style.color = ans === "축구부" ? C.red : ans === "미술부" ? C.blue : C.ink;
    if (reason === "move" && k >= 3 && Math.abs(v.red - v.blue) === 1) Lab.complete("knn-1");
    if (reason === "k" && lastAnswer && lastAnswer !== ans && ans !== "동점") Lab.complete("knn-2");
    if (reason !== "k" || ans !== "동점") lastAnswer = ans;
    if (showMap) { seenK.add(k); if (seenK.has(1) && seenK.has(15)) Lab.complete("knn-3"); }
    draw();
  }

  function dataChanged() { mapCache = null; update("data"); }

  kEl.addEventListener("input", () => { mapCache = null; update("k"); });

  document.querySelectorAll("[data-team]").forEach((btn) => btn.addEventListener("click", () => {
    team = btn.dataset.team;
    document.querySelectorAll("[data-team]").forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
  }));

  document.getElementById("map").addEventListener("click", (e) => {
    showMap = !showMap;
    e.currentTarget.setAttribute("aria-pressed", String(showMap));
    e.currentTarget.textContent = showMap ? "영역 지도 끄기" : "영역 지도 보기";
    update("map");
  });
  document.getElementById("noise").addEventListener("click", () => {
    const r = seeded(Date.now() % 100000);
    for (let i = 0; i < 4; i++) {
      const red = i % 2 === 0;
      const cx = red ? 3.2 : 6.9, cy = red ? 6.6 : 3.2;
      pts.push({ x: clamp(cx + gauss(r) * 1.2), y: clamp(cy + gauss(r) * 1.2), red });
    }
    dataChanged();
  });
  document.getElementById("clear").addEventListener("click", () => { pts = []; dataChanged(); });
  document.getElementById("resetData").addEventListener("click", () => { pts = initial(); dataChanged(); });

  const cv = plot.canvas;
  function local(e) { const rc = cv.getBoundingClientRect(); return [e.clientX - rc.left, e.clientY - rc.top]; }
  cv.addEventListener("pointerdown", (e) => {
    const [px, py] = local(e);
    if (Math.hypot(plot.X(star.x) - px, plot.Y(star.y) - py) < 22) {
      dragging = true; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; return;
    }
    const [x, y] = plot.eventData(e);
    const hit = pts.findIndex((p) => Math.hypot(plot.X(p.x) - px, plot.Y(p.y) - py) < 12);
    if (hit >= 0) pts.splice(hit, 1);
    else if (plot.inside(x, y)) pts.push({ x, y, red: team === "red" });
    dataChanged();
  });
  cv.addEventListener("pointermove", (e) => {
    if (!dragging) {
      const [px, py] = local(e);
      cv.style.cursor = Math.hypot(plot.X(star.x) - px, plot.Y(star.y) - py) < 22 ? "grab" : "crosshair";
      return;
    }
    const [x, y] = plot.eventData(e);
    star.x = Math.max(0, Math.min(10, x)); star.y = Math.max(0, Math.min(10, y));
    update("move");
  });
  const end = () => { dragging = false; cv.style.cursor = "crosshair"; };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);

  // 키보드로도 별 이동
  cv.tabIndex = 0;
  cv.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.25], ArrowDown: [0, -0.25] }[e.key];
    if (!d) return;
    e.preventDefault();
    star.x = Math.max(0, Math.min(10, star.x + d[0])); star.y = Math.max(0, Math.min(10, star.y + d[1]));
    update("move");
  });

  plot.onDraw = () => { mapCache = null; draw(); };
  update("init");
})();
