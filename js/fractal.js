/* The Septet of Septets viewer: Nathan's "Fractal Sevens" graphic as rows that open and close.
   Each row is seven boxes; the seventh (or the septet's name) opens the next seven. Tap a box for its passage.
   Data: data/fractal7.js (built by tools/build_fractal.py from the drawio). */
window.Fractal = (function(){
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const nice = s => String(s).replace(/ - /g, " · ").replace(/(\d)-(\d)/g, "$1–$2");
const DEFAULT_OPEN = ["days", "years", "septets"];
const EXT = ["beatitudes", "chiasm12"];

let st = null, keyH = null;

function mount(el, data, rowId, n){
  const rows = data.levels, byId = {};
  rows.forEach((r, i) => { r.idx = i; byId[r.id] = r; });
  st = {el, data, rows, byId, open: new Set(DEFAULT_OPEN), sel: null, extOpen: false};

  el.innerHTML = `
  <div class="fx">
    <p class="eyebrow">The Poetry of John's Apocalypse · Chiasm</p>
    <h1>The Septet of Septets</h1>
    <p class="lede">Revelation's fractal sevens: from the seven days of Creation, through the seven thousand years, to the seven sevens of Revelation and the seven angels of D&amp;C 88. Open a row to see its seven. Tap any box to read the passage.</p>
    <p class="cx-credit">Arrangement by Hyrum W. Hawks · from his chart “${esc(cap(data.title))}”</p>
    <div class="fx-tools"><button data-all="1">Open all</button><button data-all="0">Close all</button><button data-all="d">Start over</button></div>
    <div class="fx-tree">${rows.map(rowHTML).join("")}</div>
    <p class="fx-loop"><button class="fx-back">↺ The angels reveal the seven seals again: back to the Seven Thousand Years</button></p>
    ${extHTML(data.external)}
    <p class="cx-note">KJV text, with the Joseph Smith Translation where marked JST. Chapter 12 follows JST verse numbers. Box text is from Hyrum's chart.</p>
  </div>`;
  // the panel lives on <body>: inside <main> the footer would paint over it
  const layer = document.createElement("div");
  layer.className = "fx fx-layer";
  layer.innerHTML = `<div class="fx-scrim" hidden></div><aside class="fx-panel" aria-live="polite" hidden></aside>`;
  document.body.appendChild(layer);
  st.layer = layer;

  el.querySelectorAll(".fx-head").forEach(b => b.onclick = () => toggle(b.dataset.r));
  el.querySelectorAll(".fx-box").forEach(b => b.onclick = () => pick(b.dataset.r, +b.dataset.i, true));
  el.querySelectorAll("[data-all]").forEach(b => b.onclick = () => {
    const v = b.dataset.all;
    st.open = new Set(v === "1" ? rows.map(r => r.id) : v === "0" ? [] : DEFAULT_OPEN);
    st.extOpen = v === "1"; close(); paint();
  });
  el.querySelector(".fx-back").onclick = () => { st.open.add("years"); paint(); el.querySelector("#fx-years").scrollIntoView({behavior: "smooth", block: "start"}); };
  el.querySelector(".fx-ext-head").onclick = () => { st.extOpen = !st.extOpen; paint(); };
  layer.querySelector(".fx-scrim").onclick = close;
  keyH = e => {
    if(!st || !st.sel) return;
    if(e.key === "Escape") close();
    else if(e.key === "ArrowRight") step(1);
    else if(e.key === "ArrowLeft") step(-1);
  };
  document.addEventListener("keydown", keyH);

  // deep link: #/septets/trumpets/5
  if(rowId && (byId[rowId] || EXT.includes(rowId))){
    if(EXT.includes(rowId)) st.extOpen = true;
    openTo(rowId);
    paint();
    const i = Math.max(1, Math.min(7, +n || 0));
    const target = el.querySelector("#fx-" + rowId);
    if(target) setTimeout(() => target.scrollIntoView({block: "start"}), 0);
    if(+n) pick(rowId, i, false);
  } else paint();
}

const SMALL = new Set(["of", "the", "and", "from", "to", "in"]);
const cap = s => s.split(" - ").map(part => part.toLowerCase().split(" ").map((w, i) => i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ")).join(": ");

function rowHTML(r, i){
  const prev = st.rows[i-1];
  const opener = prev ? prev.boxes.findIndex(b => b.opens === r.id) : -1;
  const fan = opener >= 0 ? `<svg class="fx-fan" viewBox="0 0 700 34" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="fg-${r.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(${prev.color})" stop-opacity=".55"/><stop offset="1" stop-color="var(${r.color})" stop-opacity=".1"/></linearGradient></defs>
      <polygon points="${opener*100},0 ${opener*100+100},0 700,34 0,34" fill="url(#fg-${r.id})"/></svg>` : "";
  return `<section class="fx-row" id="fx-${r.id}" style="--c:var(${r.color})">${fan}
    <button class="fx-head" data-r="${r.id}" aria-expanded="false" aria-controls="fxb-${r.id}"><span class="tw" aria-hidden="true">▸</span><span class="t">${esc(nice(r.title))}</span></button>
    <div class="fx-body" id="fxb-${r.id}"><div class="fx-boxes">${r.boxes.map((b, j) => boxHTML(r.id, b, j)).join("")}</div></div>
  </section>`;
}

function boxHTML(rid, b, j){
  const to = b.opens ? st.byId[b.opens] : null;
  return `<button class="fx-box${to ? " opener" : ""}" data-r="${rid}" data-i="${j+1}"${to ? ` style="--oc:var(${to.color})"` : ""}>
    <b>${esc(b.label)}</b>${b.text ? `<span>${esc(b.text)}</span>` : ""}${b.ref ? `<i>${esc(b.ref)}</i>` : ""}${to ? `<em aria-hidden="true">▾</em>` : ""}</button>`;
}

function extHTML(x){
  const strip = (id, part, color) => `<section class="fx-row open" id="fx-${id}" style="--c:var(${color})">
    <h3 class="fx-sub">${esc(nice(part.title))}</h3>
    <div class="fx-boxes">${part.boxes.map((b, j) => `<button class="fx-box" data-r="${id}" data-i="${j+1}">
      <b>${esc(b.label)}${b.label2 ? ` · ${esc(b.label2)}` : ""}</b><span>${esc(id === "beatitudes" ? short(b.text) : b.text)}</span>${b.text2 ? `<span class="two">${esc(b.text2)}</span>` : ""}
      <i>${esc(b.ref)}${b.ref2 ? ` · ${esc(b.ref2)}` : ""}</i></button>`).join("")}</div></section>`;
  return `<section class="fx-ext" id="fx-ext">
    <button class="fx-head fx-ext-head" aria-expanded="false"><span class="tw" aria-hidden="true">▸</span><span class="t">${esc(nice(x.title))}</span></button>
    <div class="fx-ext-body">
      <p class="fx-link"><a href="#/${x.seventy.route}">${esc(x.seventy.title)} →</a></p>
      ${strip("beatitudes", x.beatitudes, "--fx-gold")}
      ${strip("chiasm12", x.chiasm12, "--fx-sardius")}
      <h3 class="fx-sub">${esc(nice(x.other.title))}</h3>
      <ul class="fx-other">${x.other.items.map(o => `<li>${esc(o.text)}${o.route ? ` · <a href="#/${o.route}">${esc(o.link)}</a>` : ""}</li>`).join("")}</ul>
    </div></section>`;
}
// beatitude boxes show the "Blessed …" clause; the panel shows the whole verse
function short(t){ const k = t.search(/blessed/i); const s = k > 0 ? t.slice(k) : t; return s.charAt(0).toUpperCase() + s.slice(1); }

function openTo(id){ if(!EXT.includes(id)) st.open.add(id); }

function toggle(id){
  if(st.open.has(id)) st.open.delete(id); else st.open.add(id);
  paint();
}

function paint(){
  st.rows.forEach(r => {
    const s = st.el.querySelector("#fx-" + r.id), on = st.open.has(r.id);
    s.classList.toggle("open", on);
    s.querySelector(".fx-head").setAttribute("aria-expanded", on);
  });
  const ex = st.el.querySelector("#fx-ext");
  ex.classList.toggle("open", st.extOpen);
  ex.querySelector(".fx-ext-head").setAttribute("aria-expanded", st.extOpen);
  st.el.querySelectorAll(".fx-box").forEach(b => b.classList.toggle("sel", !!st.sel && b.dataset.r === st.sel.r && +b.dataset.i === st.sel.i));
}

function boxOf(r, i){
  if(r === "beatitudes" || r === "chiasm12") return st.data.external[r].boxes[i-1];
  return st.byId[r].boxes[i-1];
}
function titleOf(r){ return nice(r === "beatitudes" || r === "chiasm12" ? st.data.external[r].title : st.byId[r].title); }

function pick(r, i, fromClick){
  const b = boxOf(r, i);
  if(fromClick && b.opens && !st.open.has(b.opens)){
    st.open.add(b.opens);
    paint();
    // a septet name opens a row further down: bring it into view
    if(r === "septets") setTimeout(() => st.el.querySelector("#fx-" + b.opens).scrollIntoView({behavior: "smooth", block: "start"}), 0);
  }
  st.sel = {r, i};
  history.replaceState(null, "", `#/septets/${r}/${i}`);
  paint();
  showPanel();
}

function step(d){
  const i = st.sel.i + d;
  if(i < 1 || i > 7) return;
  pick(st.sel.r, i, false);
}

function versesHTML(vs, ref){
  if(!vs || !vs.length) return "";
  return `<div class="fx-scr"><p class="fx-ref">${esc(ref)}</p>
    ${vs.map(v => `<p><sup>${esc(v[0].split(":")[1])}</sup>${esc(v[1])}${v[2] === "JST" ? ` <span class="jst">JST</span>` : ""}</p>`).join("")}</div>`;
}

function showPanel(){
  const {r, i} = st.sel, b = boxOf(r, i), p = st.layer.querySelector(".fx-panel");
  const row = st.byId[r], to = b.opens ? st.byId[b.opens] : null;
  let body = "";
  if(r === "chiasm12"){
    body = `<p class="fx-own">${esc(b.text)}</p>${versesHTML(b.verses, "Revelation " + b.ref)}
      ${b.text2 ? `<h3 class="fx-pair">${esc(b.label2)}</h3><p class="fx-own">${esc(b.text2)}</p>${versesHTML(b.verses2, "Revelation " + b.ref2)}` : `<p class="fx-center">The center of this chiasm.</p>`}`;
  } else if(r === "septets"){
    body = `<p class="fx-own">Its seven:</p><ol class="fx-list">${to.boxes.map((c, j) => `<li><a href="javascript:void 0" data-go="${to.id}" data-gi="${j+1}"><b>${esc(c.label)}</b> ${esc(c.text)} <i>${esc(c.ref || "")}</i></a></li>`).join("")}</ol>`;
  } else {
    const ref = r === "days" || r === "angels" ? b.ref : b.ref ? "Revelation " + b.ref : "";
    body = `${b.text && r !== "beatitudes" ? `<p class="fx-own">${esc(b.text)}</p>` : ""}${versesHTML(b.verses, ref)}`;
    if(row && row.source) body += `<h3 class="fx-pair">The whole row</h3>${versesHTML(row.source.verses, row.source.ref)}`;
  }
  if(to && r !== "septets") body += `<p class="fx-next"><button data-go="${to.id}">${st.open.has(to.id) ? "Go to" : "Open"} the next seven: ${esc(nice(to.title).split(" · ")[0])} ▾</button></p>`;
  if(r === "septets") body += `<p class="fx-next"><button data-go="${to.id}">Go to the row ▾</button></p>`;

  p.style.setProperty("--c", `var(${row ? row.color : r === "chiasm12" ? "--fx-sardius" : "--fx-gold"})`);
  p.innerHTML = `<div class="fx-ph"><p class="eyebrow">${esc(titleOf(r))}</p><button class="fx-x" aria-label="Close">×</button></div>
    <h2>${esc(b.label)}${b.label2 ? ` · ${esc(b.label2)}` : ""}</h2>${body}
    <div class="fx-nav"><button data-d="-1"${i < 2 ? " disabled" : ""}>‹ Back</button><span>${i} of 7</span><button data-d="1"${i > 6 ? " disabled" : ""}>Next ›</button></div>`;
  p.hidden = false; st.layer.querySelector(".fx-scrim").hidden = false;
  document.body.classList.add("fx-locked");
  p.scrollTop = 0;
  p.querySelector(".fx-x").onclick = close;
  p.querySelectorAll("[data-d]").forEach(x => x.onclick = () => step(+x.dataset.d));
  p.querySelectorAll("[data-go]").forEach(x => x.onclick = () => {
    const id = x.dataset.go, gi = +x.dataset.gi;
    st.open.add(id); paint();
    if(gi) pick(id, gi, false);
    else { close(); st.el.querySelector("#fx-" + id).scrollIntoView({behavior: "smooth", block: "start"}); }
  });
  p.querySelector(".fx-x").focus({preventScroll: true});
}

function close(){
  if(!st) return;
  st.sel = null;
  const p = st.layer.querySelector(".fx-panel");
  p.hidden = true; st.layer.querySelector(".fx-scrim").hidden = true;
  document.body.classList.remove("fx-locked");
  if(location.hash.split("/").length > 2) history.replaceState(null, "", "#/septets");
  paint();
}

function teardown(){ if(st && st.layer) st.layer.remove(); if(keyH) document.removeEventListener("keydown", keyH); keyH = null; st = null; document.body.classList.remove("fx-locked"); }

return {mount, teardown};
})();
