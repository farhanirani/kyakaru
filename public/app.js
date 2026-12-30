// ponytail: last-write-wins whole-file save; ceiling: two tabs clobber.
// Run locally: saves to data.txt (localStorage mirrors it). Hosted publicly: localStorage only.
const STORE = "content-spin-v1";
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const COLORS = ["#FF90E8", "#FFC900", "#5ED3C5", "#9DB8FF", "#FF9F5A", "#C9A7FF"];
// least-used colour wins, so ideas get spread across the palette
const nextColor = () => COLORS.map((c) => [c, data.ideas.filter((i) => i.color === c).length]).sort((a, b) => a[1] - b[1])[0][0];
let data = { ideas: [], currentId: null };
let rotation = 0;
let spinning = false;
let editingId = null;
let addList = "spin";
let dragId = null;

const $ = (id) => document.getElementById(id);
const pending = () => data.ideas.filter((i) => !i.done && i.list === "spin"); // wheel only uses the spin list
const todos = () => data.ideas.filter((i) => !i.done && i.list === "todo");
const current = () => pending().find((i) => i.id === data.currentId) || null;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// fill in anything older or imported data is missing
function adopt(d) {
  data = d && Array.isArray(d.ideas) ? d : { ideas: [], currentId: null };
  data.ideas.forEach((i) => { if (i.list !== "todo") i.list = "spin"; if (!i.color) i.color = nextColor(); });
  if (!current()) data.currentId = null;
  const c = current();
  if (c) rotation = angleFor(pending().indexOf(c));
}

const stored = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } };

async function load() {
  let d = null;
  if (LOCAL) {
    try { d = JSON.parse(await (await fetch("data.txt")).text()); } catch { warn(); }
  }
  adopt(d || stored());
  render();
}

async function save() {
  const body = JSON.stringify(data);
  let kept = true;
  try { localStorage.setItem(STORE, body); } catch { kept = false; }
  if (!LOCAL) { if (!kept) warn("This browser is blocking storage - changes will be lost on reload."); return; }
  try { if (!(await fetch("data.txt", { method: "POST", body })).ok) warn(); } catch { warn(); }
}

function warn(msg = "Server not running - changes only saved in this browser. Run start.bat.") {
  if ($("server-warn")) return;
  const el = document.createElement("div");
  el.id = "server-warn"; el.className = "server-warn";
  el.textContent = msg;
  document.body.prepend(el);
}

function commit() { save(); render(); }

/* ---------- wheel ---------- */
const canvas = $("wheel"), ctx = canvas.getContext("2d");
const segDeg = () => 360 / pending().length;
// rotation (clockwise degrees) that puts the centre of segment i under the top pointer
const angleFor = (i) => rotation - (rotation % 360) + ((360 - (i + 0.5) * segDeg()) % 360);

function drawWheel() {
  const list = pending(), n = list.length, W = canvas.width, R = W / 2;
  ctx.clearRect(0, 0, W, W);
  if (!n) {
    ctx.fillStyle = "#E4E4DE"; ctx.beginPath(); ctx.arc(R, R, R, 0, 7); ctx.fill();
    ctx.fillStyle = "#5C5C55"; ctx.font = "700 26px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Add some ideas!", R, R + 9);
    return;
  }
  const seg = (Math.PI * 2) / n, c = current();
  list.forEach((idea, i) => {
    const a0 = -Math.PI / 2 + i * seg, a1 = a0 + seg;
    ctx.beginPath(); ctx.moveTo(R, R); ctx.arc(R, R, R - 2, a0, a1); ctx.closePath();
    ctx.globalAlpha = c && c !== idea ? 0.35 : 1; // dim the losers, keep their colours
    ctx.fillStyle = idea.color;
    ctx.fill(); ctx.lineWidth = c === idea ? 5 : n > 1 ? 2 : 0; ctx.strokeStyle = "#000"; ctx.stroke();
    ctx.save(); ctx.translate(R, R); ctx.rotate(a0 + seg / 2);
    ctx.fillStyle = "#000"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.font = `700 ${Math.max(11, Math.min(24, 600 / n))}px Inter, sans-serif`;
    const t = idea.text.length > 22 ? idea.text.slice(0, 21) + "…" : idea.text;
    ctx.fillText(t, R - 28, 0); ctx.restore(); ctx.globalAlpha = 1;
  });
  canvas.style.transform = `rotate(${rotation}deg)`;
}

function spin() {
  const list = pending();
  if (spinning || data.currentId || !list.length) return;
  const i = Math.floor(Math.random() * list.length), seg = segDeg();
  const jitter = (Math.random() - 0.5) * seg * 0.7;
  const mod = (((360 - (i + 0.5) * seg + jitter) % 360) + 360) % 360;
  rotation += ((mod - (rotation % 360) + 360) % 360) + 360 * 6;
  spinning = true; render();
  canvas.style.transform = `rotate(${rotation}deg)`;
  setTimeout(() => {
    spinning = false;
    data.currentId = list[i].id;
    commit();
  }, 5100);
}

/* ---------- render ---------- */
function esc(s) { const d = document.createElement("div"); d.textContent = s; return d.innerHTML; }

function render() {
  const c = current(), p = pending(), done = data.ideas.filter((i) => i.done);
  if (!spinning) drawWheel();
  $("wheel-wrap").classList.toggle("locked", !!c);
  $("spin").disabled = spinning || !!c || !p.length;
  $("spin").textContent = spinning ? "Spinning…" : "Spin";
  $("hint").textContent = c ? "Wheel is locked until you finish this one or give up on it."
    : p.length ? "" : "Add an idea below to get started.";
  $("n-pending").textContent = `(${p.length})`;
  $("n-done").textContent = `(${done.length})`;

  $("today").innerHTML = spinning ? `<div class="today empty">Spinning…</div>` : c
    ? `<div class="today" style="background:${c.color}"><div class="label">Do this today</div><div class="text">${esc(c.text)}</div>
        <div class="row"><button data-act="done" data-id="${c.id}">Mark done ✓</button>
        <button class="ghost" data-act="respin">Not doing it - spin again</button></div></div>`
    : `<div class="today empty">Nothing picked yet. Spin the wheel!</div>`;

  const row = (i) => `<li draggable="true" data-id="${i.id}" class="${i.id === data.currentId ? "chosen" : ""}" style="${i.id === data.currentId ? `background:${i.color}` : ""}">
      <span class="t">${esc(i.text)}</span>${i.id === data.currentId ? '<span class="badge">TODAY</span>' : ""}
      <button class="sm ghost" data-act="done" data-id="${i.id}">Done</button>
      <button class="sm ghost" data-act="edit" data-id="${i.id}">Edit</button>
      <button class="sm ghost danger" data-act="del" data-id="${i.id}">Delete</button></li>`;
  $("pending").innerHTML = p.map(row).join("") || `<li class="none">No spin ideas. Add or drag one here.</li>`;
  $("todos").innerHTML = todos().map(row).join("") || `<li class="none">No TODOs. Add or drag one here.</li>`;
  $("n-todo").textContent = `(${todos().length})`;

  $("done").innerHTML = done.length ? done.slice().reverse().map((i) => `<li class="finished">
      <span class="t">${esc(i.text)}</span><span class="when">${i.doneAt || ""}</span>
      <button class="sm ghost" data-act="undo" data-id="${i.id}">Undo</button>
      <button class="sm ghost danger" data-act="del" data-id="${i.id}">Delete</button></li>`).join("")
    : `<li class="none">Nothing completed yet.</li>`;
}

/* ---------- actions ---------- */
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b || spinning) return;
  const idea = data.ideas.find((i) => i.id === b.dataset.id), act = b.dataset.act;
  if (act === "respin") { data.currentId = null; commit(); }
  else if (act === "done") {
    idea.done = true; idea.doneAt = new Date().toLocaleDateString("en-CA");
    if (data.currentId === idea.id) data.currentId = null;
    commit();
  } else if (act === "undo") { idea.done = false; delete idea.doneAt; commit(); }
  else if (act === "edit") openDlg(idea);
  else if (act === "del" && confirm(`Delete "${idea.text}"?`)) {
    data.ideas = data.ideas.filter((i) => i !== idea);
    if (data.currentId === idea.id) data.currentId = null;
    commit();
  }
});

const dlg = $("dlg");
function openDlg(idea, list) {
  editingId = idea ? idea.id : null;
  if (list) addList = list;
  $("dlg-title").textContent = idea ? "Edit idea" : addList === "todo" ? "New TODO" : "New spin idea";
  $("d-text").value = idea ? idea.text : "";
  dlg.showModal(); $("d-text").focus();
}
$("add").onclick = () => openDlg(null, "spin");
$("add-todo").onclick = () => openDlg(null, "todo");
$("spin").onclick = spin;
$("dlg-cancel").onclick = () => dlg.close();
$("dlg-form").onsubmit = (e) => {
  e.preventDefault();
  const text = $("d-text").value.trim();
  if (!text) return;
  if (editingId) { data.ideas.find((i) => i.id === editingId).text = text; dlg.close(); }
  else { data.ideas.push({ id: uid(), text, done: false, list: addList, color: nextColor() }); $("d-text").value = ""; $("d-text").focus(); } // stays open for rapid adding
  commit();
};

/* ---------- drag & drop between lists (drop before the hovered row, else at the end) ---------- */
function dropTarget(ul, y) {
  return [...ul.querySelectorAll("li[data-id]:not(.dragging)")].find((li) => {
    const r = li.getBoundingClientRect();
    return y < r.top + r.height / 2;
  });
}
document.addEventListener("dragstart", (e) => {
  const li = e.target.closest && e.target.closest("li[data-id]");
  if (!li || spinning) return e.preventDefault();
  dragId = li.dataset.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId);
  setTimeout(() => li.classList.add("dragging"));
});
document.addEventListener("dragover", (e) => {
  const ul = e.target.closest && e.target.closest(".drop");
  document.querySelectorAll(".drop.over").forEach((u) => u !== ul && u.classList.remove("over"));
  if (!ul || !dragId) return;
  e.preventDefault(); ul.classList.add("over");
});
document.addEventListener("drop", (e) => {
  const ul = e.target.closest && e.target.closest(".drop");
  if (!ul || !dragId) return;
  e.preventDefault();
  const idea = data.ideas.find((i) => i.id === dragId);
  const before = dropTarget(ul, e.clientY);
  data.ideas = data.ideas.filter((i) => i !== idea);
  idea.list = ul.dataset.list;
  const at = before ? data.ideas.findIndex((i) => i.id === before.dataset.id) : data.ideas.length;
  data.ideas.splice(at, 0, idea);
  if (idea.list === "todo" && data.currentId === idea.id) data.currentId = null; // pulled off the wheel
  commit();
});
document.addEventListener("dragend", () => {
  dragId = null;
  document.querySelectorAll(".dragging, .over").forEach((el) => el.classList.remove("dragging", "over"));
});

/* ---------- backup: move data between browsers ---------- */
$("export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = "content-spin-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("import").onclick = () => { if (!spinning) $("import-file").click(); };
$("import-file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = ""; // so picking the same file again still fires
  if (!file) return;
  let d = null;
  try { d = JSON.parse(await file.text()); } catch {}
  const ok = d && Array.isArray(d.ideas) && d.ideas.every((i) => i && typeof i.text === "string" && typeof i.id === "string");
  if (!ok) return alert("That is not a Content Spin backup. Nothing was changed.");
  // ids and colours end up inside HTML attributes, so don't trust the file's
  d.ideas.forEach((i) => {
    if (!/^[\w-]+$/.test(i.id)) { const id = uid(); if (d.currentId === i.id) d.currentId = id; i.id = id; }
    if (!COLORS.includes(i.color)) delete i.color;
    if (i.doneAt && !/^\d{4}-\d{2}-\d{2}$/.test(i.doneAt)) delete i.doneAt;
  });
  if (spinning || !confirm(`Replace everything here with ${d.ideas.length} ideas from the file?`)) return;
  adopt(d);
  commit();
};

load();
