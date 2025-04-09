const rolloutEl = document.getElementById("rollout");
const trafficEl = document.getElementById("traffic");
const riskEl = document.getElementById("risk");
const thresholdEl = document.getElementById("threshold");

const stateEl = document.getElementById("state");
const exposedEl = document.getElementById("exposed");
const errEl = document.getElementById("err");
const p95El = document.getElementById("p95");
const logEl = document.getElementById("log");

const canvas = document.getElementById("chart");
const ctx = canvas.getContext("2d");

let history = [];
let totalExposed = 0;
let rollbackLock = false;

function appendLog(message, color = "#c7b4d3") {
  const li = document.createElement("li");
  li.textContent = `${new Date().toLocaleTimeString()} - ${message}`;
  li.style.color = color;
  logEl.prepend(li);
  if (logEl.children.length > 24) logEl.removeChild(logEl.lastChild);
}

function simulateMinute() {
  const rollout = Number(rolloutEl.value) / 100;
  const traffic = Number(trafficEl.value);
  const risk = Number(riskEl.value) / 100;
  const threshold = Number(thresholdEl.value) / 100;

  const exposed = Math.round(traffic * rollout);
  totalExposed += exposed;

  const errBase = 0.01 + rollout * risk * 0.2;
  const errRate = Math.max(0, errBase + (Math.random() - 0.5) * 0.02);
  const p95 = 130 + rollout * risk * 900 + Math.random() * 60;

  history.push({ rollout, errRate, p95 });
  if (history.length > 90) history.shift();

  if (!rollbackLock && errRate > threshold) {
    rolloutEl.value = String(Math.max(1, Math.floor(Number(rolloutEl.value) * 0.5)));
    rollbackLock = true;
    appendLog(`Guardrail breached: auto rollback triggered (error ${(errRate * 100).toFixed(2)}%)`, "#ff9cae");
    stateEl.textContent = "Rollback";
  } else if (errRate <= threshold * 0.75) {
    rollbackLock = false;
    stateEl.textContent = "Healthy";
  } else {
    stateEl.textContent = "Watch";
  }

  exposedEl.textContent = totalExposed.toLocaleString();
  errEl.textContent = `${(errRate * 100).toFixed(2)}%`;
  p95El.textContent = `${Math.round(p95)} ms`;

  draw();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#18121d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const pad = 26;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.strokeStyle = "#523c5f";
  ctx.strokeRect(pad, pad, w, h);

  if (!history.length) return;

  const maxP95 = Math.max(...history.map((x) => x.p95), 1);
  const maxErr = Math.max(...history.map((x) => x.errRate), 0.001);

  plot(history.map((x) => x.rollout), "#9de6ff");
  plot(history.map((x) => x.errRate / maxErr), "#ff9cb4");
  plot(history.map((x) => x.p95 / maxP95), "#ffd287");

  function plot(series, color) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    series.forEach((v, i) => {
      const x = pad + (w * i) / Math.max(series.length - 1, 1);
      const y = pad + h * (1 - v);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

function runN(n) {
  for (let i = 0; i < n; i += 1) simulateMinute();
}

function reset() {
  history = [];
  totalExposed = 0;
  rollbackLock = false;
  stateEl.textContent = "Healthy";
  exposedEl.textContent = "0";
  errEl.textContent = "0%";
  p95El.textContent = "0 ms";
  logEl.innerHTML = "";
  draw();
}

document.getElementById("tick").addEventListener("click", () => runN(1));
document.getElementById("run20").addEventListener("click", () => runN(20));
document.getElementById("promote").addEventListener("click", () => {
  rolloutEl.value = String(Math.min(100, Number(rolloutEl.value) + 10));
  appendLog(`Promoted rollout to ${rolloutEl.value}%`, "#9de6ff");
});
document.getElementById("reset").addEventListener("click", reset);

reset();
