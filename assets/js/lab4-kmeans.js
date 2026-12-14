(function () {
  "use strict";
  const { C, Plot, seeded, gauss, fmt } = Lab;
  const COLORS = [C.red, C.blue, C.green, C.violet, "#ff8a3d", "#0fb5c9"];

  const plot = new Plot(document.getElementById("plot"), { xmin: 0, xmax: 16, ymin: 0, ymax: 12, gridStep: 1, tickStep: 2, ticks: true });
  const kEl = document.getElementById("k");

  let pts = [], centers = [], assign = [], phase = 0, iter = 0, finished = false, auto = null;
  let stepOnly = true;
  const results = {}; // 같은 데이터에서 k별 결과 기록
  let dataId = 0;

  function makeData(seed) {
    const r = seeded(seed);
    const nC = 3 + Math.floor(r() * 3);
    const cs = [];
    for (let i = 0; i < nC; i++) cs.push({ x: 2.5 + r() * 11, y: 2 + r() * 8, s: 0.7 + r() * 0.8 });
    const out = [];
    for (let i = 0; i < 90; i++) {
      const c = cs[i % nC];
      out.push({ x: Math.max(0.3, Math.min(15.7, c.x + gauss(r) * c.s)), y: Math.max(0.3, Math.min(11.7, c.y + gauss(r) * c.s)) });
    }
    return out;
  }

  function avgDist() {
    if (!centers.length || !pts.length) return null;
    let s = 0;
    pts.forEach((p) => { s += Math.min(...centers.map((c) => Math.hypot(c.x - p.x, c.y - p.y))); });
    return s / pts.length;
  }

  function placeRandom() {
    stopAuto();
    const k = +kEl.value, r = seeded((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    centers = Array.from({ length: k }, () => ({ x: 1 + r() * 14, y: 1 + r() * 10 }));
    assign = pts.map(() => -1); phase = 0; iter = 0; finished = false; stepOnly = true;
    update();
  }

  function doAssign() {
    let changed = false;
    pts.forEach((p, i) => {
      let best = 0, bd = Infinity;
      centers.forEach((c, j) => { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = j; } });
      if (assign[i] !== best) { assign[i] = best; changed = true; }
    });
    return changed;
  }
  function doMove() {
    let moved = 0;
    centers.forEach((c, j) => {
      let sx = 0, sy = 0, n = 0;
      pts.forEach((p, i) => { if (assign[i] === j) { sx += p.x; sy += p.y; n++; } });
      if (n) { const nx = sx / n, ny = sy / n; moved += Math.hypot(nx - c.x, ny - c.y); c.x = nx; c.y = ny; }
    });
    return moved;
  }

  function step(fromButton) {
    if (!centers.length) { placeRandom(); return; }
    if (finished) return;
    if (!fromButton) stepOnly = false;
    if (phase === 0) {
      const changed = doAssign();
      if (!changed && iter > 0) { finish(); return; }
      phase = 1;
    } else {
      doMove(); phase = 0; iter++;
    }
    update();
  }

  function finish() {
    finished = true; stopAuto();
    const d = avgDist(), k = centers.length;
    if (stepOnly) Lab.complete("km-1");
    const key = dataId + ":" + k;
    const prev = results[key];
    if (prev && Math.abs(prev - d) / prev > 0.03) Lab.complete("km-2");
    results[key] = prev ? Math.min(prev, d) : d;
    const ks = Object.keys(results).filter((x) => x.startsWith(dataId + ":"));
    if (ks.length >= 2) Lab.complete("km-3");
    const hist = ks.map((x) => "부스 " + x.split(":")[1] + "개 → " + fmt(results[x]) ).join(", ");
    document.getElementById("history").textContent = "이 지도에서 얻은 가장 짧은 평균 거리: " + hist;
    update();
  }

  function stopAuto() { if (auto) { clearInterval(auto); auto = null; document.getElementById("auto").textContent = "끝까지 자동으로"; } }

  function draw() {
    plot.clear();
    const c = plot.ctx;
    // 학생과 부스를 잇는 선
    if (centers.length && assign[0] !== -1) {
      plot.clip(() => pts.forEach((p, i) => { const ce = centers[assign[i]]; if (ce) plot.line(p.x, p.y, ce.x, ce.y, COLORS[assign[i]] + "40", 1); }));
    }
    pts.forEach((p, i) => plot.dot(p.x, p.y, assign[i] >= 0 ? COLORS[assign[i]] : C.inkFaint, { r: 6, lw: 1.5 }));
    centers.forEach((ce, j) => {
      const x = plot.X(ce.x), y = plot.Y(ce.y), s = 14;
      c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath();
      c.fillStyle = COLORS[j]; c.fill(); c.lineWidth = 3; c.strokeStyle = C.ink; c.stroke();
      c.fillStyle = C.white; c.font = "800 12px " + getComputedStyle(document.body).fontFamily; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(String(j + 1), x, y + 1);
    });
  }

  function update() {
    document.getElementById("kOut").textContent = kEl.value;
    document.getElementById("iter").textContent = iter;
    const d = avgDist();
    document.getElementById("dist").textContent = d == null ? "-" : fmt(d) + "칸";
    const st = document.getElementById("status");
    st.textContent = !centers.length ? "부스를 놓아 주세요" : finished ? "완료: 더 이상 안 바뀜" : phase === 0 ? "다음: ① 고르기" : "다음: ② 옮기기";
    document.getElementById("p1").classList.toggle("on", centers.length > 0 && !finished && phase === 0);
    document.getElementById("p2").classList.toggle("on", centers.length > 0 && !finished && phase === 1);
    draw();
  }

  kEl.addEventListener("input", () => { document.getElementById("kOut").textContent = kEl.value; placeRandom(); });
  document.getElementById("init").addEventListener("click", placeRandom);
  document.getElementById("step").addEventListener("click", () => { stopAuto(); step(true); });
  document.getElementById("auto").addEventListener("click", (e) => {
    if (auto) { stopAuto(); return; }
    if (!centers.length || finished) placeRandom();
    e.currentTarget.textContent = "멈추기";
    auto = setInterval(() => step(false), Lab.reduceMotion ? 60 : 450);
  });
  document.getElementById("newData").addEventListener("click", () => {
    stopAuto(); dataId++;
    pts = makeData(1000 + Math.floor(Math.random() * 1e6)); centers = []; assign = pts.map(() => -1); finished = false; iter = 0; phase = 0;
    document.getElementById("history").textContent = "";
    update();
  });

  plot.canvas.addEventListener("pointerdown", (e) => {
    const [x, y] = plot.eventData(e);
    if (!plot.inside(x, y)) return;
    pts.push({ x, y }); assign.push(-1); dataId++;
    if (centers.length) { finished = false; phase = 0; }
    update();
  });

  pts = makeData(42); assign = pts.map(() => -1);
  plot.onDraw = draw;
  update();
})();
