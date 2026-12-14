/* 브라우저 안에서 도는 아주 작은 신경망 (입력 2개 → 은닉층 → 출력 1개)
   라이브러리 없이 짠 코드라서, 원리가 궁금한 학생은 직접 읽어 볼 수 있습니다. */
(function () {
  "use strict";

  const ACT = {
    tanh: { f: Math.tanh, d: (y) => 1 - y * y },
    relu: { f: (x) => (x > 0 ? x : 0), d: (y) => (y > 0 ? 1 : 0) },
    sigmoid: { f: (x) => 1 / (1 + Math.exp(-x)), d: (y) => y * (1 - y) },
  };

  class Net {
    // sizes 예: [2, 4, 4, 1]
    constructor(sizes, act, rand) {
      this.sizes = sizes;
      this.act = ACT[act] || ACT.tanh;
      this.actName = act;
      rand = rand || Math.random;
      this.W = []; this.B = [];
      for (let l = 0; l < sizes.length - 1; l++) {
        const nIn = sizes[l], nOut = sizes[l + 1];
        const s = Math.sqrt((act === "relu" ? 2 : 1) / nIn);
        this.W.push(Array.from({ length: nOut }, () => Array.from({ length: nIn }, () => (rand() * 2 - 1) * s * 1.7)));
        this.B.push(Array.from({ length: nOut }, () => (act === "relu" ? 0.1 : 0)));
      }
    }
    // 모든 층의 값을 돌려줌 (그림 그릴 때 사용). 마지막 층은 0~1 사이 확률
    forward(x) {
      const A = [x];
      for (let l = 0; l < this.W.length; l++) {
        const last = l === this.W.length - 1, prev = A[l], out = new Array(this.W[l].length);
        for (let j = 0; j < out.length; j++) {
          let z = this.B[l][j];
          const w = this.W[l][j];
          for (let i = 0; i < prev.length; i++) z += w[i] * prev[i];
          out[j] = last ? ACT.sigmoid.f(z) : this.act.f(z);
        }
        A.push(out);
      }
      return A;
    }
    predict(x) { const A = this.forward(x); return A[A.length - 1][0]; }

    // 한 번의 학습(미니배치 경사하강법). 평균 손실을 돌려줌
    trainBatch(xs, ys, lr) {
      const L = this.W.length;
      const gW = this.W.map((m) => m.map((r) => r.map(() => 0)));
      const gB = this.B.map((v) => v.map(() => 0));
      let loss = 0;
      for (let n = 0; n < xs.length; n++) {
        const A = this.forward(xs[n]);
        const p = A[L][0], y = ys[n];
        loss += -(y * Math.log(p + 1e-9) + (1 - y) * Math.log(1 - p + 1e-9));
        let delta = [p - y];
        for (let l = L - 1; l >= 0; l--) {
          const prev = A[l];
          for (let j = 0; j < delta.length; j++) {
            gB[l][j] += delta[j];
            for (let i = 0; i < prev.length; i++) gW[l][j][i] += delta[j] * prev[i];
          }
          if (l > 0) {
            const nd = new Array(prev.length).fill(0);
            for (let i = 0; i < prev.length; i++) {
              let s = 0;
              for (let j = 0; j < delta.length; j++) s += this.W[l][j][i] * delta[j];
              nd[i] = s * this.act.d(prev[i]);
            }
            delta = nd;
          }
        }
      }
      const k = lr / xs.length;
      for (let l = 0; l < L; l++)
        for (let j = 0; j < this.W[l].length; j++) {
          this.B[l][j] -= k * gB[l][j];
          for (let i = 0; i < this.W[l][j].length; i++) this.W[l][j][i] -= k * gW[l][j][i];
        }
      return loss / xs.length;
    }
    loss(xs, ys) {
      let s = 0;
      for (let n = 0; n < xs.length; n++) { const p = this.predict(xs[n]); s += -(ys[n] * Math.log(p + 1e-9) + (1 - ys[n]) * Math.log(1 - p + 1e-9)); }
      return xs.length ? s / xs.length : 0;
    }
    accuracy(xs, ys) {
      let c = 0;
      for (let n = 0; n < xs.length; n++) if ((this.predict(xs[n]) > 0.5 ? 1 : 0) === ys[n]) c++;
      return xs.length ? c / xs.length : 0;
    }
  }

  /* 연습용 데이터 모양 (좌표 범위 -6 ~ 6) */
  function makeData(kind, n, noise, rand) {
    const g = () => Lab.gauss(rand) * noise;
    const pts = [];
    for (let i = 0; i < n; i++) {
      let x, y, label;
      if (kind === "circle") {
        label = i % 2;
        const r = label ? rand() * 2.2 : 3.4 + rand() * 2;
        const a = rand() * Math.PI * 2;
        x = r * Math.cos(a); y = r * Math.sin(a);
      } else if (kind === "xor") {
        x = (rand() * 2 - 1) * 5; y = (rand() * 2 - 1) * 5;
        const px = x + (x > 0 ? 0.4 : -0.4), py = y + (y > 0 ? 0.4 : -0.4);
        x = px; y = py; label = x * y > 0 ? 1 : 0;
      } else if (kind === "spiral") {
        label = i % 2;
        const t = (Math.floor(i / 2) / (n / 2)) * 1.75 * Math.PI;
        const r = t * 1.05 + 0.4;
        const a = t + (label ? Math.PI : 0);
        x = r * Math.cos(a); y = r * Math.sin(a);
      } else {
        label = i % 2;
        const cx = label ? 2.3 : -2.3;
        x = cx + Lab.gauss(rand) * 1.2; y = cx * 0.6 + Lab.gauss(rand) * 1.2;
      }
      pts.push({ x: x + g(), y: y + g(), label });
    }
    return pts;
  }

  window.NN = { Net, makeData, ACT };
})();
