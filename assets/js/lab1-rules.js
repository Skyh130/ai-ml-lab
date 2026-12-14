(function () {
  "use strict";
  const { C, Plot, seeded, gauss } = Lab;

  function makeMessages(seed, n) {
    const r = seeded(seed), out = [];
    for (let i = 0; i < n; i++) {
      const spam = i % 2 === 0;
      const v = spam ? 5.2 + gauss(r) * 1.8 : 1.8 + gauss(r) * 1.3;
      out.push({ x: Math.max(0, Math.min(10, Math.round(v))), spam });
    }
    return out;
  }
  const train = makeMessages(7, 60);
  const test = makeMessages(2024, 20);

  const th = document.getElementById("th");
  const outs = [document.getElementById("thOut"), document.getElementById("thOut2")];
  const plot = new Plot(document.getElementById("plot"), { xmin: -0.5, xmax: 10.5, ymin: 0, ymax: 15, gridStep: 1, tickStep: 1, tickStepY: 100, xlabel: "의심 단어 수" });
  const sweepCanvas = document.getElementById("sweep");
  let sweep = new Array(12).fill(null), best = -1;

  function score(data, t) {
    let ok = 0, fp = 0, fn = 0;
    data.forEach((m) => {
      const said = m.x >= t;
      if (said === m.spam) ok++;
      else if (said) fp++;
      else fn++;
    });
    return { acc: ok / data.length, ok, fp, fn };
  }

  function draw() {
    const t = +th.value;
    plot.clear();
    plot.clip((c) => {
      c.fillStyle = "rgba(240, 67, 90, 0.09)";
      c.fillRect(plot.X(t - 0.5), plot.box.t, plot.box.r - plot.X(t - 0.5), plot.box.b - plot.box.t);
    });
    const stacks = {};
    const order = train.slice().sort((a, b) => a.spam - b.spam);
    order.forEach((m) => {
      const k = stacks[m.x] = (stacks[m.x] || 0) + 1;
      plot.dot(m.x, k - 0.45, m.spam ? C.red : C.blue, { r: Math.max(5, Math.min(9, plot.w / 90)) });
    });
    plot.line(t - 0.5, 0, t - 0.5, 15, C.ink, 3);
    const c = plot.ctx;
    c.fillStyle = C.ink; c.font = "700 14px " + getComputedStyle(document.body).fontFamily;
    c.textAlign = "left"; c.textBaseline = "top";
    if (t <= 10) c.fillText("스팸 판정", plot.X(t - 0.5) + 6, plot.box.t + 4);
    c.textAlign = "right";
    if (t >= 1) c.fillText("정상 판정", plot.X(t - 0.5) - 6, plot.box.t + 4);
  }

  function drawSweep() {
    const r = sweepCanvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    sweepCanvas.width = r.width * dpr; sweepCanvas.height = r.height * dpr;
    const c = sweepCanvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = r.width, h = r.height, l = 40, b = h - 24, t = 10;
    c.fillStyle = C.paper; c.fillRect(0, 0, w, h);
    c.strokeStyle = C.grid; c.lineWidth = 1;
    [0.5, 0.75, 1].forEach((v) => { const y = b - v * (b - t); c.beginPath(); c.moveTo(l, y); c.lineTo(w - 6, y); c.stroke(); });
    c.font = "600 11px " + getComputedStyle(document.body).fontFamily; c.fillStyle = C.inkSoft;
    c.textAlign = "right"; c.textBaseline = "middle";
    [0.5, 0.75, 1].forEach((v) => c.fillText(Math.round(v * 100) + "%", l - 5, b - v * (b - t)));
    const bw = (w - l - 6) / 12;
    for (let i = 0; i < 12; i++) {
      const x = l + i * bw;
      c.fillStyle = C.inkSoft; c.textAlign = "center"; c.textBaseline = "top";
      c.fillText(i + "개", x + bw / 2, b + 5);
      if (sweep[i] == null) continue;
      const v = sweep[i], y = b - Math.max(0, v - 0) * (b - t);
      c.fillStyle = i === best ? C.green : C.gridStrong;
      c.fillRect(x + bw * 0.18, y, bw * 0.64, b - y);
      if (i === best) { c.fillStyle = C.green; c.textBaseline = "bottom"; c.fillText(Math.round(v * 100) + "%", x + bw / 2, y - 2); }
    }
    c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(l, b); c.lineTo(w - 6, b); c.stroke();
  }

  function update(fromUser) {
    const t = +th.value;
    outs.forEach((o) => (o.textContent = t));
    const s = score(train, t);
    document.getElementById("acc").textContent = Math.round(s.acc * 100) + "%";
    document.getElementById("fp").textContent = s.fp + "개";
    document.getElementById("fn").textContent = s.fn + "개";
    document.getElementById("acc").parentElement.className = "stat " + (s.acc >= 0.85 ? "good" : "");
    if (s.acc >= 0.85 && fromUser) Lab.complete("rules-1");
    draw();
  }
  th.addEventListener("input", () => update(true));

  document.getElementById("learn").addEventListener("click", async (e) => {
    const btn = e.currentTarget; btn.disabled = true;
    sweep = new Array(12).fill(null); best = -1;
    let bestAcc = -1, bestI = 0;
    for (let i = 0; i < 12; i++) {
      th.value = i; update();
      sweep[i] = score(train, i).acc;
      if (sweep[i] > bestAcc) { bestAcc = sweep[i]; bestI = i; }
      drawSweep();
      await new Promise((r) => setTimeout(r, Lab.reduceMotion ? 0 : 170));
    }
    best = bestI; th.value = bestI; update(); drawSweep();
    Lab.toast("컴퓨터가 찾은 규칙: 의심 단어 " + bestI + "개 이상이면 스팸 (정확도 " + Math.round(bestAcc * 100) + "%)");
    Lab.complete("rules-2");
    btn.disabled = false;
  });

  document.getElementById("test").addEventListener("click", () => {
    const t = +th.value, s = score(test, t), tr = score(train, t);
    document.getElementById("testResult").innerHTML =
      "기준 <strong>" + t + "개</strong>로 새 문자 20개를 판정했더니 <strong>" + s.ok + "개</strong>를 맞혔습니다 (" + Math.round(s.acc * 100) +
      "%). 공부한 문자 60개에서는 " + Math.round(tr.acc * 100) + "%였어요.";
    Lab.complete("rules-3");
  });

  plot.onDraw = draw;
  new ResizeObserver(drawSweep).observe(sweepCanvas);
  update();
})();
