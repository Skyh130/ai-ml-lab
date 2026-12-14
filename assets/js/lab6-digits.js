(function () {
  "use strict";
  const { C } = Lab;

  /* ---------- 모델 불러오기 ---------- */
  const M = window.DIGITS_MODEL;
  const layers = M.layers.map((l, k) => {
    const bin = atob(l.w), n = bin.length, w = new Float32Array(n);
    for (let i = 0; i < n; i++) { let v = bin.charCodeAt(i); if (v > 127) v -= 256; w[i] = v * l.scale; }
    return { w, b: Float32Array.from(l.b), nIn: M.sizes[k], nOut: M.sizes[k + 1] };
  });

  function forward(x) {
    const acts = [];
    let h = x;
    layers.forEach((L, k) => {
      const out = new Float32Array(L.nOut);
      out.set(L.b);
      for (let i = 0; i < L.nIn; i++) {
        const xi = h[i]; if (xi === 0) continue;
        const row = i * L.nOut;
        for (let j = 0; j < L.nOut; j++) out[j] += xi * L.w[row + j];
      }
      if (k < layers.length - 1) for (let j = 0; j < out.length; j++) out[j] = Math.max(0, out[j]);
      acts.push(out); h = out;
    });
    const z = acts[acts.length - 1], mx = Math.max(...z);
    let s = 0; const p = Array.from(z, (v) => { const e = Math.exp(v - mx); s += e; return e; });
    return { p: p.map((v) => v / s), acts };
  }

  /* ---------- 그리기 ---------- */
  const pad = document.getElementById("pad"), ctx = pad.getContext("2d");
  let drawing = false, last = null, inked = false, raf = 0;
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 20; ctx.strokeStyle = C.ink;

  function pos(e) {
    const r = pad.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * pad.width, (e.clientY - r.top) / r.height * pad.height];
  }
  pad.addEventListener("pointerdown", (e) => {
    drawing = true; last = pos(e); pad.setPointerCapture(e.pointerId);
    ctx.beginPath(); ctx.arc(last[0], last[1], ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill();
    inked = true; schedule();
  });
  pad.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const p = pos(e);
    ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    last = p; schedule();
  });
  const end = () => { if (drawing) { drawing = false; predict(true); } };
  pad.addEventListener("pointerup", end);
  pad.addEventListener("pointercancel", end);

  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; predict(false); }); }

  /* ---------- MNIST처럼 맞추기: 20×20 안에 넣고 무게중심을 가운데로 ---------- */
  function toInput() {
    const W = pad.width, H = pad.height, src = ctx.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (src[(y * W + x) * 4 + 3] > 20) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, s = 20 / Math.max(bw, bh);
    const tw = Math.max(1, Math.round(bw * s)), th = Math.max(1, Math.round(bh * s));
    const small = new Float32Array(tw * th);
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      const sx0 = x0 + tx / s, sx1 = x0 + (tx + 1) / s, sy0 = y0 + ty / s, sy1 = y0 + (ty + 1) / s;
      let sum = 0, n = 0;
      for (let y = Math.floor(sy0); y < Math.ceil(sy1); y++) for (let x = Math.floor(sx0); x < Math.ceil(sx1); x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        sum += src[(y * W + x) * 4 + 3]; n++;
      }
      small[ty * tw + tx] = n ? sum / n / 255 : 0;
    }
    let cx = 0, cy = 0, m = 0;
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const v = small[y * tw + x]; cx += v * x; cy += v * y; m += v; }
    cx /= m; cy /= m;
    const ox = Math.round(13.5 - cx), oy = Math.round(13.5 - cy);
    const out = new Float32Array(784);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const X = x + ox, Y = y + oy;
      if (X >= 0 && X < 28 && Y >= 0 && Y < 28) out[Y * 28 + X] = Math.min(1, small[y * tw + x] * 1.15);
    }
    return { x: out, ink: m };
  }

  /* ---------- 화면 ---------- */
  const barsEl = document.getElementById("bars");
  barsEl.innerHTML = Array.from({ length: 10 }, (_, d) => "<div class='bar' data-d='" + d + "'><b>" + d + "</b><div class='track'><div class='fill'></div></div><span>0%</span></div>").join("");
  const bars = [...barsEl.children];
  const guessEl = document.getElementById("guess"), confEl = document.getElementById("conf");
  const right = document.getElementById("right"), wrong = document.getElementById("wrong");
  let current = null, tally = { ok: 0, no: 0 };
  Lab.state.digitsRight = Lab.state.digitsRight || [];

  function paintGrid(id, vals, w, h, rgb) {
    const cv = document.getElementById(id), c = cv.getContext("2d"), img = c.createImageData(w, h);
    let mx = 1e-6; vals.forEach((v) => { if (v > mx) mx = v; });
    for (let i = 0; i < w * h; i++) {
      const v = Math.min(1, (vals[i] || 0) / mx);
      img.data[i * 4] = rgb[0] * v; img.data[i * 4 + 1] = rgb[1] * v; img.data[i * 4 + 2] = rgb[2] * v; img.data[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }

  function show(res, input) {
    const p = res ? res.p : new Array(10).fill(0);
    let top = 0; p.forEach((v, i) => { if (v > p[top]) top = i; });
    bars.forEach((b, i) => {
      b.querySelector(".fill").style.width = (p[i] * 100).toFixed(1) + "%";
      b.querySelector("span").textContent = Math.round(p[i] * 100) + "%";
      b.classList.toggle("top", !!res && i === top);
    });
    guessEl.textContent = res ? top : "?";
    confEl.textContent = res ? (p[top] >= 0.9 ? "확신해요" : p[top] >= 0.5 ? "아마도요" : "잘 모르겠어요") + " (" + Math.round(p[top] * 100) + "%)" : "숫자를 써 주세요";
    paintGrid("input28", input ? input.x : [], 28, 28, [255, 255, 255]);
    paintGrid("h1", res ? res.acts[0] : [], 16, 8, [255, 225, 77]);
    paintGrid("h2", res ? res.acts[1] : [], 8, 8, [255, 225, 77]);
    return { top, conf: p[top] };
  }

  function predict(final) {
    const input = toInput();
    if (!input) { show(null, null); return; }
    const res = forward(input.x);
    const r = show(res, input);
    if (final) {
      current = r;
      right.disabled = false; wrong.disabled = false;
      if (r.conf < 0.5 && input.ink > 25) Lab.complete("dg-3");
    }
  }

  function updateTally() {
    document.getElementById("tally").textContent = tally.ok + tally.no
      ? "이번 시간 기록: 맞힘 " + tally.ok + "번, 틀림 " + tally.no + "번. 맞힌 숫자 종류: " + Lab.state.digitsRight.slice().sort().join(", ")
      : "";
  }
  right.addEventListener("click", () => {
    if (!current) return;
    tally.ok++;
    if (!Lab.state.digitsRight.includes(current.top)) { Lab.state.digitsRight.push(current.top); Lab.save(); }
    if (Lab.state.digitsRight.length >= 5) Lab.complete("dg-1");
    right.disabled = wrong.disabled = true; updateTally();
  });
  wrong.addEventListener("click", () => {
    if (!current) return;
    tally.no++; Lab.complete("dg-2");
    right.disabled = wrong.disabled = true; updateTally();
  });

  document.getElementById("clear").addEventListener("click", () => {
    ctx.clearRect(0, 0, pad.width, pad.height); inked = false; current = null;
    right.disabled = wrong.disabled = true; show(null, null);
  });

  show(null, null);
})();
