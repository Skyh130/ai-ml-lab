(function () {
  "use strict";
  const { C, Plot, seeded, fmt } = Lab;

  /* ============ 1부: 뉴런 하나 ============ */
  const GATES = { and: [0, 0, 0, 1], or: [0, 1, 1, 1], xor: [0, 1, 1, 0] };
  const INPUTS = [[0, 0], [0, 1], [1, 0], [1, 1]];
  let gate = "and", xorTries = 0;
  const w1 = document.getElementById("w1"), w2 = document.getElementById("w2"), bb = document.getElementById("bb");
  const gp = new Plot(document.getElementById("gatePlot"), { xmin: -0.5, xmax: 1.5, ymin: -0.5, ymax: 1.5, gridStep: 0.5, tickStep: 1, xlabel: "x₁", ylabel: "x₂" });
  const gateMsg = document.createElement("p");
  gateMsg.className = "stage-hint"; gateMsg.style.marginTop = "0.75rem"; gateMsg.setAttribute("aria-live", "polite");
  document.querySelector(".truth").after(gateMsg);

  function drawGate() {
    const a = +w1.value, b = +w2.value, c0 = +bb.value;
    gp.clear();
    gp.clip((c) => {
      const step = 4, { l, r, t, b: bt } = gp.box;
      c.fillStyle = "rgba(47, 107, 255, 0.16)";
      for (let py = t; py < bt; py += step) for (let px = l; px < r; px += step) {
        const [x, y] = gp.toData(px + step / 2, py + step / 2);
        if (a * x + b * y + c0 > 0) c.fillRect(px, py, step, step);
      }
      if (Math.abs(b) > 1e-6) gp.line(-1, (-c0 + a) / b, 2, (-c0 - 2 * a) / b, C.ink, 3);
      else if (Math.abs(a) > 1e-6) gp.line(-c0 / a, -1, -c0 / a, 2, C.ink, 3);
    });
    INPUTS.forEach((p, i) => gp.dot(p[0], p[1], GATES[gate][i] ? C.blue : C.red, { r: 13, stroke: C.ink, lw: 2.5 }));
  }

  function updateGate(fromUser) {
    const a = +w1.value, b = +w2.value, c0 = +bb.value;
    document.getElementById("w1o").textContent = fmt(a);
    document.getElementById("w2o").textContent = fmt(b);
    document.getElementById("bbo").textContent = fmt(c0);
    let correct = 0;
    document.getElementById("truth").innerHTML = INPUTS.map((p, i) => {
      const s = a * p[0] + b * p[1] + c0, out = s > 0 ? 1 : 0, ok = out === GATES[gate][i];
      if (ok) correct++;
      return "<tr><td>" + p[0] + "</td><td>" + p[1] + "</td><td>" + fmt(Math.round(s * 100) / 100) + "</td><td>" + out + "</td><td class='" + (ok ? "ok" : "no") + "'>" + GATES[gate][i] + (ok ? " ✓" : " ✗") + "</td></tr>";
    }).join("");
    if (fromUser && correct === 4) {
      if (gate === "and") Lab.complete("nn-1");
      if (gate === "or") Lab.complete("nn-2");
      gateMsg.textContent = "4개 모두 맞혔어요!";
    } else if (gate === "xor") {
      if (fromUser) xorTries++;
      gateMsg.textContent = xorTries >= 8 ? "아무리 바꿔도 4개를 다 맞힐 수 없어요. 파란 점 두 개는 대각선으로 떨어져 있어서 직선 하나로는 빨간 점과 나눌 수 없거든요." : "4개 중 " + correct + "개 맞힘";
      if (xorTries >= 8) Lab.complete("nn-3");
    } else gateMsg.textContent = "4개 중 " + correct + "개 맞힘";
    drawGate();
  }
  [w1, w2, bb].forEach((el) => el.addEventListener("input", () => updateGate(true)));
  document.querySelectorAll("#gate button").forEach((btn) => btn.addEventListener("click", () => {
    gate = btn.dataset.gate;
    document.querySelectorAll("#gate button").forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
    updateGate(false);
  }));
  gp.onDraw = drawGate;
  updateGate(false);

  /* ============ 2부: 신경망 놀이터 ============ */
  const LRS = [0.01, 0.03, 0.1, 0.3, 1, 3];
  const field = new Plot(document.getElementById("field"), { xmin: -6, xmax: 6, ymin: -6, ymax: 6, gridStep: 1, tickStep: 3, ticks: false });
  const netCanvas = document.getElementById("net");
  const lossCanvas = document.getElementById("lossChart");
  const el = (id) => document.getElementById(id);

  let cfg = { set: "circle", layers: 1, neurons: 4, act: "tanh", noise: 0.2, count: 150, lr: 0.3 };
  let net, train = [], test = [], epoch = 0, playing = false, hist = { tr: [], te: [] };
  let dataSeed = 1;

  const norm = (p) => [p.x / 6, p.y / 6];

  function rebuild(newData) {
    if (newData) dataSeed++;
    const r = seeded(dataSeed * 7919);
    train = NN.makeData(cfg.set, cfg.count, cfg.noise, r);
    test = NN.makeData(cfg.set, 100, cfg.noise, r);
    const sizes = [2].concat(Array(cfg.layers).fill(cfg.neurons), [1]);
    net = new NN.Net(sizes, cfg.act, seeded(dataSeed * 31 + cfg.layers * 7 + cfg.neurons));
    epoch = 0; hist = { tr: [], te: [] };
    el("netMsg").textContent = "";
    render();
  }

  function trainEpoch() {
    const idx = train.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for (let s = 0; s < idx.length; s += 10) {
      const bi = idx.slice(s, s + 10);
      net.trainBatch(bi.map((i) => norm(train[i])), bi.map((i) => train[i].label), cfg.lr);
    }
    epoch++;
  }

  function stats() {
    const X = train.map(norm), Y = train.map((p) => p.label), Xt = test.map(norm), Yt = test.map((p) => p.label);
    return { trL: net.loss(X, Y), teL: net.loss(Xt, Yt), trA: net.accuracy(X, Y), teA: net.accuracy(Xt, Yt) };
  }

  function colorFor(p) {
    // 0 → 빨강, 0.5 → 흰색, 1 → 파랑
    const red = [240, 67, 90], blue = [47, 107, 255], t = Math.abs(p - 0.5) * 2, c = p > 0.5 ? blue : red;
    return [255 + (c[0] - 255) * t * 0.55, 255 + (c[1] - 255) * t * 0.55, 255 + (c[2] - 255) * t * 0.55];
  }

  let fieldImg = null;
  function drawField() {
    const g = 60;
    if (!fieldImg) { fieldImg = document.createElement("canvas"); fieldImg.width = g; fieldImg.height = g; }
    const c = fieldImg.getContext("2d"), img = c.createImageData(g, g);
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
      const x = -6 + (i + 0.5) / g * 12, y = 6 - (j + 0.5) / g * 12;
      const col = colorFor(net.predict([x / 6, y / 6])), k = (j * g + i) * 4;
      img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    field.clear();
    const { l, r, t, b } = field.box, ctx = field.ctx;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fieldImg, l, t, r - l, b - t);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.strokeRect(l, t, r - l, b - t);
    const rad = Math.max(3.5, Math.min(6, field.w / 90));
    train.forEach((p) => field.dot(p.x, p.y, p.label ? C.blue : C.red, { r: rad, lw: 1.5 }));
    test.forEach((p) => field.dot(p.x, p.y, C.white, { r: rad, lw: 2, stroke: p.label ? C.blue : C.red }));
  }

  function drawNet() {
    const rc = netCanvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    netCanvas.width = rc.width * dpr; netCanvas.height = rc.height * dpr;
    const c = netCanvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rc.width, H = rc.height, sizes = net.sizes, L = sizes.length;
    c.fillStyle = C.paper; c.fillRect(0, 0, W, H);
    const maxN = Math.max(...sizes);
    const box = Math.max(12, Math.min(40, (H - 40) / maxN - 6));
    const colX = (l) => 30 + box / 2 + l * (W - 60 - box) / (L - 1);
    const rowY = (l, i) => { const n = sizes[l], gap = Math.min(box + 8, (H - 40) / n); return (H - 20) / 2 + (i - (n - 1) / 2) * gap; };
    // 연결선
    let wmax = 0.01;
    net.W.forEach((m) => m.forEach((row) => row.forEach((w) => { wmax = Math.max(wmax, Math.abs(w)); })));
    for (let l = 0; l < L - 1; l++) for (let j = 0; j < sizes[l + 1]; j++) for (let i = 0; i < sizes[l]; i++) {
      const w = net.W[l][j][i];
      c.strokeStyle = w > 0 ? "rgba(47,107,255,0.75)" : "rgba(240,67,90,0.75)";
      c.lineWidth = 0.5 + Math.abs(w) / wmax * 5;
      c.beginPath(); c.moveTo(colX(l) + box / 2, rowY(l, i)); c.lineTo(colX(l + 1) - box / 2, rowY(l + 1, j)); c.stroke();
    }
    // 뉴런마다 작은 지도
    const g = 14, maps = sizes.map((n) => Array.from({ length: n }, () => new Float32Array(g * g)));
    for (let jy = 0; jy < g; jy++) for (let ix = 0; ix < g; ix++) {
      const x = -1 + (ix + 0.5) / g * 2, y = 1 - (jy + 0.5) / g * 2;
      const A = net.forward([x, y]);
      A.forEach((layer, l) => layer.forEach((v, n) => { maps[l][n][jy * g + ix] = v; }));
    }
    const tmp = document.createElement("canvas"); tmp.width = g; tmp.height = g;
    const tc = tmp.getContext("2d");
    for (let l = 0; l < L; l++) for (let n = 0; n < sizes[l]; n++) {
      const m = maps[l][n], img = tc.createImageData(g, g);
      let mx = 1e-6; if (l > 0 && l < L - 1 && cfg.act === "relu") m.forEach((v) => { mx = Math.max(mx, v); });
      for (let k = 0; k < g * g; k++) {
        let p;
        if (l === L - 1) p = m[k];
        else if (l === 0 || cfg.act === "tanh") p = (m[k] + 1) / 2;
        else p = 0.5 + m[k] / mx / 2;
        const col = colorFor(p);
        img.data[k * 4] = col[0]; img.data[k * 4 + 1] = col[1]; img.data[k * 4 + 2] = col[2]; img.data[k * 4 + 3] = 255;
      }
      tc.putImageData(img, 0, 0);
      const x = colX(l) - box / 2, y = rowY(l, n) - box / 2;
      c.imageSmoothingEnabled = true; c.drawImage(tmp, x, y, box, box);
      c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(x, y, box, box);
    }
    c.fillStyle = C.ink; c.font = "700 12px " + getComputedStyle(document.body).fontFamily; c.textAlign = "center"; c.textBaseline = "bottom";
    for (let l = 0; l < L; l++) {
      const label = l === 0 ? "입력" : l === L - 1 ? "출력" : "은닉층 " + l;
      c.fillText(label, colX(l), H - 2);
    }
  }

  function render() {
    const s = stats();
    el("epoch").textContent = epoch;
    el("trainAcc").textContent = Math.round(s.trA * 100) + "%";
    el("testAcc").textContent = Math.round(s.teA * 100) + "%";
    el("testAcc").parentElement.className = "stat " + (s.teA >= 0.9 ? "good" : "");
    if (epoch > 0) { hist.tr.push(s.trL); hist.te.push(s.teL); }
    drawField(); drawNet();
    Lab.lineChart(lossCanvas, [{ data: hist.tr, color: C.ink }, { data: hist.te, color: C.violet }], { ymax: 1, xlabel: "학습 횟수" });
    if (epoch > 0) {
      if (cfg.set === "circle" && cfg.layers === 0 && epoch >= 100) {
        Lab.complete("nn-4");
        el("netMsg").textContent = "은닉층이 없으면 경계가 직선 하나뿐이라 원을 둘러쌀 수 없어요. 은닉층을 하나 추가해 보세요.";
      }
      if (cfg.set === "spiral" && s.teA >= 0.9) Lab.complete("nn-5");
      if (epoch >= 50 && s.trA - s.teA >= 0.12) {
        Lab.complete("nn-6");
        el("netMsg").textContent = "학습 데이터는 " + Math.round(s.trA * 100) + "% 맞히는데 시험 데이터는 " + Math.round(s.teA * 100) + "%만 맞혀요. 데이터를 외워 버린 과대적합입니다.";
      }
      if (!isFinite(s.trL)) el("netMsg").textContent = "학습률이 너무 커서 숫자가 폭발했어요. 학습률을 낮추고 처음부터 해 보세요.";
    }
  }

  function loop() {
    if (!playing) return;
    trainEpoch();
    render();
    if (epoch >= 3000) { setPlaying(false); el("netMsg").textContent = "3000번 학습했어요. 더 하려면 다시 학습 시작을 누르세요."; return; }
    requestAnimationFrame(loop);
  }
  function setPlaying(v) {
    playing = v;
    el("play").textContent = v ? "멈추기" : "학습 시작";
    if (v) requestAnimationFrame(loop);
  }

  el("play").addEventListener("click", () => { if (epoch >= 3000) epoch = 0; setPlaying(!playing); });
  el("restart").addEventListener("click", () => { rebuild(true); });

  function seg(id, key, attr) {
    document.querySelectorAll("#" + id + " button").forEach((btn) => btn.addEventListener("click", () => {
      document.querySelectorAll("#" + id + " button").forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
      cfg[key] = btn.dataset[attr];
      rebuild(false);
    }));
  }
  seg("dataset", "set", "set");
  seg("act", "act", "act");

  function setLayers(n) { cfg.layers = Math.max(0, Math.min(3, n)); el("layers").textContent = cfg.layers; rebuild(false); }
  el("layMinus").addEventListener("click", () => setLayers(cfg.layers - 1));
  el("layPlus").addEventListener("click", () => setLayers(cfg.layers + 1));

  el("neurons").addEventListener("input", (e) => { cfg.neurons = +e.target.value; el("neuronsOut").textContent = cfg.neurons; rebuild(false); });
  el("lr").addEventListener("input", (e) => { cfg.lr = LRS[+e.target.value]; el("lrOut").textContent = cfg.lr; });
  el("noise").addEventListener("input", (e) => { cfg.noise = +e.target.value; el("noiseOut").textContent = fmt(cfg.noise); rebuild(false); });
  el("count").addEventListener("input", (e) => { cfg.count = +e.target.value; el("countOut").textContent = cfg.count; rebuild(false); });

  el("lrOut").textContent = cfg.lr;
  field.onDraw = () => { if (net) drawField(); };
  new ResizeObserver(() => { if (net) { drawNet(); Lab.lineChart(lossCanvas, [{ data: hist.tr, color: C.ink }, { data: hist.te, color: C.violet }], { ymax: 1 }); } }).observe(netCanvas);
  rebuild(false);
})();
