(function () {
  "use strict";
  const { C, Plot, seeded, gauss, fmt } = Lab;

  const r = seeded(11);
  let pts = [1, 2, 2.5, 3.5, 4, 5, 6, 6.5, 7.5, 8.5].map((x) => ({ x, y: Math.max(5, Math.min(100, 38 + 6.2 * x + gauss(r) * 6)) }));

  const W0 = 2, B0 = 70;
  const wEl = document.getElementById("w"), bEl = document.getElementById("b");
  let w = W0, b = B0, steps = 0, history = [], running = false, lr = 0.008;
  let outlierPending = false;

  const plot = new Plot(document.getElementById("plot"), { xmin: 0, xmax: 10, ymin: 0, ymax: 110, gridStep: 1, tickStep: 1, tickStepY: 10, xlabel: "공부 시간 (시간)", ylabel: "점수" });
  const lossCanvas = document.getElementById("loss");
  const msg = document.getElementById("msg");

  const mse = () => pts.reduce((s, p) => s + (w * p.x + b - p.y) ** 2, 0) / Math.max(1, pts.length);
  function bestFit() {
    const n = pts.length; if (n < 2) return { w: 0, b: n ? pts[0].y : 50 };
    const mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n;
    let sxy = 0, sxx = 0; pts.forEach((p) => { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; });
    const bw = sxx ? sxy / sxx : 0; return { w: bw, b: my - bw * mx };
  }
  function minMse() { const f = bestFit(); return pts.reduce((s, p) => s + (f.w * p.x + f.b - p.y) ** 2, 0) / Math.max(1, pts.length); }

  function draw() {
    plot.clear();
    plot.clip(() => {
      pts.forEach((p) => plot.line(p.x, p.y, p.x, w * p.x + b, C.red, 2.5));
      plot.line(-1, w * -1 + b, 11, w * 11 + b, C.ink, 3.5);
      const py = w * 7 + b;
      plot.line(7, 0, 7, py, C.violet, 1.5, [5, 5]);
      plot.dot(7, py, C.violet, { r: 6 });
    });
    pts.forEach((p) => plot.dot(p.x, p.y, C.blue, { r: 8 }));
  }

  function readout() {
    document.getElementById("wOut").textContent = (w >= 0 ? "+" : "") + fmt(w) + "점";
    document.getElementById("bOut").textContent = fmt(b) + "점";
    const m = mse();
    document.getElementById("mse").textContent = isFinite(m) && m < 1e6 ? fmt(m) : "폭발!";
    document.getElementById("mse").parentElement.className = "stat " + (m < 80 ? "good" : m > 1000 ? "bad" : "");
    const p = w * 7 + b;
    document.getElementById("pred").textContent = isFinite(p) && Math.abs(p) < 1e4 ? Math.round(p) + "점" : "?";
    document.getElementById("steps").textContent = steps;
    draw();
    Lab.lineChart(lossCanvas, [{ data: history, color: C.red }], { ymax: history.length ? Math.max(100, Math.min(history[0] * 1.15, 3000)) : 100, xlabel: "학습 횟수" });
  }

  function setSliders() { wEl.value = w; bEl.value = b; }

  wEl.addEventListener("input", () => { stop(); w = +wEl.value; readout(); if (mse() < 80) Lab.complete("reg-1"); });
  bEl.addEventListener("input", () => { stop(); b = +bEl.value; readout(); if (mse() < 80) Lab.complete("reg-1"); });

  document.querySelectorAll("#lr button").forEach((btn) => btn.addEventListener("click", () => {
    document.querySelectorAll("#lr button").forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
    lr = +btn.dataset.lr;
  }));

  function step() {
    const n = pts.length; if (!n) return;
    let gw = 0, gb = 0;
    pts.forEach((p) => { const e = w * p.x + b - p.y; gw += 2 * e * p.x / n; gb += 2 * e / n; });
    w -= lr * gw; b -= lr * gb; steps++;
    history.push(mse());
  }

  function stop() {
    running = false;
    document.getElementById("train").textContent = "학습 시작";
  }

  function loop() {
    if (!running) return;
    const target = minMse();
    for (let i = 0, n = lr > 0.04 ? 1 : 8; i < n && running; i++) {
      step();
      const m = mse();
      if (!isFinite(m) || Math.abs(w) > 500 || m > 1e6) {
        stop(); setSliders(); readout();
        msg.textContent = "오차가 줄지 않고 폭발했어요. 한 걸음이 너무 커서 골짜기를 계속 뛰어넘었기 때문입니다.";
        if (lr > 0.04) Lab.complete("reg-3");
        return;
      }
      if (m - target < 0.05) {
        stop(); setSliders(); readout();
        msg.textContent = steps + "번 고쳐서 오차가 가장 작은 직선에 도착했어요. 이제 더 고쳐도 오차가 줄지 않습니다.";
        Lab.complete("reg-2");
        if (outlierPending) { Lab.complete("reg-4"); outlierPending = false; }
        return;
      }
      if (steps >= 8000) { stop(); readout(); msg.textContent = "8000번을 고쳤지만 아직 도착하지 못했어요. 학습률이 작으면 오래 걸립니다."; return; }
    }
    setSliders(); readout();
    // 학습률이 너무 크면 튀는 모습이 보이도록 천천히
    if (lr > 0.04) setTimeout(() => requestAnimationFrame(loop), 140);
    else requestAnimationFrame(loop);
  }

  document.getElementById("train").addEventListener("click", (e) => {
    if (running) { stop(); return; }
    if (pts.length < 2) { msg.textContent = "점이 두 개 이상 있어야 직선을 찾을 수 있어요."; return; }
    if (!isFinite(mse()) || Math.abs(w) > 500) { w = W0; b = B0; }
    history = [mse()];
    steps = 0;
    msg.textContent = "학습 중이에요. 오차 그래프가 내려가는지 지켜보세요.";
    running = true; e.currentTarget.textContent = "멈추기";
    requestAnimationFrame(loop);
  });

  document.getElementById("reset").addEventListener("click", () => {
    stop(); w = W0; b = B0; steps = 0; history = []; msg.textContent = ""; setSliders(); readout();
  });

  plot.canvas.addEventListener("pointerdown", (e) => {
    const [x, y] = plot.eventData(e);
    const rect = plot.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const hit = pts.findIndex((p) => Math.hypot(plot.X(p.x) - px, plot.Y(p.y) - py) < 14);
    if (hit >= 0) pts.splice(hit, 1);
    else if (plot.inside(x, y)) {
      const f = bestFit();
      const np = { x: Math.round(x * 10) / 10, y: Math.max(0, Math.min(110, Math.round(y))) };
      if (pts.length >= 2 && Math.abs(f.w * np.x + f.b - np.y) > 30) outlierPending = true;
      pts.push(np);
    }
    readout();
  });

  plot.onDraw = draw;
  new ResizeObserver(readout).observe(lossCanvas);
  setSliders(); readout();
})();
