/* 모든 페이지가 함께 쓰는 도구: 화면 설정, 미션 기록, 모눈종이 그래프 */
(function () {
  "use strict";

  const STORE = "ai-ml-lab";
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function save(s) {
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* 저장이 막힌 브라우저에서도 동작 */ }
  }
  const state = load();
  state.done = state.done || {};

  const root = document.documentElement;
  if (state.teacher) root.classList.add("teacher");
  if (state.projector) root.classList.add("projector");

  const css = getComputedStyle(root);
  const color = (name) => css.getPropertyValue("--" + name).trim();
  const C = {
    paper: color("paper"), grid: color("grid"), gridStrong: color("grid-strong"),
    ink: color("ink"), inkSoft: color("ink-soft"), inkFaint: color("ink-faint"),
    blue: color("blue"), red: color("red"), marker: color("marker"),
    green: color("green"), violet: color("violet"), white: "#ffffff",
  };

  /* ---------- 상단 토글 ---------- */
  function wireToggles() {
    document.querySelectorAll("[data-toggle]").forEach((btn) => {
      const key = btn.dataset.toggle;
      const sync = () => btn.setAttribute("aria-pressed", String(!!state[key]));
      sync();
      btn.addEventListener("click", () => {
        state[key] = !state[key];
        root.classList.toggle(key, state[key]);
        save(state);
        sync();
        window.dispatchEvent(new Event("resize"));
      });
    });
  }

  /* ---------- 토스트 ---------- */
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  /* ---------- 미션 ---------- */
  function refreshMissions() {
    document.querySelectorAll(".mission[data-id]").forEach((li) => {
      li.classList.toggle("done", !!state.done[li.dataset.id]);
    });
    document.querySelectorAll("[data-mission-count]").forEach((el) => {
      const items = document.querySelectorAll(".mission[data-id]");
      const n = [...items].filter((li) => state.done[li.dataset.id]).length;
      el.textContent = n + " / " + items.length;
    });
  }
  function complete(id) {
    if (state.done[id]) return;
    state.done[id] = Date.now();
    save(state);
    refreshMissions();
    const li = document.querySelector('.mission[data-id="' + id + '"]');
    toast("미션 성공! " + (li ? li.querySelector(".txt").textContent : ""));
  }
  function isDone(id) { return !!state.done[id]; }
  function resetAll() { state.done = {}; save(state); refreshMissions(); }

  /* ---------- 모눈종이 그래프 ---------- */
  class Plot {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.o = Object.assign({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, pad: 34, xlabel: "", ylabel: "", ticks: true, gridStep: 1 }, opts);
      this.onDraw = null;
      this.resize();
      new ResizeObserver(() => { this.resize(); if (this.onDraw) this.onDraw(); }).observe(canvas);
    }
    resize() {
      const r = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(10, r.width); this.h = Math.max(10, r.height);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const p = this.o.ticks ? this.o.pad : 6;
      this.box = { l: p + (this.o.ylabel ? 10 : 0), r: this.w - 10, t: 10, b: this.h - p - (this.o.xlabel ? 6 : 0) };
    }
    X(x) { const { l, r } = this.box; return l + (x - this.o.xmin) / (this.o.xmax - this.o.xmin) * (r - l); }
    Y(y) { const { t, b } = this.box; return b - (y - this.o.ymin) / (this.o.ymax - this.o.ymin) * (b - t); }
    toData(px, py) {
      const { l, r, t, b } = this.box;
      return [this.o.xmin + (px - l) / (r - l) * (this.o.xmax - this.o.xmin), this.o.ymin + (b - py) / (b - t) * (this.o.ymax - this.o.ymin)];
    }
    eventData(e) {
      const r = this.canvas.getBoundingClientRect();
      return this.toData(e.clientX - r.left, e.clientY - r.top);
    }
    inside(x, y) { return x >= this.o.xmin && x <= this.o.xmax && y >= this.o.ymin && y <= this.o.ymax; }
    clear() {
      const c = this.ctx;
      c.clearRect(0, 0, this.w, this.h);
      c.fillStyle = C.white; c.fillRect(0, 0, this.w, this.h);
      const { l, r, t, b } = this.box;
      c.fillStyle = C.paper; c.fillRect(l, t, r - l, b - t);
      const s = this.o.gridStep;
      c.lineWidth = 1;
      for (let x = Math.ceil(this.o.xmin / s) * s; x <= this.o.xmax + 1e-9; x += s) {
        c.strokeStyle = Math.abs(x) < 1e-9 ? C.gridStrong : C.grid;
        c.beginPath(); c.moveTo(Math.round(this.X(x)) + 0.5, t); c.lineTo(Math.round(this.X(x)) + 0.5, b); c.stroke();
      }
      for (let y = Math.ceil(this.o.ymin / s) * s; y <= this.o.ymax + 1e-9; y += s) {
        c.strokeStyle = Math.abs(y) < 1e-9 ? C.gridStrong : C.grid;
        c.beginPath(); c.moveTo(l, Math.round(this.Y(y)) + 0.5); c.lineTo(r, Math.round(this.Y(y)) + 0.5); c.stroke();
      }
      c.strokeStyle = C.ink; c.lineWidth = 2;
      c.strokeRect(l, t, r - l, b - t);
      if (this.o.ticks) {
        c.fillStyle = C.inkSoft; c.font = "600 12px " + getComputedStyle(document.body).fontFamily;
        const ts = this.o.tickStep || s * Math.max(1, Math.round((this.o.xmax - this.o.xmin) / s / 10));
        c.textAlign = "center"; c.textBaseline = "top";
        for (let x = Math.ceil(this.o.xmin / ts) * ts; x <= this.o.xmax + 1e-9; x += ts) c.fillText(fmt(x), this.X(x), b + 4);
        const tsy = this.o.tickStepY || ts;
        c.textAlign = "right"; c.textBaseline = "middle";
        for (let y = Math.ceil(this.o.ymin / tsy) * tsy; y <= this.o.ymax + 1e-9; y += tsy) c.fillText(fmt(y), l - 5, this.Y(y));
        c.fillStyle = C.ink; c.font = "700 13px " + getComputedStyle(document.body).fontFamily;
        if (this.o.xlabel) { c.textAlign = "right"; c.textBaseline = "bottom"; c.fillText(this.o.xlabel, r, this.h - 1); }
        if (this.o.ylabel) {
          c.save(); c.translate(11, t); c.rotate(-Math.PI / 2);
          c.textAlign = "right"; c.textBaseline = "middle"; c.fillText(this.o.ylabel, 0, 0); c.restore();
        }
      }
    }
    clip(fn) {
      const c = this.ctx, { l, r, t, b } = this.box;
      c.save(); c.beginPath(); c.rect(l, t, r - l, b - t); c.clip(); fn(c); c.restore();
    }
    dot(x, y, fill, opt) {
      opt = opt || {};
      const c = this.ctx, rad = opt.r || 7;
      c.beginPath(); c.arc(this.X(x), this.Y(y), rad, 0, Math.PI * 2);
      c.fillStyle = fill; c.fill();
      c.lineWidth = opt.lw || 2; c.strokeStyle = opt.stroke || C.white; c.stroke();
    }
    line(x1, y1, x2, y2, stroke, lw, dash) {
      const c = this.ctx;
      c.save(); c.setLineDash(dash || []);
      c.strokeStyle = stroke; c.lineWidth = lw || 2;
      c.beginPath(); c.moveTo(this.X(x1), this.Y(y1)); c.lineTo(this.X(x2), this.Y(y2)); c.stroke();
      c.restore();
    }
  }

  function fmt(v) {
    if (Math.abs(v) >= 100 || Number.isInteger(Math.round(v * 1000) / 1000) && Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
    return (Math.round(v * 100) / 100).toString();
  }

  /* 작은 꺾은선 그래프 (손실 기록용) */
  function lineChart(canvas, series, opts) {
    opts = opts || {};
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = r.width, h = r.height, l = 40, b = h - 22, t = 8, rr = w - 8;
    c.fillStyle = C.white; c.fillRect(0, 0, w, h);
    c.fillStyle = C.paper; c.fillRect(l, t, rr - l, b - t);
    c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(l, t, rr - l, b - t);
    let maxN = 1, maxV = opts.ymax || 0;
    series.forEach((s) => { maxN = Math.max(maxN, s.data.length - 1); if (!opts.ymax) s.data.forEach((v) => { if (isFinite(v)) maxV = Math.max(maxV, v); }); });
    if (maxV <= 0) maxV = 1;
    c.font = "600 11px " + getComputedStyle(document.body).fontFamily; c.fillStyle = C.inkSoft;
    c.textAlign = "right"; c.textBaseline = "middle";
    c.fillText(fmt(maxV), l - 4, t + 4); c.fillText("0", l - 4, b);
    c.textAlign = "right"; c.textBaseline = "top"; c.fillText(opts.xlabel || "반복 횟수", rr, b + 4);
    series.forEach((s) => {
      c.strokeStyle = s.color; c.lineWidth = 2.5; c.beginPath();
      s.data.forEach((v, i) => {
        const x = l + i / maxN * (rr - l), y = b - Math.min(v, maxV) / maxV * (b - t);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.stroke();
    });
  }

  function seeded(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function gauss(rand) { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("DOMContentLoaded", () => { wireToggles(); refreshMissions(); });

  window.Lab = { C, Plot, lineChart, toast, complete, isDone, resetAll, refreshMissions, fmt, seeded, gauss, state, save: () => save(state), reduceMotion };
})();
