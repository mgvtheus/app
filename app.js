"use strict";
/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const tela = $("#tela"), DIA = FSRS.DIA;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sorteia = a => a[Math.floor(Math.random() * a.length)];
const embaralha = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const P = DADOS.palavras, MAPA = new Map(P.map((p, i) => [p.h, Object.assign(p, { i })]));
const MARCA = { "\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4 };
const tom = s => { for (const c of s.normalize("NFD")) if (MARCA[c]) return MARCA[c]; return 5; };
const semTom = s => s.normalize("NFD").replace(/[\u0304\u0301\u030c\u0300]/g, "").normalize("NFC").toLowerCase().replace(/ü|v/g, "u").replace(/[^a-z]/g, "");
const pinyin = p => p.split(" ").map(s => `<span class="t${tom(s)}">${esc(s)}</span>`).join("");
// Põe o sinal na vogal certa: a ou e; o "o" de ou; senão, a última vogal.
const poeTom = (s, t) => { const m = s.match(/[ae]/) || s.match(/o(?=u)/) || s.match(/[iou](?=[^iou]*$)/); return (s.slice(0, m.index + 1) + " \u0304\u0301\u030c\u0300"[t] + s.slice(m.index + 1)).normalize("NFC"); };
const hoje = (t = Date.now()) => { const d = new Date(t - 4 * 3600e3); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const fimDoDia = () => { const d = new Date(Date.now() - 4 * 3600e3); d.setHours(28, 0, 0, 0); return d.getTime(); };
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/* ---------- ícones ---------- */
const svg = (d, extra = "") => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  som: svg(`<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" stroke-linejoin="round"/><path class="onda o1" d="M15.2 9a4.2 4.2 0 0 1 0 6"/><path class="onda o2" d="M17.8 6.4a8 8 0 0 1 0 11.2"/>`),
  lento: svg(`<path d="M5 15.5a6.2 6.2 0 0 1 12.4 0z" fill="currentColor" stroke-linejoin="round"/><path d="M17.4 14.2c.4-2.4 3.8-2.6 3.8-.4 0 1.500-1.700 1.900-3.600 1.700M7 16v2.300M15 16v2.300M5 15.500 3 16.600"/>`),
  mic: svg(`<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>`),
  play: svg(`<path d="M8 5.500v13l10.500-6.500z" fill="currentColor" stroke-linejoin="round"/>`),
  para: svg(`<rect x="6.500" y="6.500" width="11" height="11" rx="2.500" fill="currentColor"/>`),
  ajuste: svg(`<path d="M4 7h9M18.500 7H20M4 17h2M11.500 17H20"/><circle cx="15.700" cy="7" r="2.600"/><circle cx="8.700" cy="17" r="2.600"/>`),
};
// O desenho de cada tom, traçado na cor dele.
const CURVA = ["", "M4 7H32", "M4 25C14 23 24 15 32 6", "M4 13C8 24 14 29 19 28S28 21 32 14", "M4 6C13 9 24 18 32 28"];
const curvasTom = p => `<div class="tracos" aria-hidden="true">${p.split(" ").map((s, i) => { const t = tom(s); return `<svg viewBox="0 0 36 34" style="--i:${i}" class="t${t}">${t < 5 ? `<path pathLength="1" d="${CURVA[t]}"/>` : `<circle cx="18" cy="18" r="3"/>`}</svg>`; }).join("")}</div>`;

/* ---------- paisagem: o barco avança no rio conforme o vocabulário cresce ---------- */
const periodo = (h = new Date().getHours()) => h < 5 || h >= 19 ? "noite" : h < 8 ? "manha" : h < 17 ? "dia" : "tarde";
const SAUDA = { manha: ["早上好", "zǎo shang hǎo", "bom dia"], dia: ["你好", "nǐ hǎo", "olá"], tarde: ["下午好", "xià wǔ hǎo", "boa tarde"], noite: ["晚上好", "wǎn shang hǎo", "boa noite"] };
function morros(base, l, cor) {
  // Morros de calcário: lados íngremes, topo redondo e um lado na sombra.
  const p = l.map(([x, h, w]) => `M${x - w / 2} ${base}C${x - w * .3} ${base - h * .15} ${x - w * .34} ${base - h} ${x} ${base - h}C${x + w * .34} ${base - h} ${x + w * .3} ${base - h * .15} ${x + w / 2} ${base}z`).join("");
  const s = l.map(([x, h, w]) => `M${x} ${base - h}C${x + w * .34} ${base - h} ${x + w * .3} ${base - h * .15} ${x + w / 2} ${base}H${x + w * .12}C${x + w * .2} ${base - h * .4} ${x + w * .1} ${base - h * .75} ${x} ${base - h}z`).join("");
  return `<path d="${p}" fill="${cor}"/><path d="${s}" fill="#000" opacity=".09"/>`;
}
function cena(frac = 0, lanternas = 0, hora = periodo()) {
  const x = 94 + Math.min(1, frac) * 216, noite = hora === "noite";
  const m2 = morros(196, [[18, 78, 84], [92, 84, 78], [150, 60, 66], [262, 92, 82], [322, 128, 88], [392, 84, 80]], "var(--m2)");
  const flor = (fx, fy, s) => `<g transform="translate(${fx} ${fy}) scale(${s})"><path d="M0 0C-16-3-21-13-19-19-10-18-3-10 0 0 3-10 10-18 19-19 21-13 16-3 0 0z" fill="#f2a1b3"/><path d="M0 0C-9-6-11-18-6-25-1-20 0-10 0 0 0-10 1-20 6-25 11-18 9-6 0 0z" fill="#f9c6d0"/><path d="M0 0C-5-8-5-20 0-28 5-20 5-8 0 0z" fill="#fde3e6"/></g>`;
  return `<svg class="cena ${hora}" viewBox="0 0 400 290" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Rio entre montanhas com um barco. Ele avança conforme você aprende.">
    <defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--c1)"/><stop offset="1" stop-color="var(--c2)"/></linearGradient>
    <linearGradient id="rio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--r1)"/><stop offset="1" stop-color="var(--r2)"/></linearGradient>
    <linearGradient id="nev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--c2)" stop-opacity="0"/><stop offset="1" stop-color="var(--c2)" stop-opacity=".85"/></linearGradient></defs>
    <rect y="-200" width="400" height="202" fill="var(--c1)"/><rect width="400" height="200" fill="url(#ceu)"/>
    ${noite ? [[40, 30], [96, 62], [150, 24], [206, 78], [236, 34], [330, 26], [372, 70], [300, 92], [20, 88]].map(([a, b], i) => `<circle class="estrela" style="--i:${i}" cx="${a}" cy="${b}" r="${i % 3 ? 1 : 1.6}" fill="#fff"/>`).join("") : ""}
    <g class="astro"><circle cx="292" cy="112" r="42" fill="var(--sol)" opacity=".22"/><circle cx="292" cy="112" r="27" fill="var(--sol)"/>${noite ? `<circle cx="302" cy="106" r="23" fill="var(--c1)" opacity=".28"/>` : ""}</g>
    <g class="nuvem n1" fill="#fff" opacity="${noite ? .1 : .6}"><path d="M20 70c0-8 10-10 15-6 3-10 20-10 22 0 8-3 15 1 15 6z"/></g>
    <g class="nuvem n2" fill="#fff" opacity="${noite ? .08 : .5}"><path d="M290 54c0-7 9-9 13-5 3-9 18-9 20 0 7-3 14 1 14 5z"/></g>
    ${noite ? "" : `<g class="aves" fill="none" stroke="var(--m3)" stroke-width="1.600" stroke-linecap="round"><path d="M0 0q5-5 8 0 3-5 8 0M22 9q4-4 6.500 0 2.500-4 6.500 0"/></g>`}
    ${morros(196, [[50, 66, 92], [128, 88, 84], [204, 52, 90], [236, 74, 70], [300, 82, 92], [366, 100, 90]], "var(--m1)")}
    <rect y="140" width="400" height="56" fill="url(#nev)"/>
    ${m2}<rect y="168" width="400" height="28" fill="url(#nev)" opacity=".7"/>
    <rect y="195" width="400" height="140" fill="url(#rio)"/>
    <g transform="matrix(1 0 0 -.5 0 293)" opacity=".28">${m2}</g>
    <g class="brilho" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity=".55">${[[186, 206, 50], [200, 215, 26], [60, 226, 34], [300, 222, 40], [130, 246, 30], [250, 250, 46]].map(([a, b, w], i) => `<path style="--i:${i}" d="M${a} ${b}h${w}"/>`).join("")}</g>
    ${Array.from({ length: lanternas }, (_, i) => `<g class="lanterna" style="--i:${i};--x:${(i * 37) % 23 - 11}px"><g transform="translate(${62 + (i * .618 % 1) * 276} ${222 - (i * 31) % 84}) scale(${.75 + (i % 3) * .2})"><path d="M-9-12h18l3 17c-5 5-19 5-24 0z" fill="#f08a3c"/><path d="M-4-12h8l1 19h-10z" fill="#ffd27a"/><ellipse cy="8" rx="8" ry="2.200" fill="#fff0b8"/></g></g>`).join("")}
    <g transform="translate(${x} 222)"><g class="barco"><ellipse cx="2" cy="9" rx="34" ry="3.500" fill="#000" opacity=".16"/>
      <path d="M20-34 36 6" stroke="#8a5a34" stroke-width="1.800" stroke-linecap="round"/>
      <path d="M-34-3C-20 1 20 1 36-5 31 8 22 10 0 10S-28 8-34-3z" fill="#7a3f24"/><path d="M-34-3C-20 1 20 1 36-5L35-2C20 4-20 4-33 0z" fill="#b0683d"/>
      <path d="M-17 0c0-15 20-15 20 0z" fill="#d9a35a"/><path d="M-7-11c7 1 10 5 10 11h-6c0-5-1-9-4-11z" fill="#b57f3c"/>
      <path d="M12-18c5 0 8 5 8 18h-13c0-12 1-18 5-18z" fill="#e2552d"/><path d="M15-16 23-13" stroke="#f0c9a0" stroke-width="3" stroke-linecap="round"/><circle cx="12.500" cy="-21" r="4.200" fill="#f0c9a0"/><path d="M3-21C8-25 11-29 12.500-31 14-29 17-25 22-21 16-19 9-19 3-21z" fill="#e8c57a"/>
      <circle cx="-28" cy="-11" r="${noite ? 9 : 0}" fill="#ffd27a" opacity=".3"/><path d="M-30-3v-12" stroke="#8a5a34" stroke-width="1.400"/><ellipse cx="-28" cy="-11" rx="3.400" ry="4" fill="${noite ? "#ffcf6b" : "#e2552d"}"/></g></g>
    <g class="lotus"><ellipse cx="352" cy="280" rx="52" ry="12" fill="var(--m3)"/><ellipse cx="300" cy="290" rx="44" ry="10" fill="var(--m3)" opacity=".85"/><ellipse cx="18" cy="286" rx="46" ry="11" fill="var(--m3)" opacity=".9"/>${flor(344, 276, 1)}${flor(30, 284, .75)}</g>
  </svg>`;
}
// Pétalas que saem da resposta certa.
function festa(el) {
  if (!el || calmo() || !el.animate) return;
  const c = el.getBoundingClientRect(), g = document.createElement("div");
  g.className = "petalas"; g.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 9; i++) {
    const p = document.createElement("i"), an = Math.PI * (1.12 + .76 * i / 8), d = 46 + Math.random() * 44;
    p.style.cssText = `left:${c.left + c.width * (.2 + .6 * i / 8)}px;top:${c.top + c.height / 2}px;background:${["#f2a1b3", "#f9c6d0", "#f0a24a"][i % 3]}`;
    const x = Math.cos(an) * d, y = Math.sin(an) * d, gr = 200 * Math.random() - 100;
    p.animate([{ transform: "scale(.2)", opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${gr}deg)`, opacity: 1, offset: .45, easing: "ease-in" }, { transform: `translate(${x * 1.3}px,${y + 70}px) rotate(${gr * 2}deg)`, opacity: 0 }], { duration: 950 + Math.random() * 350, easing: "cubic-bezier(.15,.8,.4,1)", fill: "forwards" });
    g.append(p);
  }
  document.body.append(g);
  setTimeout(() => g.remove(), 1400);
}
let tAviso;
function avisa(t) { const a = $("#aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove("ver"), 3200); }

/* ---------- progresso guardado no aparelho ---------- */
const CHAVE = "mandarimja1";
const diaNovo = () => ({ data: hoje(), novas: 0, revs: 0, gram: 0, tons: 0, fala: 0, comp: 0, sit: 0, escn: 0 });
const vazio = () => ({ v: 1, cartas: {}, cfg: { novas: 0, pin: "auto", auto: true, min: 20, esc: true }, dia: diaNovo(), gram: {}, comp: {}, fala: {}, esc: {}, sit: {}, ult: {}, lidos: {}, hist: {}, tons: {}, inicio: false });
// Progresso de versões antigas ganha os campos novos sem perder nada.
const completa = x => { const v = vazio(); if (x.cfg && typeof x.cfg.pin === "boolean") x.cfg.pin = x.cfg.pin ? "auto" : "nao"; return { ...v, ...x, cfg: { ...v.cfg, ...x.cfg, ...(x.cfg && !x.cfg.min && x.cfg.novas === 10 ? { novas: 0 } : {}) }, dia: { ...v.dia, ...x.dia } }; };
let S = vazio();
try { const t = localStorage.getItem(CHAVE); if (t) S = completa(JSON.parse(t)); } catch (e) { console.error(e); }
function salva() {
  try { localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { avisa("Não consegui guardar o progresso. Faça um backup em Ajustes."); }
}
function viraDia() { if (S.dia.data !== hoje()) S.dia = diaNovo(); }
const carta = h => S.cartas[h];
const estado = h => { const c = carta(h); return !c ? "nova" : c.s >= 14 ? "sei" : "apr"; };
const NOME = { nova: "Ainda não vi", apr: "Aprendendo", sei: "Já sei" };
const vistas = h => !!carta(h);
// Palavra de apoio (nome próprio) conta como conhecida.
const pctConhecido = tks => { const v = tks.map(t => !MAPA.has(t[0]) || vistas(t[0])); return v.filter(Boolean).length / v.length; };

function nota(h, n, repete) {
  viraDia();
  const c = carta(h);
  if (!c) S.dia.novas++;
  S.cartas[h] = FSRS.revisar(c || null, n, Date.now());
  registra(n, repete);
}
// Repetições da mesma palavra na sessão não entram na taxa de acerto.
function registra(n, repete) {
  S.dia.revs++;
  if (repete) return salva();
  const x = S.hist[hoje()] || (S.hist[hoje()] = [0, 0]);
  x[0]++; if (n > 1) x[1]++;
  salva();
}
// Marca como conhecida sem exercício. A revisão futura confirma se é verdade.
function marcaConhecida(h, s, emDias) {
  const agora = Date.now();
  S.cartas[h] = { ...(carta(h) || { n: 3 }), s, d: 5, ult: agora, vence: agora + emDias * DIA, est: 1 };
}
function sequencia() {
  let n = 0, t = Date.now();
  if (!S.hist[hoje(t)]) t -= DIA;
  while (S.hist[hoje(t)]) { n++; t -= DIA; }
  return n;
}

/* ---------- áudio ---------- */
const pacotes = new Map(), tocador = new Audio();
tocador.preload = "auto";
let urlAtual, pedido = 0;
async function pacote(i) {
  if (!pacotes.has(i)) {
    const nome = "audio/" + AUDIO.p[i];
    const p = fetch(nome).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); });
    pacotes.set(i, p);
    p.catch(() => pacotes.delete(i));
  }
  return pacotes.get(i);
}
async function bytes(chave) {
  const [i, ini, n] = AUDIO.i[chave];
  return (await pacote(i)).slice(ini, ini + n);
}
// Toca e só termina quando o som acaba. Um som novo interrompe o anterior.
const marcaSom = chave => document.querySelectorAll("[data-som]").forEach(b => b.classList.toggle("tocando", b.dataset.som === chave));
async function toca(chave, vel = 1) {
  if (!AUDIO.i[chave]) return;
  const meu = ++pedido;
  try {
    const b = await bytes(chave);
    if (meu !== pedido) return;
    tocador.pause();
    if (urlAtual) URL.revokeObjectURL(urlAtual);
    tocador.src = urlAtual = URL.createObjectURL(new Blob([b], { type: "audio/mpeg" }));
    tocador.preservesPitch = true;
    tocador.playbackRate = vel;
    const fim = new Promise(r => { tocador.onended = tocador.onerror = tocador.onpause = r; });
    await tocador.play();
    marcaSom(chave);
    await fim;
    if (meu === pedido) marcaSom(null);
  } catch (e) {
    if (e.name !== "NotAllowedError" && e.name !== "AbortError") avisa("Este áudio ainda não foi baixado. Conecte-se à internet uma vez.");
  }
}
function paraSom() { pedido++; tocador.pause(); marcaSom(null); }
const audioPalavra = (h, v) => AUDIO.i[`p:${h}:${v || "x"}`] ? `p:${h}:${v || sorteia("xy")}` : `f:${h}`;
const botaoSom = (chave, cls = "", rot = "Ouvir") => `<button class="som ${cls}" data-som="${esc(chave)}" aria-label="${rot}">${I.som}</button>`;
const botaoLento = chave => `<button class="som" data-som="${esc(chave)}" data-vel="0.7" aria-label="Ouvir devagar">${I.lento}</button>`;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-som]");
  if (b) { e.stopPropagation(); toca(b.dataset.som, +b.dataset.vel || 1); return; }
  const w = e.target.closest("[data-pal]");
  if (w) detalhe(w.dataset.pal);
  const q = e.target.closest("[data-apo]");
  if (q) { const [py, pt] = DADOS.apoio[q.dataset.apo]; avisa(`${q.dataset.apo} ${py}: ${pt}`); }
}, true);

/* ---------- baixar tudo para uso sem internet ---------- */
let baixados = 0, baixando = false;
const temCache = () => "caches" in window && window.isSecureContext;
async function baixaAudio() {
  if (!temCache() || baixando) return;
  baixando = true;
  try {
    const c = await caches.open("audio");
    for (const r of await c.keys()) if (!AUDIO.p.some(n => r.url.endsWith(n))) await c.delete(r);
    baixados = 0;
    for (const n of AUDIO.p) {
      if (!await c.match("audio/" + n)) {
        let ok = false;
        for (let t = 0; t < 4 && !ok; t++) {
          try { await c.add("audio/" + n); ok = true; } catch (e) { await new Promise(r => setTimeout(r, 1500 * (t + 1))); }
        }
        if (!ok) break;
      }
      baixados++;
      mostraDownload();
    }
  } catch (e) { console.warn(e); }
  baixando = false;
  mostraDownload();
  if (baixados < AUDIO.p.length) setTimeout(baixaAudio, 30000);
}
function textoDownload() {
  if (!temCache()) return "Neste endereço o app precisa de conexão. Publicado em um site https, funciona sem internet.";
  if (baixados >= AUDIO.p.length) return "✓ Tudo baixado. O app funciona sem internet.";
  return baixando ? `Baixando os áudios para uso sem internet: ${baixados} de ${AUDIO.p.length}` : `Faltam áudios (${baixados} de ${AUDIO.p.length}). Abra o app com internet para terminar.`;
}
function mostraDownload() { const e = $("#baixa"); if (e) e.textContent = textoDownload(); }
addEventListener("online", baixaAudio);

/* ---------- navegação ---------- */
const ABAS = [["inicio", "学", "Estudar"], ["gramatica", "法", "Gramática"], ["dialogos", "话", "Textos"], ["frases", "帮", "Frases"], ["palavras", "词", "Palavras"]];
const TELAS = { inicio: telaInicio, tons: telaTons, gramatica: telaGramatica, dialogos: telaDialogos, frases: telaFrases, palavras: telaPalavras, ajustes: telaAjustes, ciencia: telaCiencia, fala: telaFala, comp: telaComp, escrita: telaEscrita };
let abaAtual = "inicio", tecla = null;
let barraAntes = 0;
// quieta: redesenha a mesma tela sem animar a entrada.
function desenha(html, cheia = false, quieta = false) {
  tecla = tela.onclick = null;
  const antes = tela.classList.contains("cheia"), mexe = !calmo();
  // De um exercício para o outro, o anterior sai deslizando enquanto o novo entra.
  if (mexe && cheia && antes && tela.animate) {
    const c = tela.getBoundingClientRect(), s = tela.cloneNode(true);
    for (const e of [s, ...s.querySelectorAll("*")]) { e.removeAttribute("id"); for (const k of Object.keys(e.dataset)) delete e.dataset[k]; }
    s.querySelectorAll(".mov").forEach(x => x.remove()); s.className = "cheia sombra"; s.inert = true; s.setAttribute("aria-hidden", "true");
    s.style.cssText = `top:${c.top}px;left:${c.left}px;width:${c.width}px;height:${c.height}px`;
    document.querySelectorAll(".sombra").forEach(x => x.remove());
    document.body.append(s);
    setTimeout(() => s.remove(), 240);
  }
  tela.className = (cheia ? "cheia" : "") + (quieta ? " quieta" : "");
  tela.innerHTML = html;
  $("#abas").classList.toggle("fora", cheia);
  if (!quieta) scrollTo(0, 0);
  const b = $(".topo .barra i");
  if (b) {
    const w = parseFloat(b.style.width) || 0;
    if (mexe && antes && b.animate && w > barraAntes) b.animate([{ width: barraAntes + "%" }, { width: w + "%" }], { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)" });
    barraAntes = w;
  }
  document.querySelector("meta[name=theme-color]").content = getComputedStyle($(".cena") || document.body).getPropertyValue($(".cena") ? "--c1" : "--fundo").trim();
  if (mexe && !quieta) tela.querySelectorAll("[data-conta]").forEach(conta);
}
// Número que sobe até o valor final.
function conta(e) {
  const fim = +e.dataset.conta, t0 = performance.now();
  if (!fim) return;
  (function q(t) { const k = Math.min(1, Math.max(0, (t - t0) / 900)); if (!e.isConnected) return; e.textContent = Math.round(fim * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(q); })(t0);
}
function vai(aba) {
  paraSom();
  abaAtual = aba;
  const nav = $("#abas"), k = ABAS.findIndex(x => x[0] === aba);
  if (!nav.children.length) nav.innerHTML = `<div><i class="pilula"></i>${ABAS.map(([id, h, n]) => `<button data-aba="${id}"><span aria-hidden="true">${h}</span>${n}</button>`).join("")}</div>`;
  nav.querySelectorAll("button").forEach((b, i) => i === k ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  nav.style.setProperty("--k", Math.max(0, k)); nav.classList.toggle("sem", k < 0);
  TELAS[aba]();
}
$("#abas").onclick = e => { const b = e.target.closest("[data-aba]"); if (b) vai(b.dataset.aba); };
document.addEventListener("keydown", e => { if (tecla && !$("#detalhe").open) tecla(e); });

/* ---------- início ---------- */
function pendentes() { const f = fimDoDia(); return P.filter(p => carta(p.h) && carta(p.h).vence < f); }
// Novas por dia: 0 nos ajustes significa automático, conforme o tempo escolhido.
const limiteNovas = min => S.cfg.novas || { 5: 4, 10: 8, 20: 15, 30: 22 }[min] || 10;
function cotaNovas(min = S.cfg.min) {
  viraDia();
  // Com muita revisão acumulada, não entram palavras novas.
  if (pendentes().length > 80) return 0;
  return Math.min(Math.max(0, limiteNovas(min) - S.dia.novas), P.filter(p => !carta(p.h)).length);
}
// Um terço das novas prepara o próximo capítulo da história, para a pessoa reencontrá-las em contexto logo depois.
function escolheNovas(n) {
  const livres = P.filter(p => !carta(p.h)), cap = DADOS.dialogos.filter(d => d.cap && !S.lidos[d.t]).sort((a, b) => a.cap - b.cap)[0];
  const usa = new Set(cap ? cap.l.flatMap(l => l.f.map(t => t[0])) : []);
  const dele = livres.filter(p => usa.has(p.h)).slice(0, Math.ceil(n / 3));
  return [...dele, ...livres.filter(p => !dele.includes(p))].slice(0, n).sort((a, b) => a.i - b.i);
}
/* ---------- estudo recomendado ---------- */
// Acerto nas revisões dos últimos 4 dias de estudo. Sem dados suficientes, devolve null.
function acertoRecente() {
  const d = Object.keys(S.hist).sort().slice(-4).map(k => S.hist[k]), n = d.reduce((s, x) => s + x[0], 0);
  return n < 30 ? null : d.reduce((s, x) => s + x[1], 0) / n;
}
function tomFraco() {
  const t = [1, 2, 3, 4].map(k => { const [ok, n] = S.tons[k] || [0, 0]; return { k, n, taxa: (ok + 1) / (n + 2) }; }).sort((x, y) => x.taxa - y.taxa)[0];
  return t.n < 8 || t.taxa < .85 ? t : null;
}
// Monta a sessão do dia. Ordem de prioridade: o que está para ser esquecido, gramática,
// palavras novas, tons e um texto no nível da pessoa. O tempo escolhido limita tudo.
function plano(min = S.cfg.min) {
  viraDia();
  let t = min * 60;
  const pl = { rev: [], novas: 0, gnova: null, grev: [], tons: 0, duplo: false, texto: null, cnova: null, crev: [], fala: [], sit: null, erev: [], enova: [], linhas: [] };
  const diz = (o, p, selo) => pl.linhas.push([o, p, selo]);
  const taxa = acertoRecente(), agora = Date.now(), cansado = taxa !== null && taxa < .78;
  const devidas = pendentes().sort((x, y) => FSRS.lembranca(carta(x.h), agora) - FSRS.lembranca(carta(y.h), agora));

  const fraco = tomFraco();
  if (S.dia.tons < (fraco ? 8 : 4) && (fraco || S.dia.tons === 0 && min >= 20)) {
    pl.tons = min < 10 || !fraco ? 4 : 8; pl.duplo = !fraco; t -= pl.tons * 7;
  }
  // Com muita coisa atrasada e pouco tempo, as revisões vêm primeiro.
  const atrasado = devidas.length * 9 > t * .8;
  pl.grev = gramPendentes().slice(0, min < 10 ? 1 : 3); t -= pl.grev.length * 25;
  pl.crev = compPendentes().slice(0, min < 10 ? 1 : 2); t -= pl.crev.length * 20;

  // Conteúdo novo e longo entra em rodízio: um a três blocos por sessão, os que estão parados há mais dias.
  const dias = k => Math.min(10, S.ult[k] ? (agora - S.ult[k]) / DIA : 3);
  const txt = proximoTexto(), gn = pl.grev.length < 3 && gramNova(), cn = compNova(), sn = sitNova();
  const blocos = [gn && ["gnova", gn, 150, 1.5 * dias("gram")], sn && ["sit", sn, 170, 1.2 * dias("sit")], txt && ["texto", txt, 130, 1.3 * dias("texto")], cn && ["cnova", cn, 80, .8 * dias("comp")]].filter(Boolean).sort((x, y) => y[3] - x[3]);
  const cabem = Math.max(0, ({ 5: 0, 10: 1, 20: 2, 30: 3 }[min] ?? 1) - (atrasado ? 1 : 0));
  for (const [k, x, seg] of blocos.slice(0, cabem)) { pl[k] = x; t -= seg; }

  if (S.cfg.esc && !S.dia.semesc) {
    pl.erev = escPendentes().slice(0, { 5: 1, 10: 2, 20: 4, 30: 6 }[min] || 2);
    if (!atrasado) pl.enova = escNovas(Math.max(0, ({ 5: 0, 10: 1, 20: 2, 30: 3 }[min] ?? 1) - (S.dia.escn || 0)));
    t -= pl.erev.length * 20 + pl.enova.length * 50;
  }
  if (!atrasado) pl.fala = escolheFala({ 5: 1, 10: 2, 20: 3, 30: 5 }[min] || 2);
  t -= pl.fala.length * 35;

  // As revisões ficam com a maior parte do tempo, mas deixam espaço para algo novo.
  const cota = cansado ? Math.ceil(cotaNovas(min) / 2) : cotaNovas(min);
  pl.rev = devidas.slice(0, Math.max(5, Math.floor(t * (cota ? .7 : 1) / 9))); t -= pl.rev.length * 9;
  pl.novas = Math.min(cota, Math.max(0, Math.floor(t / 50))); t -= pl.novas * 50;
  if (!pl.novas && cota && !devidas.length) pl.novas = Math.min(cota, 3);
  const mais = devidas.slice(pl.rev.length, pl.rev.length + Math.max(0, Math.floor(t / 9)));
  pl.rev.push(...mais); t -= mais.length * 9;

  // Sobrou tempo e nada venceu: reforça as palavras que mais deram trabalho.
  let reforco = 0;
  if (!devidas.length && !pl.novas) {
    const dif = P.filter(p => carta(p.h) && (carta(p.h).erros || 0) > 0 && carta(p.h).s < 30).sort((x, y) => carta(y.h).erros / carta(y.h).n - carta(x.h).erros / carta(x.h).n);
    pl.rev = dif.slice(0, Math.min(12, Math.floor(t / 9))); reforco = pl.rev.length;
  }

  if (reforco) diz(`${reforco} ${reforco > 1 ? "palavras difíceis" : "palavra difícil"}`, "as que você mais errou", "复");
  else if (pl.rev.length) diz(`${pl.rev.length} ${pl.rev.length > 1 ? "revisões" : "revisão"}`, devidas.length > pl.rev.length ? `as mais perto de serem esquecidas, de ${devidas.length}` : "estão perto de ser esquecidas", "复");
  if (pl.novas) diz(`${pl.novas} ${pl.novas > 1 ? "palavras novas" : "palavra nova"}`, cansado ? "menos que o normal, para firmar as anteriores" : "as mais úteis do curso e as do próximo capítulo da história", "新");
  if (pl.sit) diz(`Situação: ${pl.sit.t}`, "frases prontas para usar, com o costume local", "景");
  if (pl.gnova) diz(`Gramática: ${pl.gnova.t}`, "lição nova, com prática em seguida", "法");
  if (pl.grev.length) diz("Revisão de gramática", pl.grev.map(g => g.t).slice(0, 2).join("; "), "法");
  if (pl.tons) diz("Treino de tons", fraco && fraco.n >= 8 ? `mais do tom ${fraco.k}, o seu mais difícil` : pl.duplo ? "duas sílabas, para manter o ouvido afiado" : "base para ouvir e ser entendido", "调");
  if (pl.cnova) diz(`Caracteres: ${pl.cnova.c}`, pl.cnova.k === "s" ? `a parte que indica ${pl.cnova.s}` : `a parte que indica o som ${pl.cnova.s}`, "字");
  if (pl.crev.length) diz("Revisão de caracteres", pl.crev.map(x => x.c).join(", "), "字");
  if (pl.enova.length || pl.erev.length) diz(`Escrita: ${[...pl.enova, ...pl.erev].join(" ")}`, pl.enova.length ? "ordem dos traços e depois de memória" : "de memória, para não esquecer", "写");
  if (pl.fala.length) diz(`Fala: ${pl.fala.length} ${pl.fala.length > 1 ? "frases" : "frase"}`, "dizer de memória ou junto com o áudio", "说");
  if (pl.texto) diz(pl.texto.d.cap ? `História, capítulo ${pl.texto.d.cap}: ${pl.texto.d.t.split(": ")[1]}` : `Texto: ${pl.texto.d.t}`, `você já viu ${Math.round(pl.texto.pc * 100)}% das palavras`, "读");
  pl.min = Math.max(1, Math.round((pl.rev.length * 9 + pl.novas * 50 + (pl.gnova ? 150 : 0) + pl.grev.length * 25 + pl.tons * 7 + (pl.cnova ? 80 : 0) + pl.crev.length * 20 + pl.fala.length * 35 + pl.enova.length * 50 + pl.erev.length * 20 + (pl.sit ? 170 : 0) + (pl.texto ? 130 : 0)) / 60));
  pl.vazio = !pl.linhas.length;
  return pl;
}
let tempoAntes = null;
function telaInicio(quieta = false) {
  if (!S.inicio) return telaBoasVindas();
  const pl = plano();
  const sei = P.filter(p => estado(p.h) === "sei").length, apr = P.filter(p => estado(p.h) === "apr").length;
  const seq = sequencia(), feito = S.dia.revs > 0 && !pendentes().length && !cotaNovas();
  desenha(`
    <header class="heroi">${cena((sei + apr) / P.length)}
      <div class="linha entre ${"c-" + periodo()}"><div><h1>Mandarim Já</h1><p><span class="han">${SAUDA[periodo()][0]}</span> ${SAUDA[periodo()][1]}, ${SAUDA[periodo()][2]}</p></div><button id="aj" aria-label="Ajustes">${I.ajuste}</button></div></header>
    ${avisoIphone()}
    <section class="cartao principal">
      <h2>${feito ? "Meta de hoje cumprida!" : "Estudo recomendado"}</h2>
      ${pl.vazio ? `<p class="suave">Descansar entre as sessões ajuda a fixar. Volte amanhã ou aprenda algumas palavras a mais.</p>`
      : `${feito ? `<p class="suave">Se quiser continuar, isto é o que mais ajuda agora:</p>` : ""}
      <p class="peq suave" id="lt" style="margin-bottom:4px">Quanto tempo você tem?</p>
      <div id="tempo" role="group" aria-labelledby="lt" style="--k:${[5, 10, 20, 30].indexOf(S.cfg.min)}"><i></i>${[5, 10, 20, 30].map(m => `<button data-m="${m}" aria-pressed="${m === S.cfg.min}">${m} min</button>`).join("")}</div>
      <button class="prim" id="ir">${S.dia.revs ? "Continuar" : "Começar"} · cerca de ${pl.min} min</button>
      <ul class="plano">${pl.linhas.map(([o, p, s]) => `<li><span class="selo han" aria-hidden="true">${s}</span><span><b>${esc(o)}</b><br><span class="peq suave">${esc(p)}</span></span></li>`).join("")}</ul>`}
      ${feito && P.some(p => !carta(p.h)) ? `<button class="largo" id="mais">Aprender mais 5 palavras</button>` : ""}
    </section>
    <section class="cartao">
      <div class="numeros"><div><b data-conta="${sei}">${sei}</b><span class="peq suave">já sei</span></div><div><b data-conta="${apr}">${apr}</b><span class="peq suave">aprendendo</span></div><div><b>${seq}</b><span class="peq suave">${seq === 1 ? "dia seguido" : "dias seguidos"}</span></div></div>
      <div class="barra" style="margin-top:14px"><i style="width:${sei / P.length * 100}%"></i><i class="claro" style="width:${apr / P.length * 100}%"></i></div>
      <p class="peq suave">${sei + apr} de ${P.length} palavras (HSK 1, 2 e 3, mais o essencial da vida na China) · ${Object.keys(S.gram).length} de ${G.length} lições de gramática · ${Object.keys(S.comp).length} de ${C.length} famílias de caracteres · ${Object.keys(S.sit).length} de ${SIT.length} situações · ${Object.keys(S.esc).length} caracteres escritos à mão</p>
    </section>
    <p class="peq suave" style="margin-bottom:4px">Ou treine só uma parte:</p><div class="partes"><button id="iresc">Escrita</button><button class="cresce" id="irfala">Fala</button><button class="cresce" id="irtons">Tons</button><button class="cresce" id="ircomp">Caracteres</button></div>
    <p class="peq suave centro" id="baixa">${textoDownload()}</p>`, false, quieta);
  const k = [5, 10, 20, 30].indexOf(S.cfg.min), polegar = $("#tempo i");
  if (polegar && tempoAntes !== null && tempoAntes !== k && quieta && !calmo()) polegar.animate([{ transform: `translateX(${tempoAntes * 100}%)` }, { transform: `translateX(${k * 100}%)` }], { duration: 320, easing: "cubic-bezier(.3,1.3,.5,1)" });
  tempoAntes = k;
  $("#aj").onclick = () => vai("ajustes");
  $("#irtons").onclick = () => vai("tons"); $("#iresc").onclick = () => vai("escrita"); $("#irfala").onclick = () => vai("fala"); $("#ircomp").onclick = () => vai("comp");
  if ($("#tempo")) $("#tempo").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { S.cfg.min = +b.dataset.m; salva(); telaInicio(true); } };
  if ($("#ir")) $("#ir").onclick = () => sessao(plano());
  if ($("#mais")) $("#mais").onclick = () => { const x = plano(5); x.novas = Math.min(5, P.filter(p => !carta(p.h)).length); x.rev = []; x.tons = 0; x.grev = []; x.crev = []; x.fala = []; x.erev = []; x.enova = []; x.sit = null; x.gnova = x.cnova = x.texto = null; sessao(x); };
}
// No iPhone, o app instalado guarda o progresso separado do Safari: é melhor instalar antes de começar.
const avisoIphone = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone
  ? `<section class="cartao" style="background:var(--alerta-f)"><b>Instale antes de começar</b><p>No Safari, toque em Compartilhar e em <b>Adicionar à Tela de Início</b>. Depois abra pelo ícone, ainda com internet. O progresso feito aqui no navegador não passa para o ícone.</p></section>` : "";
function telaBoasVindas() {
  desenha(`
    <header class="heroi alto">${cena(0)}<div class="${"c-" + periodo()}"><h1>Aprenda mandarim a partir do português</h1></div></header>
    ${avisoIphone()}
    <p>Sessões curtas, todo dia, com som desde a primeira palavra. O app lembra o que você sabe e traz cada palavra de volta pouco antes de você esquecer.</p>
    <section class="cartao">
      <b>Estou começando do zero</b>
      <p class="suave">Começa por cumprimentos e pelo que se usa na rua.</p>
      <button class="prim" id="zero">Começar do zero</button>
    </section>
    <section class="cartao">
      <b>Já sei um pouco</b>
      <p class="suave">Um teste de até 5 minutos descobre quais palavras você já conhece e pula essas.</p>
      <button class="prim" id="teste">Fazer o nivelamento</button>
    </section>
    <p class="peq suave centro" id="baixa">${textoDownload()}</p>`);
  $("#zero").onclick = () => { S.inicio = true; salva(); vai("inicio"); };
  $("#teste").onclick = nivelamento;
}

/* ---------- alternativas ---------- */
const glosas = p => p.pt.replace(/\([^)]*\)/g, "").split(/[,;]/).map(x => x.trim().toLowerCase()).filter(Boolean);
const parecidas = (a, b) => a.p === b.p || a.pt === b.pt || glosas(a).some(g => glosas(b).includes(g));
// Erradas vêm de palavras próximas no curso, de preferência já vistas, e nunca são sinônimas.
function distratores(p, k = 3, regra = () => true) {
  const serve = P.filter(q => q !== p && !parecidas(p, q) && regra(q));
  const perto = serve.filter(q => Math.abs(q.i - p.i) < 45);
  const boas = embaralha(perto.filter(q => vistas(q.h))), resto = embaralha(perto), out = [];
  for (const q of [...boas, ...resto, ...embaralha(serve)]) {
    if (out.length === k) break;
    if (!out.includes(q) && !out.some(o => parecidas(o, q))) out.push(q);
  }
  return out;
}

/* ---------- nivelamento adaptativo ---------- */
function nivelamento() {
  // Distribuição de probabilidade sobre "até que ponto do curso a pessoa já sabe".
  const N = P.length, passo = 10, grade = [];
  for (let t = -40; t <= N + 40; t += passo) grade.push({ t, p: t < 60 ? 2 : 1 });
  const normal = () => { const s = grade.reduce((a, g) => a + g.p, 0); grade.forEach(g => g.p /= s); };
  const chance = (t, i) => 1 / (1 + Math.exp((i - t) / 35));
  normal();
  const feitas = new Map();
  let q = 0;
  const media = () => grade.reduce((a, g) => a + g.p * g.t, 0);
  const desvio = () => { const m = media(); return Math.sqrt(grade.reduce((a, g) => a + g.p * (g.t - m) ** 2, 0)); };
  const acertos = () => [...feitas.values()].filter(Boolean).length;
  function proxima() {
    if (q >= 28 || (q >= 12 && desvio() < 28) || (q >= 7 && !acertos())) return fim();
    const alvo = Math.min(N - 1, Math.max(0, media() + (Math.random() - .5) * 60));
    const p = P.filter(x => !feitas.has(x.h) && !x.pt.startsWith("(")).sort((a, b) => Math.abs(a.i - alvo) - Math.abs(b.i - alvo))[0];
    const ops = embaralha([p, ...distratores(p)]);
    desenha(`
      <div class="topo"><button class="fechar" aria-label="Sair do teste">×</button><div class="barra"><i style="width:${q / 28 * 100}%"></i></div></div>
      <div class="pergunta"><div class="gigante han">${p.h}</div><div class="pin">${pinyin(p.p)}</div><div style="margin-top:12px">${botaoSom(audioPalavra(p.h))}</div></div>
      <div class="opcoes">${ops.map(o => `<button data-o="${o.i}">${esc(o.pt)}</button>`).join("")}<button data-o="-1" class="suave">Não sei</button></div>
      <p class="peq suave centro">Não chute: "Não sei" deixa o resultado mais certeiro.</p>`, true);
    toca(audioPalavra(p.h));
    $(".fechar").onclick = () => vai("inicio");
    $(".opcoes").onclick = e => {
      const b = e.target.closest("[data-o]");
      if (!b) return;
      const ok = +b.dataset.o === p.i;
      q++; feitas.set(p.h, ok);
      for (const g of grade) { const c = .08 + .9 * chance(g.t, p.i); g.p *= ok ? c : 1 - c; }
      normal();
      proxima();
    };
  }
  function fim() {
    const sabe = p => grade.reduce((a, g) => a + g.p * chance(g.t, p.i), 0);
    const estimadas = acertos() ? P.filter(p => feitas.get(p.h) !== false && !carta(p.h) && (feitas.get(p.h) || sabe(p) > .65)) : [];
    // As estimadas voltam espalhadas pelos próximos dias para confirmar.
    const janela = Math.max(7, Math.ceil(estimadas.length / 15));
    embaralha(estimadas).forEach((p, k) => marcaConhecida(p.h, feitas.get(p.h) ? 21 : 14, 1 + (feitas.get(p.h) ? janela : k % janela)));
    S.inicio = true;
    salva();
    desenha(`
      <div class="pergunta"><p class="suave">Você já conhece cerca de</p><div class="gigante">${estimadas.length}</div><p>das ${N} palavras do curso.</p>
      <p class="suave">${estimadas.length ? "Elas não serão ensinadas do zero. Cada uma aparece em uma revisão rápida nos próximos dias, e as que você errar voltam para o estudo." : "Vamos começar do início, com calma."}</p>
      <p class="suave">Na aba Palavras você pode corrigir qualquer uma.</p></div>
      <button class="prim" id="ok">Ver minha sessão de hoje</button>`, true);
    $("#ok").onclick = () => vai("inicio");
  }
  proxima();
}

/* ---------- frase com toque em cada palavra ---------- */
// Pinyin: "auto" esconde nas palavras que a pessoa já sabe, para os olhos irem ao caractere.
const comPin = (h, pin = S.cfg.pin) => pin === true || pin === "sim" || pin === "auto" && !(MAPA.has(h) && estado(h) === "sei");
function htmlFrase(tks, { pin = S.cfg.pin, alvo, buraco, meio } = {}) {
  return `<div class="frase ${meio ? "meio" : ""}" lang="zh-CN">${tks.map(([h, p, s]) => {
    const b = buraco === h;
    const dentro = `${comPin(h, pin) ? `<small>${b ? "&nbsp;" : pinyin(p)}</small>` : ""}<span class="han">${b ? "＿" : h}</span>`;
    const pal = !b && MAPA.has(h) && !buraco, apo = !b && !buraco && DADOS.apoio[h];
    return (pal ? `<button class="tk ${alvo === h ? "alvo" : ""}" data-pal="${h}">${dentro}</button>` : apo ? `<button class="tk" data-apo="${h}">${dentro}</button>` : `<span class="tk ${b ? "buraco" : ""}">${dentro}</span>`) + (s ? `<span class="han">${s}</span>` : "");
  }).join("")}</div>`;
}
// Banco de frases: as das palavras, as da gramática e as falas dos textos.
const G = DADOS.gramatica;
const FRASES = [
  ...P.map(p => ({ f: p.f, ft: p.ft, a: "f:" + p.h, p })),
  ...G.flatMap(g => g.e.map((x, i) => ({ f: x.f, ft: x.ft, a: `g:${g.id}:e${i}` }))),
  ...DADOS.dialogos.flatMap((d, i) => d.l.map((l, j) => ({ f: l.f, ft: l.ft, a: `d:${i}:${j}` }))),
  ...DADOS.situacoes.flatMap(s => s.f.map((x, i) => ({ f: x.f, ft: x.ft, q: x.q, a: `u:${s.id}:${i}` }))),
];
// Entre todas as frases que usam a palavra, escolhe a que tem menos palavras desconhecidas.
function melhorFrase(p) {
  const usa = FRASES.filter(q => q.f.length <= 12 && q.f.filter(t => t[0] === p.h).length === 1 || q.p === p);
  const ponto = q => pctConhecido(q.f.filter(t => t[0] !== p.h).concat([["安娜"]])) + (q.p === p ? .1 : 0) + Math.random() * .2;
  return usa.map(q => [ponto(q), q]).sort((a, b) => b[0] - a[0])[0][1];
}

/* ---------- peças comuns dos exercícios ---------- */
// Depois de um acerto, segue sem precisar tocar. Abrir uma palavra ou tocar um som cancela.
async function segueSozinho(som, acertou) {
  const b = $("#seg"), t0 = Date.now();
  if (acertou) festa($(".certa") || $(".resultado"));
  if (!acertou || !S.cfg.auto || !b) { await som; return; }
  const meu = pedido;
  await som;
  await new Promise(r => setTimeout(r, Math.max(900, 1900 - (Date.now() - t0))));
  if (b.isConnected && meu === pedido && !$("#detalhe").open && !document.hidden) b.click();
}
// "今天我…" e "我今天…" estão certas: compara as duas na mesma ordem.
const TEMPO = new Set("今天 明天 昨天 后天 前天 现在 周末 晚上 早上 上午 下午 中午 今年 明年 去年 平时 以前".split(" ")), QUEM = new Set("我 你 他 她 您 我们 你们 他们 她们 咱们 大家".split(" "));
const ordem = hs => (TEMPO.has(hs[0]) && QUEM.has(hs[1]) ? [hs[1], hs[0], ...hs.slice(2)] : hs).join("");
function montaFrase(fr, topo, ligaTopo, fim) {
  const pecas = embaralha(fr.f.map((t, k) => ({ h: t[0], k }))), certa = ordem(fr.f.map(t => t[0]));
  let posto = [], acabou = false;
  desenha(`${topo()}<div class="pergunta"><p class="suave">Monte a frase em chinês</p><p class="sentido">${esc(fr.ft)}</p></div>
    <div class="montagem" aria-label="Sua frase"></div><div class="pecas"></div>
    <div id="area"><button class="prim" id="ver" disabled style="margin-top:16px">Conferir</button><button class="link largo" id="nsei">Não sei</button></div>`, true);
  ligaTopo();
  const pinta = () => {
    $(".montagem").innerHTML = posto.map(x => `<button class="peca" data-k="${x.k}">${x.h}</button>`).join("");
    $(".pecas").innerHTML = pecas.filter(x => !posto.includes(x)).map(x => `<button class="peca" data-k="${x.k}">${x.h}</button>`).join("");
    if ($("#ver")) $("#ver").disabled = posto.length < pecas.length;
  };
  pinta();
  $(".pecas").onclick = e => { const b = e.target.closest("[data-k]"); if (b && !acabou) { posto.push(pecas.find(x => x.k === +b.dataset.k)); pinta(); } };
  $(".montagem").onclick = e => { const b = e.target.closest("[data-k]"); if (b && !acabou) { posto = posto.filter(x => x.k !== +b.dataset.k); pinta(); } };
  const ve = ok => { if (!acabou) { acabou = true; fim(ok); } };
  $("#ver").onclick = () => ve(ordem(posto.map(x => x.h)) === certa);
  $("#nsei").onclick = () => ve(false);
}

/* ---------- gramática ---------- */
const gramPendentes = () => { const f = fimDoDia(); return G.filter(g => S.gram[g.id] && S.gram[g.id].vence < f); };
// No máximo uma lição nova por dia.
function gramNova() {
  viraDia();
  if (S.dia.gram) return null;
  if (Object.keys(S.cartas).length < 8) return null;
  // Entre as próximas seis lições, a que usa mais palavras já vistas.
  return G.filter(x => !S.gram[x.id]).slice(0, 6).map(g => [pctConhecido(g.e.flatMap(x => x.f)), g]).sort((x, y) => y[0] - x[0])[0]?.[1] || null;
}
function notaGram(g, n) {
  viraDia();
  if (!S.gram[g.id]) S.dia.gram = (S.dia.gram || 0) + 1;
  if (!S.gram[g.id]) S.ult.gram = Date.now();
  S.gram[g.id] = FSRS.revisar(S.gram[g.id] || null, n, Date.now());
  registra(n);
}
const htmlLicao = g => `<h1>${esc(g.t)}</h1><p class="cartao centro" style="font-size:19px"><b>${esc(g.s)}</b></p>
  ${g.i.map(t => `<p>${esc(t)}</p>`).join("")}
  <h2>Exemplos</h2>${g.e.map((x, i) => `<div class="fala">${botaoSom(`g:${g.id}:e${i}`, "mini")}<div class="cresce">${htmlFrase(x.f, { pin: true })}<div class="suave peq">${esc(x.ft)}</div></div></div>`).join("")}
  <h2>Erro comum</h2>${g.x.map(x => `<section class="cartao"><p><span class="t1" aria-label="Errado">✗</span> <s class="han suave" style="font-size:21px">${x.m}</s></p><p><span class="t3" aria-label="Certo">✓</span> <span class="han" style="font-size:21px">${x.b}</span></p><p class="peq">${esc(x.p)}</p></section>`).join("")}`;
function telaGramatica() {
  desenha(`<h1>Gramática</h1><p class="suave">Uma lição curta por dia entra sozinha na sessão de Estudar, e as já vistas voltam para revisão. Aqui você pode abrir qualquer uma.</p>
    <ul class="lista">${G.map((g, i) => { const c = S.gram[g.id], e = !c ? "nova" : c.s >= 14 ? "sei" : "apr"; return `<li><button class="item" data-g="${i}"><span class="suave peq" style="min-width:24px">${i + 1}</span><span class="cresce">${esc(g.t)}<br><span class="peq suave">${esc(g.s)}</span></span><span class="ponto ${e}" title="${{ nova: "Ainda não vi", apr: "Aprendendo", sei: "Já sei" }[e]}"></span></button></li>`; }).join("")}</ul>`);
  tela.querySelector(".lista").onclick = e => { const b = e.target.closest("[data-g]"); if (b) abreLicao(G[+b.dataset.g]); };
}
function abreLicao(g) {
  const volta = () => vai("gramatica");
  desenha(`<button class="fechar" aria-label="Voltar">‹</button>${htmlLicao(g)}<button class="prim" id="pra">Praticar</button>`);
  $(".fechar").onclick = volta;
  const topo = () => `<div class="topo"><button class="fechar" aria-label="Sair do exercício">×</button><b class="cresce">${esc(g.t)}</b></div>`;
  $("#pra").onclick = () => praticaGram(g, 5, topo, () => { $(".fechar").onclick = volta; }, (ok, n) => { volta(); avisa(`${ok} de ${n} certas`); });
}
// Na sessão: lição nova = explicação e quatro exercícios. Revisão = dois exercícios.
function blocoGram(g, nova, topo, ligaTopo, fim) {
  if (!nova) return praticaGram(g, 2, topo, ligaTopo, fim);
  desenha(`${topo()}<p class="suave peq">Gramática de hoje</p>${htmlLicao(g)}<button class="prim" id="ok">Praticar agora</button><button class="link largo" id="jasei">Já sei, pular</button>`, true);
  ligaTopo();
  $("#ok").onclick = () => praticaGram(g, 4, topo, ligaTopo, fim);
  $("#jasei").onclick = () => {
    const agora = Date.now();
    S.gram[g.id] = { s: 21, d: 5, ult: agora, vence: agora + 10 * DIA, n: 1 };
    salva(); fim(0, 0);
  };
}
function praticaGram(g, quantos, topo, ligaTopo, fim) {
  const q = embaralha(g.q.map((x, i) => ({ t: "q", x, a: `g:${g.id}:q${i}` }))), x = embaralha(g.x.map(x => ({ t: "x", x }))), e = embaralha(g.e.map((x, i) => ({ t: "e", x, a: `g:${g.id}:e${i}` })));
  // Os tipos se revezam para a pessoa não responder no automático.
  const todos = [];
  while (q.length || x.length || e.length) for (const l of embaralha([q, x, e])) if (l.length) todos.push(l.shift());
  const fila = todos.slice(0, quantos);
  let ok = 0, n = 0;
  const passo = () => {
    paraSom();
    if (n === fila.length) { notaGram(g, ok === n ? 3 : ok >= n / 2 ? 2 : 1); return fim(ok, n); }
    const ex = fila[n];
    const fecha = (certo, f, ft, a, por) => {
      n++; if (certo) ok++;
      const s = document.createElement("section");
      s.className = "resultado " + (certo ? "bom" : "mau");
      s.innerHTML = `<h3>${certo ? "Certo!" : "Ainda não."}</h3>${f ? `<div class="linha"><div class="cresce">${htmlFrase(f, { pin: true })}<div class="suave peq">${esc(ft)}</div></div>${botaoSom(a, "mini", "Ouvir a frase")}</div>` : ""}
        ${por ? `<p>${esc(por)}</p>` : ""}${certo ? "" : `<p class="dica"><b>${esc(g.s)}</b><br>${esc(g.i[0])}</p>`}<button class="prim" style="margin-top:12px" id="seg">Continuar</button>`;
      $("#area").replaceWith(s);
      $("#seg").onclick = passo; $("#seg").focus({ preventScroll: true }); s.scrollIntoView({ block: "end" });
      segueSozinho(a ? toca(a) : null, certo);
    };
    if (ex.t === "e") return montaFrase(ex.x, topo, ligaTopo, certo => fecha(certo, ex.x.f, ex.x.ft, ex.a));
    const dupla = ex.t === "x", certa = dupla ? ex.x.b : ex.x.c, ops = embaralha(dupla ? [ex.x.b, ex.x.m] : [ex.x.c, ...ex.x.o]);
    let corpo;
    if (dupla) corpo = `<p class="suave">Qual das duas está certa?</p>`;
    else {
      const [k, t] = ex.x.v, f = ex.x.f;
      const buraco = [...f.slice(0, k), ["＿＿", "", f[k + t - 1][2]], ...f.slice(k + t)];
      corpo = `<p class="suave">Complete a frase</p><div class="frase meio" lang="zh-CN">${buraco.map(([h, p, s]) => `<span class="tk">${comPin(h) ? `<small>${p ? pinyin(p) : "&nbsp;"}</small>` : ""}<span class="han">${h}</span></span>${s ? `<span class="han">${s}</span>` : ""}`).join("")}</div><p class="sentido">${esc(ex.x.ft)}</p>`;
    }
    desenha(`${topo()}<div class="pergunta"><p class="peq suave">Gramática: ${esc(g.t)}</p>${corpo}</div><div class="opcoes">${ops.map((o, i) => `<button data-r="${i}" class="han" style="font-size:22px">${o}</button>`).join("")}</div><div id="area"></div>`, true);
    ligaTopo();
    $(".opcoes").onclick = ev => {
      const b = ev.target.closest("[data-r]"); if (!b || b.disabled) return;
      const certo = ops[+b.dataset.r] === certa;
      tela.querySelectorAll("[data-r]").forEach((y, i) => { y.disabled = true; if (ops[i] === certa) y.classList.add("certa"); else if (y === b) y.classList.add("errada"); });
      if (dupla) fecha(certo, null, "", null, ex.x.p); else fecha(certo, ex.x.f, ex.x.ft, ex.a);
    };
    tecla = ev => { const b = tela.querySelectorAll("[data-r]")[+ev.key - 1]; if (b && !b.disabled) b.click(); };
  };
  passo();
}

/* ---------- componentes dos caracteres ---------- */
// Cada família junta caracteres que dividem uma parte com o mesmo sentido (k "s") ou som (k "f").
const C = DADOS.componentes;
const exemploDe = h => P.filter(p => p.h.includes(h)).sort((x, y) => vistas(y.h) - vistas(x.h) || x.h.length - y.h.length || x.i - y.i)[0];
const jaViu = h => P.some(p => p.h.includes(h) && vistas(p.h));
const compPendentes = () => { const f = fimDoDia(); return C.filter(x => S.comp[x.id] && S.comp[x.id].vence < f); };
// No máximo uma família nova por dia, e só quando a pessoa já conhece alguns dos caracteres.
function compNova() {
  viraDia();
  if (S.dia.comp) return null;
  const serve = C.filter(x => !S.comp[x.id]).map(x => [x.m.filter(m => jaViu(m[0])).length, x]).filter(([n, x]) => n >= Math.min(3, x.m.length));
  return serve.length ? serve[0][1] : null;
}
// Dica curta na palavra. Na palavra nova, só de famílias que a pessoa já estudou.
function pistas(h, todas) {
  const l = [...new Set(h)].flatMap(c => C.filter(x => (todas || S.comp[x.id]) && x.m.some(m => m[0] === c)).map(x =>
    `<span class="han">${c}</span> tem <b class="han">${x.c}</b>, ${x.k === "s" ? `de ${esc(x.s)}` : `que indica o som ${esc(x.s)}`}`));
  return l.length ? `<p class="dica">${l.slice(0, 3).join(".<br>")}.</p>` : "";
}
function htmlFamilia(x) {
  const ms = [...x.m].sort((a, b) => jaViu(b[0]) - jaViu(a[0]));
  return `<div class="centro"><div class="gigante han">${x.c}</div><p class="sentido">${x.k === "s" ? `dá a ideia de <b>${esc(x.s)}</b>` : `dá o som <b>${esc(x.s)}</b>`}</p></div>
    <p>${esc(x.i)}</p>
    <ul class="lista">${ms.map(([h, py, pt]) => { const e = exemploDe(h); return `<li class="linha" style="padding:8px 0"><span class="han" style="font-size:38px;min-width:50px">${h}</span><span class="cresce">${pinyin(py)} ${esc(pt)}${e.h === h ? "" : `<br><span class="peq suave">em <span class="han">${e.h}</span>, ${esc(e.pt.split(/[;,(]/)[0].trim() || e.pt)}</span>`}</span>${botaoSom(audioPalavra(e.h, "x"), "mini", "Ouvir " + e.h)}</li>`; }).join("")}</ul>
    <p class="peq suave">${x.k === "s" ? "É uma pista, não uma regra: alguns caracteres têm esta parte por outro motivo." : "É uma pista, não uma regra: o tom costuma mudar e há exceções."}</p>`;
}
function telaComp() {
  const item = x => { const c = S.comp[x.id], e = !c ? "nova" : c.s >= 14 ? "sei" : "apr"; return `<li><button class="item" data-c="${C.indexOf(x)}"><span class="han" style="font-size:28px;min-width:64px">${x.c}</span><span class="cresce">${esc(x.s)}<br><span class="peq suave han">${x.m.map(m => m[0]).join(" ")}</span></span><span class="ponto ${e}" title="${NOME[e]}"></span></button></li>`; };
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 style="margin:0">Partes dos caracteres</h1></div>
    <p class="suave">A maioria dos caracteres junta uma parte que dá o sentido e outra que dá o som. Conhecer as partes ajuda a lembrar e a adivinhar caracteres novos. Uma família por dia entra sozinha no estudo recomendado.</p>
    <h2>Partes que dão o sentido</h2><ul class="lista">${C.filter(x => x.k === "s").map(item).join("")}</ul>
    <h2>Partes que dão o som</h2><ul class="lista">${C.filter(x => x.k === "f").map(item).join("")}</ul>`);
  $(".fechar").onclick = () => vai("inicio");
  tela.onclick = e => {
    const b = e.target.closest("[data-c]"); if (!b) return;
    const x = C[+b.dataset.c], volta = () => vai("comp");
    desenha(`<button class="fechar" aria-label="Voltar">‹</button>${htmlFamilia(x)}<button class="prim" id="pra">Praticar</button>`);
    $(".fechar").onclick = volta;
    $("#pra").onclick = () => praticaComp(x, 4, () => `<div class="topo"><button class="fechar" aria-label="Sair do exercício">×</button><b class="cresce han">${x.c}</b></div>`, () => { $(".fechar").onclick = volta; }, (ok, n) => { volta(); avisa(`${ok} de ${n} certas`); });
  };
}
function blocoComp(x, nova, topo, ligaTopo, fim) {
  if (!nova) return praticaComp(x, 2, topo, ligaTopo, fim);
  desenha(`${topo()}<p class="suave peq">Parte de caracteres de hoje</p>${htmlFamilia(x)}<button class="prim" id="ok">Praticar agora</button>`, true);
  ligaTopo();
  $("#ok").onclick = () => praticaComp(x, 3, topo, ligaTopo, fim);
}
function praticaComp(x, quantos, topo, ligaTopo, fim) {
  const meus = new Set(x.m.map(m => m[0])), sons = new Set([...x.m.map(m => semTom(m[1])), semTom(x.n[1]), semTom(x.s)]);
  const outros = embaralha(C.filter(y => y !== x && y.k === x.k && y.c !== x.c));
  // Erradas: de outras famílias, sem repetir sentido, som nem caractere.
  const erradas = (certo, campo) => {
    const out = [];
    for (const y of outros) {
      const m = embaralha(y.m).find(m => !meus.has(m[0]) && m[campo] !== certo && !(campo === 1 && sons.has(semTom(m[1]))) && !out.some(o => o[0] === m[0] || o[campo] === m[campo] || semTom(o[1]) === semTom(m[1])));
      if (m) out.push(m);
      if (out.length === 3) break;
    }
    return out;
  };
  const ms = embaralha(x.m).sort((a, b) => jaViu(b[0]) - jaViu(a[0]));
  const usa = k => ms[k % ms.length], nunca = x.n;
  const ex = {
    // Do sentido para o caractere.
    acha: m => ({ q: `<p class="suave">Qual destes significa</p><p class="sentido" style="font-size:26px">${esc(m[2])}?</p>`, certo: m[0], ops: [m[0], ...erradas(m[2], 2).map(o => o[0])], han: true, m }),
    // Qual é o som, pela parte.
    som: m => ({ q: `<p class="suave">Como se lê?</p><div class="gigante han">${m[0]}</div><p class="peq suave">${esc(m[2])}</p>`, certo: m[1], ops: [m[1], ...erradas(m[1], 1).map(o => o[1])], m }),
    // Caractere fora do curso: usar a pista para adivinhar.
    novo: () => x.k === "s"
      ? { q: `<p class="suave">Este você nunca viu. Qual é o sentido mais provável?</p><div class="gigante han">${nunca[0]}</div>`, certo: nunca[2], ops: [nunca[2], ...outros.filter(y => y.n[2] !== nunca[2]).slice(0, 3).map(y => y.n[2])], m: nunca }
      : { q: `<p class="suave">Este você nunca viu. Qual é o som mais provável?</p><div class="gigante han">${nunca[0]}</div>`, certo: nunca[1], ops: [nunca[1], ...erradas(nunca[1], 1).map(o => o[1])], m: nunca },
  };
  const base = x.k === "s" ? "acha" : "som";
  const fila = [ex[base](usa(0)), ex.novo(), ex[base](usa(1)), ex[base](usa(2))].slice(0, quantos);
  let ok = 0, n = 0;
  const passo = () => {
    paraSom();
    if (n === fila.length) {
      viraDia();
      if (!S.comp[x.id]) { S.dia.comp = (S.dia.comp || 0) + 1; S.ult.comp = Date.now(); }
      S.comp[x.id] = FSRS.revisar(S.comp[x.id] || null, ok === n ? 3 : ok >= n / 2 ? 2 : 1, Date.now());
      registra(ok >= n / 2 ? 3 : 1);
      return fim(ok, n);
    }
    const e = fila[n], ops = embaralha(e.ops);
    desenha(`${topo()}<div class="pergunta">${e.q}</div><div class="opcoes duas">${ops.map((o, k) => `<button data-x="${k}" ${e.han ? 'class="han" style="font-size:34px"' : ""}>${e.han ? o : x.k === "f" ? pinyin(o) : esc(o)}</button>`).join("")}</div><div id="area"></div>`, true);
    ligaTopo();
    $(".opcoes").onclick = ev => {
      const b = ev.target.closest("[data-x]"); if (!b || b.disabled) return;
      const certo = ops[+b.dataset.x] === e.certo;
      n++; if (certo) ok++;
      tela.querySelectorAll("[data-x]").forEach((y, k) => { y.disabled = true; if (ops[k] === e.certo) y.classList.add("certa"); else if (y === b) y.classList.add("errada"); });
      const p = exemploDe(e.m[0]), a = p && audioPalavra(p.h, "x");
      $("#area").innerHTML = `<section class="resultado ${certo ? "bom" : "mau"}"><h3>${certo ? "Certo!" : "Ainda não."}</h3><div class="linha"><div class="cresce"><span class="han" style="font-size:30px">${e.m[0]}</span> <span class="pin">${pinyin(e.m[1])}</span> ${esc(e.m[2])}${p && p.h !== e.m[0] ? `<div class="peq suave">em <span class="han">${p.h}</span> ${esc(p.pt)}</div>` : ""}</div>${a ? botaoSom(a, "mini") : ""}</div>
        <p class="dica"><b class="han">${x.c}</b> ${x.k === "s" ? `dá a ideia de ${esc(x.s)}` : `dá o som ${esc(x.s)}`}.</p><button class="prim" style="margin-top:12px" id="seg">Continuar</button></section>`;
      $("#seg").onclick = passo; $("#seg").focus({ preventScroll: true }); $("#area").scrollIntoView({ block: "end" });
      segueSozinho(a ? toca(a) : null, certo);
    };
    tecla = ev => { const b = tela.querySelectorAll("[data-x]")[+ev.key - 1]; if (b && !b.disabled) b.click(); };
  };
  passo();
}

/* ---------- fala: repetir junto com o áudio ---------- */
const letras = f => f.reduce((n, t) => n + t[0].length, 0);
const FALAVEL = FRASES.filter(x => x.q || x.f.length > 1 && letras(x.f) >= 3 && letras(x.f) <= 14);
const LIMITE_FALA = { 5: 2, 10: 4, 20: 8, 30: 12 };
// Primeiro as frases que voltam hoje, depois novas, das curtas para as longas,
// e só com palavras já vistas: a atenção fica no som.
function escolheFala(n, livre) {
  viraDia();
  if (!livre) n = Math.min(n, Math.max(0, (LIMITE_FALA[S.cfg.min] || 4) - (S.dia.fala || 0)));
  const f = fimDoDia();
  const voltam = FALAVEL.filter(x => S.fala[x.a] && S.fala[x.a].vence < f).sort((a, b) => S.fala[a.a].vence - S.fala[b.a].vence);
  const novas = FALAVEL.filter(x => !S.fala[x.a] && !x.q && x.f.every(t => !MAPA.has(t[0]) || vistas(t[0]))).map(x => [letras(x.f) + Math.random() * 4, x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  // Metade de cada, para sempre haver algo novo.
  const v = voltam.slice(0, Math.max(Math.ceil(n / 2), n - novas.length));
  return [...v, ...novas.slice(0, n - v.length)];
}
function umaFala(x, topo, ligaTopo, fim, semFala) {
  const antiga = !!S.fala[x.a], texto = x.f.map(t => t[0] + t[2]).join("");
  // Frase nova: ouvir, falar junto lendo, falar junto sem ler. Frase que volta: dizer de memória e conferir.
  const etapas = antiga ? ["memoria", "confere"] : ["ouve", "lendo", "semler"];
  const TXT = {
    memoria: ["Diga em chinês, em voz alta", "Tente antes de ouvir, mesmo sem certeza."],
    confere: ["Agora fale junto com o áudio", "Ao mesmo tempo, imitando o ritmo e os tons."],
    ouve: ["Só ouça", "Preste atenção no ritmo e na melodia. Toca duas vezes."],
    lendo: ["Fale junto com o áudio, lendo", "Comece assim que ouvir, sem esperar o fim. Uma vez devagar e uma normal."],
    semler: ["Mais uma vez, sem ler", "Fale junto, só de ouvido."],
  };
  let k = 0;
  const passo = () => {
    paraSom();
    const e = etapas[k], ultima = k === etapas.length - 1, ve = e !== "memoria" && e !== "semler";
    desenha(`${topo()}<div class="pergunta"><p class="peq suave">Treino de fala</p><p class="sentido"><b>${TXT[e][0]}</b></p><p class="suave">${TXT[e][1]}</p>
        <p class="sentido">${esc(x.ft)}</p>${x.q ? `<p class="peq suave">${esc(x.q)}</p>` : ""}${ve ? htmlFrase(x.f, { pin: true, meio: true }) : ""}
        ${e === "memoria" ? "" : `<div class="linha" style="justify-content:center;margin-top:12px">${botaoSom(x.a, "", "Ouvir de novo")}${botaoLento(x.a)}${ultima ? `<button id="grava">${I.mic}Gravar</button>` : ""}</div>`}</div>
      ${ultima ? `<p class="centro">Como saiu?</p><div class="opcoes tres"><button data-n="1">Travei</button><button data-n="2">Quase</button><button data-n="3">Saiu bem</button></div>` : `<button class="prim" id="seg">${e === "memoria" ? "Já disse, quero ouvir" : "Continuar"}</button>`}
      <button class="link largo" id="semfala">Não posso falar agora</button>`, true);
    ligaTopo();
    $("#semfala").onclick = () => { paraSom(); semFala(); };
    if ($("#seg")) $("#seg").onclick = () => { k++; passo(); };
    if ($("#grava")) $("#grava").onclick = () => comparaFala(x.a, texto, x.f.map(t => t[1]).join(" "));
    if (ultima) $(".opcoes").onclick = ev => {
      const b = ev.target.closest("[data-n]"); if (!b) return;
      viraDia();
      S.fala[x.a] = FSRS.revisar(S.fala[x.a] || null, +b.dataset.n, Date.now());
      S.dia.fala = (S.dia.fala || 0) + 1;
      S.hist[hoje()] = S.hist[hoje()] || [0, 0]; // conta como dia de estudo, sem entrar na taxa de acerto
      salva(); fim();
    };
    const vels = { ouve: [1, 1], lendo: [.8, 1], semler: [1], confere: [1] }[e] || [], marco = $(".pergunta");
    (async () => {
      for (const v of vels) {
        const meu = pedido + 1;
        await toca(x.a, v);
        if (pedido !== meu || !marco.isConnected) return;
        await new Promise(r => setTimeout(r, 900));
        if (pedido !== meu || !marco.isConnected) return;
      }
    })();
  };
  passo();
}
function treinaFala(lista, volta) {
  let k = 0;
  const topo = () => `<div class="topo"><button class="fechar" aria-label="Sair">×</button><div class="barra"><i style="width:${k / lista.length * 100}%"></i></div></div>`;
  (function mais() {
    if (k === lista.length) { volta(); return avisa(`${k} ${k > 1 ? "frases treinadas" : "frase treinada"}`); }
    umaFala(lista[k], topo, () => { $(".fechar").onclick = volta; }, () => { k++; mais(); }, volta);
  })();
}
function telaFala() {
  const l = escolheFala(6, true), n = Object.keys(S.fala).length;
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 style="margin:0">Treino de fala</h1></div>
    <p>Você repete a frase junto com o áudio, quase ao mesmo tempo, como uma sombra. Dias depois, a frase volta e você tenta dizê-la de memória.</p>
    <p class="suave">As frases só usam palavras que você já viu. Você pode gravar e comparar com a voz nativa. A gravação não sai do aparelho.</p>
    ${l.length ? `<button class="prim" id="ir">Treinar ${l.length} ${l.length > 1 ? "frases" : "frase"}</button>` : `<section class="cartao"><p>Ainda não há frases só com palavras que você conhece. Estude mais algumas palavras e volte aqui.</p></section>`}
    <p class="peq suave">${n} ${n === 1 ? "frase treinada" : "frases treinadas"} até agora. Você também pode treinar a fala dentro de cada texto.</p>`);
  $(".fechar").onclick = () => vai("inicio");
  if ($("#ir")) $("#ir").onclick = () => treinaFala(l, () => vai("fala"));
}

/* ---------- escrita à mão ---------- */
const ESCREVE = DADOS.escreve;
let tracosP = null;
const carregaTracos = () => tracosP || (tracosP = fetch("tracos.json").then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { tracosP = null; throw e; }));
const escPendentes = () => { const f = fimDoDia(); return Object.keys(S.esc).filter(c => ESCREVE[c] && S.esc[c].vence < f).sort((a, b) => S.esc[a].vence - S.esc[b].vence); };
// Só caracteres de palavras já vistas. Primeiro os que têm poucos traços e aparecem em muitas palavras.
function escNovas(n) {
  const usos = {};
  P.filter(p => vistas(p.h)).forEach(p => new Set(p.h).forEach(c => { if (ESCREVE[c] && !S.esc[c]) usos[c] = 0; }));
  P.forEach(p => new Set(p.h).forEach(c => { if (c in usos) usos[c]++; }));
  const custo = c => ESCREVE[c] - 1.5 * Math.min(6, usos[c]);
  return Object.keys(usos).sort((a, b) => custo(a) - custo(b)).slice(0, n);
}
const med2d = m => "M" + m.map(p => p.join(" ")).join("L");
const compr = p => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
// Dezesseis pontos igualmente espaçados ao longo do traço.
function reamostra(p, n = 16) {
  const passo = compr(p) / (n - 1), out = [p[0]];
  if (!passo) return Array(n).fill(p[0]);
  let falta = passo, a = p[0];
  for (let i = 1; i < p.length;) {
    const b = p[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d >= falta && out.length < n) { a = [a[0] + (b[0] - a[0]) * falta / d, a[1] + (b[1] - a[1]) * falta / d]; out.push(a); falta = passo; }
    else { falta -= d; a = b; i++; }
  }
  while (out.length < n) out.push(p[p.length - 1]);
  return out;
}
// Compara o traço feito com o esperado: posição, tamanho, sentido e ordem. Devolve "" se estiver bom.
function julgaTraco(pts, meds, k) {
  const r = reamostra(pts), volta = [...r].reverse(), L = compr(pts);
  const serve = (a, m) => {
    const q = reamostra(m), lm = compr(m), d = a.reduce((s, p, i) => s + Math.hypot(p[0] - q[i][0], p[1] - q[i][1]), 0) / a.length;
    const u = [a[15][0] - a[0][0], a[15][1] - a[0][1]], v = [q[15][0] - q[0][0], q[15][1] - q[0][1]];
    const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
    return d < 165 && L > lm * .4 && L < lm * 2 + 160 && cos > .2 ? d : Infinity;
  };
  const meu = serve(r, meds[k]), outro = Math.min(Infinity, ...meds.slice(k + 1).map(m => serve(r, m)));
  if (meu > 90 && outro < Infinity && outro < meu * .45) return "Este traço vem depois. Siga a ordem.";
  if (meu < Infinity) return "";
  return serve(volta, meds[k]) < Infinity ? "O traço é este, mas no sentido contrário." : "Ainda não. Olhe onde o traço começa e tente de novo.";
}
let nClip = 0;
// Quadro de escrita. guia: mostra o caractere apagado por baixo.
function quadro(el, [formas, meds], { guia = false, aviso = () => {}, fim = () => {} } = {}) {
  el.innerHTML = `<svg class="quadro" viewBox="0 0 1024 1024" role="img" aria-label="Quadro para escrever com o dedo"><path class="grade" d="M512 0V1024M0 512H1024M0 0 1024 1024M1024 0 0 1024"/><g transform="translate(0 900) scale(1 -1)"><g class="fundo"></g><g class="feitos"></g><g class="mov"></g><path class="dedo"/></g></svg>`;
  const s = el.firstChild, g = c => s.querySelector("." + c);
  let k = 0, falhas = 0, dicas = 0, seguidas = 0, ativo = false, pts = null, vez = 0;
  const fundo = () => { g("fundo").innerHTML = formas.map(d => `<path d="${d}"/>`).join(""); };
  const desenhaUm = (i, ms, cls = "") => {
    const id = "cl" + nClip++, n = document.createElementNS("http://www.w3.org/2000/svg", "g");
    n.innerHTML = `<clipPath id="${id}"><path d="${formas[i]}"/></clipPath><g clip-path="url(#${id})"><path class="pincel ${cls}" pathLength="1" d="${med2d(meds[i])}"/></g>`;
    g("mov").append(n);
    return n.querySelector(".pincel").animate([{ strokeDashoffset: 1.05 }, { strokeDashoffset: 0 }], { duration: ms, easing: "ease-in-out", fill: "both" }).finished.then(() => n, () => n);
  };
  const firma = i => g("feitos").insertAdjacentHTML("beforeend", `<path d="${formas[i]}"/>`);
  if (guia) fundo();
  const q = {
    // Mostra o caractere sendo escrito, na ordem certa.
    async mostra() {
      const meu = ++vez; ativo = false;
      fundo(); g("feitos").innerHTML = g("mov").innerHTML = "";
      for (let i = 0; i < formas.length; i++) {
        await new Promise(r => setTimeout(r, i ? 160 : 350));
        if (meu !== vez || !s.isConnected) return;
        const n = await desenhaUm(i, 260 + compr(meds[i]) * .55);
        if (meu !== vez) return;
        firma(i); n.remove();
      }
    },
    async dica() { if (ativo && k < formas.length) { dicas++; const n = await desenhaUm(k, 650, "pista"); setTimeout(() => n.remove(), 450); } },
    escreve(comGuia) { vez++; k = falhas = dicas = seguidas = 0; ativo = true; s.classList.remove("pronto"); g("feitos").innerHTML = g("mov").innerHTML = ""; if (comGuia) fundo(); else g("fundo").innerHTML = ""; },
  };
  const onde = e => { const c = s.getBoundingClientRect(); return [(e.clientX - c.left) / c.width * 1024, 900 - (e.clientY - c.top) / c.height * 1024]; };
  const larga = () => { pts = null; g("dedo").removeAttribute("d"); };
  s.onpointerdown = e => { if (!ativo || pts) return; e.preventDefault(); s.setPointerCapture(e.pointerId); pts = [onde(e)]; pts.id = e.pointerId; };
  s.onpointermove = e => { if (pts && e.pointerId === pts.id) { pts.push(onde(e)); g("dedo").setAttribute("d", med2d(pts)); } };
  s.onpointercancel = larga;
  s.onpointerup = e => {
    if (!pts || e.pointerId !== pts.id) return;
    const t = pts; larga();
    if (compr(t) < 25) return; // toque sem querer
    const erro = julgaTraco(t, meds, k);
    aviso(erro);
    if (!erro) {
      firma(k++); seguidas = 0;
      if (k === formas.length) { ativo = false; s.classList.add("pronto"); fim({ falhas, dicas, total: formas.length }); }
      return;
    }
    falhas++; seguidas++;
    if (!calmo()) s.animate([{ transform: "none" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "none" }], { duration: 260 });
    if (seguidas >= 2) q.dica();
  };
  return q;
}
const REGRAS = ["De cima para baixo.", "Da esquerda para a direita.", "O traço horizontal antes do vertical que o cruza, como em 十.", "Primeiro a moldura, depois o que vai dentro. O traço que fecha embaixo fica por último, como em 回.", "O traço do meio antes dos lados, quando há simetria, como em 小."];
const nTracos = n => `${n} ${n > 1 ? "traços" : "traço"}`;
// Caractere novo: ver, escrever por cima, escrever de memória. Revisão: direto de memória.
async function umaEscrita(c, nova, topo, ligaTopo, fim, semEscrita) {
  const p = exemploDe(c), a = audioPalavra(p.h, "x"), longa = p.h.length > 1;
  const m = C.flatMap(x => x.m).find(m => m[0] === c), soz = MAPA.get(c), sentido = m ? m[2] : soz ? soz.pt : "";
  desenha(`${topo()}<div class="pergunta escrita"><p class="peq suave" id="fase">&nbsp;</p>
      <p class="sentido">${longa ? `<span class="han" id="pal"></span> ` : ""}<span class="pin">${pinyin(p.p)}</span> ${esc(p.pt)}</p>${longa && sentido ? `<p class="peq suave" id="sen"></p>` : ""}
      <div id="qd"></div><p class="peq" id="av" role="status">&nbsp;</p></div>
    <div id="area"></div><button class="link largo" id="semesc">Não posso escrever agora</button>`, true);
  ligaTopo();
  $("#semesc").onclick = () => { paraSom(); semEscrita(); };
  const marco = $("#qd");
  let d;
  try { d = (await carregaTracos())[c]; } catch (e) { if (marco.isConnected) { avisa("Os traços ainda não foram baixados. Conecte-se à internet uma vez."); semEscrita(); } return; }
  if (!marco.isConnected) return;
  const pal = mostra => {
    if ($("#pal")) $("#pal").textContent = [...p.h].map(x => x === c && !mostra ? "＿" : x).join("");
    if ($("#sen")) $("#sen").innerHTML = `${mostra ? `<span class="han">${c}</span>` : "O caractere que falta"}: ${esc(sentido)}`;
  };
  let guia = false, ajuda = false;
  const q = quadro(marco, d, { guia: nova, aviso: t => { $("#av").textContent = t || "\u00a0"; }, fim: terminou });
  toca(a);
  if (nova) ve(); else memoria();
  function ve() {
    pal(true); $("#fase").textContent = `Escrita: ${nTracos(d[0].length)}. Veja a ordem`;
    $("#area").innerHTML = `${Object.keys(S.esc).length < 4 ? `<p class="dica">${REGRAS.slice(0, 3).join(" ")}</p>` : ""}<div class="linha"><button id="rever">Ver de novo</button><button class="prim cresce" id="esc">Escrever por cima</button></div>`;
    $("#rever").onclick = () => q.mostra(); $("#esc").onclick = porCima;
    q.mostra();
  }
  function porCima() {
    guia = true; pal(true); $("#fase").textContent = "Escreva por cima, com o dedo";
    $("#area").innerHTML = `<button class="largo" id="dica">Mostrar o próximo traço</button>`;
    $("#dica").onclick = () => q.dica(); q.escreve(true);
  }
  function memoria() {
    guia = false; pal(false);
    $("#fase").textContent = nova ? "Agora sem olhar" : `Escreva de memória (${nTracos(d[0].length)})`;
    $("#area").innerHTML = `<div class="linha"><button class="cresce" id="dica">Dica</button><button class="cresce" id="nsei">Não lembro</button></div>`;
    $("#dica").onclick = () => q.dica();
    $("#nsei").onclick = () => { ajuda = true; ve(); };
    q.escreve(false);
  }
  function terminou({ falhas, dicas, total }) {
    if (guia) { $("#av").textContent = "Muito bem!"; return setTimeout(() => { if (marco.isConnected) memoria(); }, 700); }
    // Dicas pesam mais que erros de mira, comuns ao escrever com o dedo.
    const n = ajuda ? 1 : !dicas && falhas <= 1 + total * .15 ? 3 : dicas <= Math.ceil(total * .34) ? 2 : 1;
    viraDia();
    if (!S.esc[c]) S.dia.escn = (S.dia.escn || 0) + 1;
    S.esc[c] = FSRS.revisar(S.esc[c] || null, n, Date.now());
    S.hist[hoje()] = S.hist[hoje()] || [0, 0]; // conta como dia de estudo, sem entrar na taxa de acerto
    salva(); pal(true);
    $("#semesc").remove(); $("#av").textContent = "\u00a0";
    $("#area").innerHTML = `<section class="resultado ${n === 1 ? "mau" : n === 2 ? "meio" : "bom"}"><h3>${n === 3 ? "Muito bem!" : n === 2 ? "Quase de memória." : "Ele volta em breve."}</h3><div class="linha"><div class="cresce"><span class="han" style="font-size:24px">${p.h}</span> ${esc(p.pt)}</div>${botaoSom(a, "mini")}</div>${pistas(c, true)}<button class="prim" style="margin-top:12px" id="seg">Continuar</button></section>`;
    $("#seg").onclick = () => fim(n); $("#seg").focus({ preventScroll: true });
    $("#area").scrollIntoView({ block: "end" });
    segueSozinho(toca(a), n === 3);
  }
}
function treinaEscrita(l, volta) {
  let k = 0;
  const topo = () => `<div class="topo"><button class="fechar" aria-label="Sair">×</button><div class="barra"><i style="width:${k / l.length * 100}%"></i></div></div>`;
  (function mais() { if (k === l.length) return volta(); umaEscrita(l[k], !S.esc[l[k]], topo, () => { $(".fechar").onclick = volta; }, () => { k++; mais(); }, volta); })();
}
function telaEscrita() {
  const rev = escPendentes(), l = [...rev, ...escNovas(Math.max(0, 6 - rev.length))].slice(0, 6), sei = Object.keys(S.esc).filter(c => ESCREVE[c]);
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 style="margin:0">Escrever à mão</h1></div>
    <p>Você vê a ordem dos traços, escreve por cima e depois de memória. Dias depois, o caractere volta sem modelo.</p>
    ${l.length ? `<button class="prim" id="ir">Treinar <span class="han">${l.join(" ")}</span></button>` : `<section class="cartao"><p>Estude algumas palavras primeiro. Os caracteres delas aparecem aqui.</p></section>`}
    <section class="cartao"><b>Ordem dos traços</b><ul class="regras">${REGRAS.map(r => `<li>${r}</li>`).join("")}</ul></section>
    ${sei.length ? `<h2>Já treinados (${sei.length})</h2><div class="linha quebra">${sei.map(c => `<button class="han hz" data-e="${c}">${c}</button>`).join("")}</div>` : ""}
    <p class="peq suave">Para escrever qualquer outro, abra a palavra na aba Palavras. Se não quiser este treino na sessão do dia, desligue em Ajustes. Desenhos dos traços: <a href="licenca-tracos.txt" target="_blank">Make Me a Hanzi e Arphic</a>.</p>`);
  $(".fechar").onclick = () => vai("inicio");
  const volta = () => vai("escrita");
  if ($("#ir")) $("#ir").onclick = () => treinaEscrita(l, volta);
  tela.onclick = e => { const b = e.target.closest("[data-e]"); if (b) treinaEscrita([b.dataset.e], volta); };
}

/* ---------- situações: frases dentro de um contexto real ---------- */
const SIT = DADOS.situacoes;
const audioSit = (s, i) => `u:${s.id}:${i}`;
const pcSit = s => pctConhecido(s.f.flatMap(x => x.f));
// No máximo uma por dia. Entre as próximas quatro, a que usa mais palavras já vistas.
function sitNova() {
  viraDia();
  if (S.dia.sit || Object.keys(S.cartas).length < 15) return null;
  return SIT.filter(s => !S.sit[s.id]).slice(0, 4).sort((a, b) => pcSit(b) - pcSit(a))[0] || null;
}
const htmlSit = s => `<h1>${esc(s.t)}</h1><p class="sentido" style="font-size:19px">${esc(s.c)}</p>
  <section class="cartao costume"><b>Costume local</b><p>${esc(s.dica)}</p></section>
  <div>${s.f.map((x, i) => `<div class="fala">${botaoSom(audioSit(s, i), "mini")}<div class="cresce">${htmlFrase(x.f, { pin: true })}<div>${esc(x.ft)}</div><div class="suave peq">${esc(x.q)}</div></div></div>`).join("")}</div>`;
function blocoSit(s, topo, ligaTopo, fim) {
  desenha(`${topo()}<p class="suave peq">Situação de hoje</p>${htmlSit(s)}<p class="peq suave">Ouça e repita cada frase em voz alta.</p><button class="prim" id="ok">Praticar agora</button>`, true);
  ligaTopo();
  $("#ok").onclick = () => praticaSit(s, topo, ligaTopo, fim);
}
// Primeiro reconhecer cada frase, depois produzir. As frases voltam no treino de fala dos dias seguintes.
function praticaSit(s, topo, ligaTopo, fim) {
  const fr = s.f.map((x, i) => ({ ...x, a: audioSit(s, i), i })), notas = fr.map(() => 0);
  const fila = [...embaralha(fr).map((x, k) => [x, k % 2 ? "diz" : "ouve"]), ...embaralha(fr).map(x => [x, x.f.length > 2 ? "monta" : "diz"])];
  let n = 0, ok = 0;
  const passo = () => {
    paraSom();
    if (n === fila.length) {
      viraDia();
      const agora = Date.now();
      fr.forEach(x => { S.fala[x.a] = FSRS.revisar(S.fala[x.a] || null, notas[x.i] + 1, agora); });
      if (!S.sit[s.id]) S.dia.sit = 1;
      S.sit[s.id] = S.ult.sit = agora;
      registra(ok >= n / 2 ? 3 : 1);
      return fim(ok, n);
    }
    const [x, tipo] = fila[n];
    const fecha = certo => {
      n++; if (certo) { ok++; notas[x.i]++; }
      $("#area").innerHTML = `<section class="resultado ${certo ? "bom" : "mau"}"><h3>${certo ? "Certo!" : "Ainda não."}</h3><div class="linha"><div class="cresce">${htmlFrase(x.f, { pin: true })}<div class="suave peq">${esc(x.ft)} ${esc(x.q)}</div></div>${botaoSom(x.a, "mini")}</div><button class="prim" style="margin-top:12px" id="seg">Continuar</button></section>`;
      $("#seg").onclick = passo; $("#seg").focus({ preventScroll: true }); $("#area").scrollIntoView({ block: "end" });
      segueSozinho(toca(x.a), certo);
    };
    if (tipo === "monta") return montaFrase(x, topo, ligaTopo, fecha);
    const ops = embaralha(fr), diz = tipo === "diz";
    desenha(`${topo()}<div class="pergunta"><p class="peq suave">${esc(s.t)}</p>${diz ? `<p class="suave">${esc(x.q)}</p><p class="sentido">Como dizer: <b>${esc(x.ft)}</b></p>` : `<p class="suave">O que a pessoa disse?</p><div>${botaoSom(x.a, "grande")}</div><div style="margin-top:12px">${botaoLento(x.a)}</div>`}</div>
      <div class="opcoes">${ops.map((o, k) => `<button data-y="${k}" ${diz ? 'class="han" style="font-size:20px"' : ""}>${diz ? o.f.map(t => t[0] + t[2]).join("") : esc(o.ft)}</button>`).join("")}</div><div id="area"></div>`, true);
    ligaTopo();
    if (!diz) toca(x.a);
    $(".opcoes").onclick = e => {
      const b = e.target.closest("[data-y]"); if (!b || b.disabled) return;
      tela.querySelectorAll("[data-y]").forEach((y, k) => { y.disabled = true; if (ops[k] === x) y.classList.add("certa"); else if (y === b) y.classList.add("errada"); });
      fecha(ops[+b.dataset.y] === x);
    };
    tecla = e => { const b = tela.querySelectorAll("[data-y]")[+e.key - 1]; if (b && !b.disabled) b.click(); };
  };
  passo();
}
// Encenação: o app faz a outra pessoa, e você diz a sua parte antes de ouvi-la.
function encena(s, volta) {
  const d = DADOS.dialogos[s.d];
  let j = 0;
  const passo = () => {
    paraSom();
    if (j === d.l.length) {
      desenha(`<div class="pergunta"><h1>Cena completa!</h1><p class="suave">Repita outro dia, tentando depender menos do modelo.</p></div><button class="prim" id="ok">Voltar</button><button class="largo" id="de">Encenar de novo</button>`, true);
      $("#ok").onclick = volta; $("#de").onclick = () => encena(s, volta); return;
    }
    const l = d.l[j], a = `d:${s.d}:${j}`, eu = l.q === s.eu;
    const mostra = () => `${htmlFrase(l.f, { meio: true })}<p class="suave">${esc(l.ft)}</p><div class="linha" style="justify-content:center">${botaoSom(a)}${botaoLento(a)}</div>`;
    desenha(`<div class="topo"><button class="fechar" aria-label="Sair">×</button><div class="barra"><i style="width:${j / d.l.length * 100}%"></i></div></div>
      <div class="pergunta"><p class="peq suave">${esc(s.t)}</p><p class="sentido"><b>${eu ? "Sua vez. Diga em chinês:" : "A outra pessoa diz:"}</b></p><div id="cen">${eu ? `<p class="sentido">${esc(l.ft)}</p>` : mostra()}</div></div>
      <button class="prim" id="seg">${eu ? "Já disse, quero ouvir" : "Continuar"}</button>`, true);
    $(".fechar").onclick = volta;
    const segue = () => { j++; passo(); };
    if (!eu) { toca(a); $("#seg").onclick = segue; return; }
    $("#seg").onclick = () => { $("#cen").innerHTML = mostra(); $("#seg").textContent = "Continuar"; $("#seg").onclick = segue; toca(a); };
  };
  passo();
}
function abreSit(s) {
  const volta = () => vai("frases"), aqui = () => abreSit(s);
  desenha(`<button class="fechar" aria-label="Voltar">‹</button>${htmlSit(s)}<button class="prim" id="pra" style="margin-top:16px">Praticar as frases</button><button class="largo" id="cena">${I.mic}Encenar o diálogo</button><button class="largo" id="dia">Ouvir o diálogo: ${esc(DADOS.dialogos[s.d].t)}</button>`);
  $(".fechar").onclick = volta;
  $("#cena").onclick = () => encena(s, aqui); $("#dia").onclick = () => abreDialogo(s.d);
  $("#pra").onclick = () => praticaSit(s, () => `<div class="topo"><button class="fechar" aria-label="Sair do exercício">×</button><b class="cresce">${esc(s.t)}</b></div>`, () => { $(".fechar").onclick = aqui; }, (ok, n) => { aqui(); avisa(`${ok} de ${n} certas`); });
}

/* ---------- sessão de estudo ---------- */
function sessao(pl) {
  paraSom();
  const rev = pl.rev, novas = escolheNovas(pl.novas);
  // Intercala: uma palavra nova a cada duas ou três revisões.
  const fila = [], r = embaralha(rev), a = [...novas];
  const ritmo = a.length ? Math.max(2, Math.min(4, Math.floor(r.length / a.length))) : 0;
  while (r.length || a.length) {
    if (a.length) fila.push({ p: a.shift(), tipo: "nova" });
    for (let k = 0; k < ritmo || (!a.length && r.length); k++) { if (!r.length) break; fila.push({ p: r.shift(), tipo: "rev" }); }
  }
  // Gramática e tons entram no meio, espalhados: alternar tipos de tarefa ajuda a reter.
  const poe = (it, pos) => fila.splice(Math.min(pos, fila.length), 0, it);
  if (pl.gnova) poe({ g: pl.gnova, tipo: "gnova" }, 6);
  pl.grev.forEach((g, k) => poe({ g, tipo: "grev" }, 3 + k * 6));
  for (let k = 0; k < pl.tons; k += 4) poe({ tipo: "tons", n: Math.min(4, pl.tons - k) }, k ? Math.ceil(fila.length * .6) : 0);
  if (pl.sit) poe({ s: pl.sit, tipo: "sit" }, Math.ceil(fila.length * .5));
  pl.erev.forEach((c, k) => poe({ c, tipo: "esc" }, 4 + k * 5));
  // Escrever vem depois de conhecer as palavras do dia.
  pl.enova.forEach((c, k) => poe({ c, tipo: "esc", nova: true }, Math.ceil(fila.length * (.45 + .25 * k))));
  if (pl.cnova) poe({ f: pl.cnova, tipo: "cnova" }, Math.ceil(fila.length * .4));
  pl.crev.forEach((f, k) => poe({ f, tipo: "crev" }, 5 + k * 6));
  // A fala vem depois da metade, quando as palavras do dia já foram vistas.
  pl.fala.forEach((x, k) => poe({ x, tipo: "fala" }, Math.ceil(fila.length * (.55 + .4 * k / pl.fala.length))));
  if (pl.texto) fila.push({ tipo: "texto", x: pl.texto });
  if (!fila.length) return vai("inicio");
  let feitos = 0, certos = 0, total = 0;
  const aprendidas = novas.length, devolve = (it, pos) => fila.splice(Math.min(pos, fila.length), 0, it);

  function passo() {
    paraSom();
    if (!fila.length) return fim();
    const it = fila.shift();
    if (it.tipo === "texto") {
      // Palavras erradas há pouco ainda estão na fila: o texto fica sempre por último.
      if (fila.length) { fila.push(it); return passo(); }
      return abreDialogo(it.x.i, () => { feitos++; passo(); });
    }
    if (it.tipo === "tons") {
      let k = 0;
      const mais = () => k++ < it.n ? umTom(pl.duplo, topo, ligaTopo, ok => { total++; if (ok) certos++; }, mais) : (feitos++, passo());
      return mais();
    }
    if (it.tipo === "fala") return umaFala(it.x, topo, ligaTopo, () => { feitos++; passo(); }, () => {
      // Sem poder falar agora: tira a fala do resto do dia.
      S.dia.fala = 99; salva();
      for (let k = fila.length; k--;) if (fila[k].tipo === "fala") fila.splice(k, 1);
      passo();
    });
    if (it.c) return umaEscrita(it.c, it.nova, topo, ligaTopo, () => { feitos++; passo(); }, () => {
      S.dia.semesc = 1; salva();
      for (let k = fila.length; k--;) if (fila[k].tipo === "esc") fila.splice(k, 1);
      passo();
    });
    if (it.s) return blocoSit(it.s, topo, ligaTopo, (ok, n) => { feitos++; certos += ok; total += n; passo(); });
    if (it.f) return blocoComp(it.f, it.tipo === "cnova", topo, ligaTopo, (ok, n) => { feitos++; certos += ok; total += n; passo(); });
    if (it.g) return blocoGram(it.g, it.tipo === "gnova", topo, ligaTopo, (ok, n) => { feitos++; certos += ok; total += n; passo(); });
    if (it.tipo === "nova") return apresenta(it);
    exercicio(it);
  }
  const topo = () => `<div class="topo"><button class="fechar" aria-label="Sair da sessão">×</button><div class="barra" role="progressbar" aria-label="Progresso da sessão"><i style="width:${feitos / (feitos + fila.length + 1) * 100}%"></i></div></div>`;
  const ligaTopo = () => { $(".fechar").onclick = () => vai("inicio"); };

  function apresenta(it) {
    const p = it.p;
    desenha(`${topo()}
      <div class="pergunta"><p class="suave peq">Palavra nova</p>
        <div class="gigante han ${p.h.length > 3 ? "longo" : ""}">${p.h}</div><div class="pin">${pinyin(p.p)}</div>${curvasTom(p.p)}<div class="sentido">${esc(p.pt)}</div>
        <div class="linha" style="justify-content:center;margin:8px 0 16px">${botaoSom(audioPalavra(p.h, "x"))}${botaoLento(audioPalavra(p.h, "y"))}<button id="grava">${I.mic}Comparar</button></div>
        <div class="cartao">${htmlFrase(p.f, { pin: true, alvo: p.h, meio: true })}<p class="suave">${esc(p.ft)}</p>${botaoSom("f:" + p.h, "mini", "Ouvir a frase")}</div>
        ${pistas(p.h)}${p.d ? `<p class="dica">${esc(p.d)}</p>` : ""}
        <p class="peq suave">Ouça e repita em voz alta antes de seguir.</p>
      </div>
      <button class="prim" id="ok">Entendi</button><button class="link largo" id="jasei">Já sei esta muito bem</button>`, true);
    ligaTopo();
    toca(audioPalavra(p.h, "x"));
    $("#grava").onclick = () => comparaFala(audioPalavra(p.h, "x"), p.h, p.p);
    $("#ok").onclick = () => { devolve({ p, tipo: "ex", forma: "ouvir", etapa: 1 }, 2); feitos++; passo(); };
    $("#jasei").onclick = () => { marcaConhecida(p.h, 21, 14); salva(); feitos++; passo(); };
    tecla = e => { if (e.key === "Enter" && e.target.tagName !== "BUTTON") $("#ok").click(); };
  }

  function escolheForma(p) {
    const n = carta(p.h) ? carta(p.h).n : 0;
    let f = ["ler", "digitar", "lacuna", "ouvirfrase", "montar", "ouvir"][n % 6];
    const fr = melhorFrase(p), conh = pctConhecido(fr.f);
    if (f === "ouvirfrase" && (conh < .85 || fr.f.length < 3)) f = "lacuna";
    if (f === "montar" && (fr.f.length < 3 || fr.f.length > 9 || conh < .99)) f = "lacuna";
    if (f === "lacuna" && (conh < .6 || fr.f.length < 2)) f = p.pt.startsWith("(") ? "ler" : "digitar";
    if (f === "digitar" && p.pt.startsWith("(")) f = "ler";
    return [f, fr];
  }

  function exercicio(it) {
    const p = it.p, [f0, fr] = escolheForma(p), forma = it.forma || f0, t0 = Date.now(), comFrase = /lacuna|montar|ouvirfrase/.test(forma);
    const fx = comFrase ? fr : FRASES[p.i];
    let acabou = false;
    const conclui = (n, msg) => {
      if (acabou) return;
      acabou = true;
      nota(p.h, n, it.repete);
      total++; if (n > 1) certos++;
      feitos++;
      if (n === 1) devolve({ p, tipo: "ex", forma: forma === "digitar" ? "digitar" : null, etapa: it.etapa, repete: true }, 3);
      else if (it.etapa === 1) devolve({ p, tipo: "ex", forma: p.pt.startsWith("(") ? "ler" : "digitar", etapa: 2 }, 5);
      resposta(n, msg);
    };
    const tempo = n => n === 3 && Date.now() - t0 > 20000 ? 2 : n;

    function resposta(n, msg) {
      const r = document.createElement("section");
      r.className = "resultado " + (n === 1 ? "mau" : n === 2 ? "meio" : "bom");
      r.innerHTML = `<h3>${msg || (n === 1 ? "Ainda não. Ela volta daqui a pouco." : n === 2 ? "Certo, mas custou um pouco." : "Certo!")}</h3>
        <div class="linha"><div class="cresce"><span class="han" style="font-size:30px">${p.h}</span> <span class="pin">${pinyin(p.p)}</span><div>${esc(p.pt)}</div></div>${botaoSom(audioPalavra(p.h), "mini")}</div>
        <div class="linha" style="margin-top:10px"><div class="cresce">${htmlFrase(fx.f, { pin: true, alvo: p.h })}<div class="suave peq">${esc(fx.ft)}</div></div>${botaoSom(fx.a, "mini", "Ouvir a frase")}</div>
        ${p.d && n < 3 ? `<p class="dica">${esc(p.d)}</p>` : ""}
        <button class="prim" style="margin-top:14px" id="seg">Continuar</button>`;
      const area = $("#area");
      if (area) area.replaceWith(r); else tela.append(r);
      $("#seg").onclick = passo;
      $("#seg").focus({ preventScroll: true });
      r.scrollIntoView({ block: "end" });
      segueSozinho(toca(comFrase ? fx.a : audioPalavra(p.h)), n === 3);
    }

    function escolha(topoHtml, ops, rotulo, duas) {
      desenha(`${topo()}<div class="pergunta">${topoHtml}</div>
        <div class="opcoes ${duas ? "duas" : ""}">${ops.map(o => `<button data-o="${o.i}">${rotulo(o)}</button>`).join("")}</div>
        <div id="area"><button class="link largo" id="nsei">Não sei</button></div>`, true);
      ligaTopo();
      const marca = i => {
        tela.querySelectorAll("[data-o]").forEach(b => { b.disabled = true; if (+b.dataset.o === p.i) b.classList.add("certa"); else if (+b.dataset.o === i) b.classList.add("errada"); });
        conclui(i === p.i ? tempo(3) : 1);
      };
      $(".opcoes").onclick = e => { const b = e.target.closest("[data-o]"); if (b && !b.disabled) marca(+b.dataset.o); };
      $("#nsei").onclick = () => marca(-1);
      tecla = e => { const b = tela.querySelectorAll("[data-o]")[+e.key - 1]; if (b && !b.disabled) b.click(); };
    }

    if (forma === "ouvir") {
      const a = audioPalavra(p.h);
      escolha(`<p class="suave">O que você ouviu?</p><div>${botaoSom(a, "grande")}</div><div style="margin-top:12px">${botaoLento(a)}</div>`, embaralha([p, ...distratores(p)]), o => esc(o.pt));
      toca(a);
    } else if (forma === "ler") {
      escolha(`<p class="suave">O que significa?</p><div class="gigante han ${p.h.length > 3 ? "longo" : ""}" lang="zh-CN">${p.h}</div>`, embaralha([p, ...distratores(p)]), o => esc(o.pt));
    } else if (forma === "lacuna") {
      const nela = new Set(fr.f.map(t => t[0]));
      const ops = embaralha([p, ...distratores(p, 3, q => !nela.has(q.h))]);
      escolha(`<p class="suave">Complete a frase</p>${htmlFrase(fr.f, { buraco: p.h, meio: true })}<p class="sentido">${esc(fr.ft)}</p>`, ops,
        o => `<span class="han" style="font-size:23px">${o.h}</span>${comPin(o.h) ? `<br><span class="peq">${pinyin(o.p)}</span>` : ""}`, true);
    } else if (forma === "montar") {
      montaFrase(fr, topo, ligaTopo, ok => conclui(ok ? 3 : 1, ok ? "" : `A ordem é: <span class="han">${fr.f.map(t => t[0] + t[2]).join("")}</span>`));
    } else if (forma === "ouvirfrase") {
      const outras = embaralha(FRASES.filter(q => q.ft !== fr.ft && Math.abs(q.f.length - fr.f.length) < 3)).slice(0, 2);
      const falsas = outras.map((q, k) => ({ i: -2 - k, ft: q.ft }));
      escolha(`<p class="suave">O que a pessoa disse?</p><div>${botaoSom(fr.a, "grande")}</div><div style="margin-top:12px">${botaoLento(fr.a)}</div>`, embaralha([{ i: p.i, ft: fr.ft }, ...falsas]), o => esc(o.ft));
      toca(fr.a);
    } else digitar();

    function digitar() {
      const sil = p.p.split(" "), comTom = !/[一不]/.test(p.h);
      desenha(`${topo()}<div class="pergunta"><p class="suave">Diga em voz alta e escreva em pinyin, sem os tons</p>
          <p class="sentido" style="font-size:28px">${esc(p.pt)}</p><p class="suave peq">${p.h.length} ${p.h.length > 1 ? "caracteres" : "caractere"}</p></div>
        <form id="area"><input type="text" class="digita" id="pin" aria-label="Pinyin" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ex.: nihao">
          <button class="prim" style="margin-top:12px">Conferir</button><button type="button" class="link largo" id="nsei">Não sei</button></form>`, true);
      ligaTopo();
      $("#pin").focus();
      $("#nsei").onclick = () => conclui(1);
      $("#area").onsubmit = e => {
        e.preventDefault();
        const v = semTom($("#pin").value);
        if (!v) return;
        if (v !== semTom(p.p)) {
          const outra = P.find(q => q !== p && semTom(q.p) === v && glosas(q).some(g => glosas(p).includes(g)));
          if (outra) { avisa(`${outra.h} também serve, mas procuro outra palavra.`); $("#pin").select(); return; }
          return conclui(1, `Você escreveu "${esc($("#pin").value.trim())}". Ela volta daqui a pouco.`);
        }
        if (!comTom) return conclui(tempo(3));
        perguntaTons(sil);
      };
    }
    function perguntaTons(sil) {
      const resp = [];
      const pinta = () => {
        $("#area").innerHTML = `<p class="centro">Certo! Agora os tons:</p><p class="centro pin">${sil.map((s, k) => k < resp.length ? `<span class="t${resp[k]}">${esc(semTom(s))}${resp[k] === 5 ? "·" : resp[k]}</span>` : k === resp.length ? `<u>${esc(semTom(s))}</u>` : esc(semTom(s))).join(" ")}</p>
          <div class="opcoes" style="grid-template-columns:repeat(5,1fr)">${[["ā", "1"], ["á", "2"], ["ǎ", "3"], ["à", "4"], ["a", "leve"]].map(([m, n], k) => `<button type="button" data-t="${k + 1}" style="padding:4px" class="t${k + 1}" aria-label="${k < 4 ? "Tom " + n : "Tom neutro"}"><b style="font-size:24px;line-height:1">${m}</b><br><span class="peq">${n}</span></button>`).join("")}</div>`;
      };
      pinta();
      $("#area").onsubmit = e => e.preventDefault();
      $("#area").onclick = e => {
        const b = e.target.closest("[data-t]");
        if (!b || acabou) return;
        resp.push(+b.dataset.t);
        if (resp.length < sil.length) return pinta();
        const ok = sil.every((s, k) => tom(s) === resp[k]);
        conclui(ok ? 3 : 2, ok ? "" : "Letras certas, tom errado. Ouça de novo:");
      };
      tecla = e => { const b = document.querySelector(`[data-t="${e.key}"]`); if (b) b.click(); };
    }
  }

  function fim() {
    const outro = plano();
    const pc = total ? Math.round(certos / total * 100) : 100;
    desenha(`<header class="heroi alto">${cena(P.filter(p => carta(p.h)).length / P.length, 9, "noite")}</header><div class="pergunta"><h1>Sessão concluída</h1>
      <p class="sentido"><b class="placar"><span data-conta="${pc}">${pc}</span>%</b><br>de acerto em ${total} ${total === 1 ? "resposta" : "respostas"}</p>
      <p class="suave">${aprendidas ? `${aprendidas} ${aprendidas > 1 ? "palavras novas" : "palavra nova"} hoje. ` : ""}O próximo encontro com cada uma já está marcado.</p></div>
      <button class="prim" id="ok">Voltar ao início</button>${outro.vazio ? "" : `<button class="largo" id="mais">Continuar estudando (${outro.min} min)</button>`}`, true);
    $("#ok").onclick = () => vai("inicio");
    if ($("#mais")) $("#mais").onclick = () => sessao(outro);
  }
  passo();
}

/* ---------- detalhe da palavra ---------- */
// Outras palavras do curso com o mesmo caractere: ajuda a ver o padrão (电话, 电脑, 电视).
function familia(h) {
  return [...new Set(h)].filter(c => !"一不儿子们".includes(c)).map(c => {
    const ps = P.filter(q => q.h !== h && q.h.includes(c)).sort((a, b) => vistas(b.h) - vistas(a.h) || a.i - b.i).slice(0, 5);
    return ps.length ? `<p class="peq suave" style="margin-bottom:2px">Também com <span class="han">${c}</span></p><div class="linha quebra" style="gap:6px">${ps.map(q => `<button data-pal="${q.h}" style="padding:6px 10px;min-height:44px"><span class="han">${q.h}</span> <span class="peq suave">${esc(q.pt.split(/[;,(]/)[0].trim() || q.pt)}</span></button>`).join("")}</div>` : "";
  }).join("");
}
function detalhe(h) {
  const p = MAPA.get(h), c = carta(h), d = $("#detalhe");
  const est = estado(h);
  d.innerHTML = `<div class="linha entre"><span class="peq suave">${p.n ? "HSK " + p.n : "Vida na China"} · ${NOME[est]}</span><button class="fechar" aria-label="Fechar">×</button></div>
    <div class="centro"><div class="gigante han ${h.length > 3 ? "longo" : ""}">${h}</div><div class="pin">${pinyin(p.p)}</div>${curvasTom(p.p)}<div class="sentido">${esc(p.pt)}</div>
    <div class="linha quebra" style="justify-content:center">${AUDIO.i[`p:${h}:x`] ? botaoSom(`p:${h}:x`, "", "Voz 1") + botaoSom(`p:${h}:y`, "", "Voz 2") : ""}${botaoLento(audioPalavra(h, "x"))}<button id="cmp">${I.mic}Comparar</button></div></div>
    <div class="cartao linha"><div class="cresce">${htmlFrase(p.f, { pin: true, alvo: h })}<div class="suave peq">${esc(p.ft)}</div></div>${botaoSom("f:" + h, "mini", "Ouvir a frase")}</div>
    ${p.d ? `<p class="dica">${esc(p.d)}</p>` : ""}
    ${[...new Set(h)].some(c => ESCREVE[c]) ? `<div class="linha quebra"><span class="peq suave">Escrever à mão</span>${[...new Set(h)].filter(c => ESCREVE[c]).map(c => `<button class="han hz" data-e="${c}">${c}</button>`).join("")}</div>` : ""}
    ${pistas(h, true)}${familia(h)}
    ${c ? `<p class="peq suave">Próxima revisão: ${new Date(c.vence).toLocaleDateString("pt-BR")}. Chance de lembrar agora: ${Math.round(FSRS.lembranca(c, Date.now()) * 100)}%.</p>` : ""}
    <div class="linha" style="margin-top:14px">${est !== "sei" ? `<button class="cresce" id="sei">Já sei</button>` : ""}${c ? `<button class="cresce" id="nao">Quero reaprender</button>` : ""}</div>`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  d.querySelector(".fechar").onclick = () => d.close();
  d.querySelector("#cmp").onclick = () => comparaFala(audioPalavra(h, "x"), h, p.p);
  // No meio de uma sessão, mostra só a ordem dos traços, sem sair do exercício.
  d.querySelectorAll("[data-e]").forEach(b => { b.onclick = () => {
    if (!tela.classList.contains("cheia")) { const volta = abaAtual; d.close(); return treinaEscrita([b.dataset.e], () => vai(volta)); }
    carregaTracos().then(t => { const x = document.createElement("div"); b.parentNode.after(x); b.disabled = true; quadro(x, t[b.dataset.e]).mostra(); }, () => avisa("Os traços ainda não foram baixados."));
  }; });
  const muda = f => () => { f(); salva(); d.close(); if (abaAtual === "palavras" && !tela.classList.contains("cheia")) listaPalavras(); };
  if (d.querySelector("#sei")) d.querySelector("#sei").onclick = muda(() => marcaConhecida(h, 21, 14));
  if (d.querySelector("#nao")) d.querySelector("#nao").onclick = muda(() => { delete S.cartas[h]; });
}
$("#detalhe").addEventListener("click", e => { if (e.target.id === "detalhe") e.target.close(); });
$("#detalhe").addEventListener("close", () => { if (pararGravacao) pararGravacao(); });

/* ---------- comparar a fala: curva de tom da pessoa e da voz nativa ---------- */
let pararGravacao = null, ctxAudio = null;
const contexto = () => ctxAudio || (ctxAudio = new (window.AudioContext || window.webkitAudioContext)());
// Frequência da voz ao longo do tempo, por autocorrelação normalizada. Devolve semitons em torno da média.
function curvaTom(buf) {
  const taxa = buf.sampleRate, fator = Math.max(1, Math.floor(taxa / 11000)), bruto = buf.getChannelData(0), sr = taxa / fator;
  const x = new Float32Array(Math.floor(bruto.length / fator));
  for (let i = 0; i < x.length; i++) { let s = 0; for (let k = 0; k < fator; k++) s += bruto[i * fator + k]; x[i] = s / fator; }
  const jan = Math.floor(sr * .04), salto = Math.floor(sr * .01), lmin = Math.floor(sr / 450), lmax = Math.floor(sr / 70), q = [];
  let pico = 0;
  for (let i = 0; i + jan + lmax < x.length; i += salto) {
    let e = 0; for (let k = 0; k < jan; k++) e += x[i + k] ** 2;
    pico = Math.max(pico, e); q.push({ i, e });
  }
  const pts = q.map(({ i, e }, n) => {
    if (e < pico * .02) return null;
    const cs = [];
    let max = 0;
    for (let l = lmin; l <= lmax; l++) {
      let s = 0, e2 = 0;
      for (let k = 0; k < jan; k++) { s += x[i + k] * x[i + k + l]; e2 += x[i + k + l] ** 2; }
      const c = s / Math.sqrt(e * e2 + 1e-12); cs.push(c); if (c > max) max = c;
    }
    if (max < .6) return null;
    // O primeiro pico forte evita confundir a voz com a oitava de baixo.
    let m = cs.findIndex((c, j) => c > max * .9 && c >= (cs[j - 1] ?? -1) && c >= (cs[j + 1] ?? -1));
    return { t: n, f: 12 * Math.log2(sr / (m + lmin)) };
  }).filter(Boolean);
  if (pts.length < 5) return [];
  const med = pts.map(p => p.f).sort((a, b) => a - b)[pts.length >> 1];
  const bons = pts.filter(p => Math.abs(p.f - med) < 11);
  const t0 = bons[0].t, dur = Math.max(1, bons[bons.length - 1].t - t0);
  return bons.map(p => ({ x: (p.t - t0) / dur, y: p.f - med, t: p.t }));
}
function tracos(pts, cor, larg) {
  if (!pts.length) return "";
  const amp = 9, X = x => 10 + x * 300, Y = y => 65 - Math.max(-amp, Math.min(amp, y)) / amp * 55;
  let d = "", ant = null;
  for (const p of pts) { d += `${ant && p.t - ant.t < 5 && Math.abs(p.y - ant.y) < 5 ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`; ant = p; }
  return `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${larg}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
async function comparaFala(chave, h, py) {
  const d = $("#detalhe");
  paraSom();
  d.innerHTML = `<div class="linha entre"><b>Comparar a sua fala</b><button class="fechar" aria-label="Fechar">×</button></div>
    <div class="centro"><div class="han" style="font-size:${h.length > 4 ? 26 : 44}px">${h}</div><div class="pin">${h.length > 4 ? py.split(" ").map(pinyin).join(" ") : pinyin(py)}</div></div>
    <svg class="curva" viewBox="0 0 320 130" preserveAspectRatio="none" role="img" aria-label="Curva de tom"></svg>
    <p class="peq"><b style="color:var(--verde)">━ voz nativa</b> &nbsp; <b style="color:var(--t1)">━ você</b></p>
    <div class="linha quebra">${botaoSom(chave)}<button id="rec" class="cresce">${I.mic}Gravar</button><button id="eu" disabled>${I.play}Ouvir você</button></div>
    <p class="peq suave">O objetivo é a sua linha ter o mesmo desenho: reta no 1º tom, subindo no 2º, caindo no 4º. O 3º é bem grave, quase reto.${h.length > 4 ? " Em frases, compare a melodia geral e as pausas." : ""} O traço é aproximado, confie também no ouvido. A gravação não sai do aparelho.</p>`;
  if (!d.open) d.showModal();
  d.querySelector(".fechar").onclick = () => d.close();
  const svg = d.querySelector("svg"), rec = d.querySelector("#rec"), eu = d.querySelector("#eu");
  let nativa = "", minha = null, limiteMs = 4000;
  try {
    const som = await contexto().decodeAudioData(await bytes(chave));
    limiteMs = Math.max(4000, som.duration * 2000 + 2000);
    nativa = tracos(curvaTom(som), "var(--verde)", 5);
    svg.innerHTML = nativa;
  } catch (e) { console.warn(e); }
  const meuTocador = new Audio();
  eu.onclick = () => { paraSom(); meuTocador.play(); };
  rec.onclick = async () => {
    if (pararGravacao) return pararGravacao();
    if (!navigator.mediaDevices || !window.MediaRecorder) return avisa("O microfone só funciona com o app publicado em https.");
    let fluxo;
    try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return avisa("Sem acesso ao microfone. Libere nas permissões do navegador."); }
    if (!d.open || !rec.isConnected) return fluxo.getTracks().forEach(t => t.stop());
    paraSom(); contexto().resume();
    const g = new MediaRecorder(fluxo), partes = [];
    g.ondataavailable = e => partes.push(e.data);
    const limite = setTimeout(() => pararGravacao && pararGravacao(), limiteMs);
    pararGravacao = () => { clearTimeout(limite); pararGravacao = null; if (g.state !== "inactive") g.stop(); };
    g.onstop = async () => {
      fluxo.getTracks().forEach(t => t.stop());
      rec.innerHTML = I.mic + "Gravar de novo";
      const blob = new Blob(partes, { type: g.mimeType });
      if (minha) URL.revokeObjectURL(minha);
      meuTocador.src = minha = URL.createObjectURL(blob);
      eu.disabled = false;
      try {
        const c = curvaTom(await contexto().decodeAudioData(await blob.arrayBuffer()));
        svg.innerHTML = nativa + tracos(c, "var(--t1)", 4);
        if (!c.length) avisa("Não captei a voz. Fale mais perto do microfone.");
      } catch (e) { avisa("Não consegui analisar a gravação, mas dá para ouvi-la."); }
    };
    g.start();
    rec.innerHTML = I.para + "Parar";
  };
}

/* ---------- tons ---------- */
const DESENHO = ["", "(ā) alto e reto", "(á) sobe, como em “hã?”", "(ǎ) baixo e grave", "(à) cai, como uma ordem"];
function telaTons() {
  const t = S.tons, tot = k => (t[k] || [0, 0]);
  const pares = [1, 2, 3, 4].map(k => { const [ok, n] = tot(k); return n ? Math.round(ok / n * 100) + "%" : "–"; });
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 style="margin:0">Treino de tons</h1></div>
    <p>Em mandarim o tom muda a palavra: <span class="han">妈</span> mā é mãe, <span class="han">马</span> mǎ é cavalo. Treinar o ouvido agora evita vícios depois.</p>
    <section class="cartao"><ul class="lista">${[1, 2, 3, 4].map(k => `<li class="linha" style="padding:8px 0">${botaoSom(`t:ma${k}:x`, "mini", "Ouvir o tom " + k)}<span class="cresce t${k}"><b>Tom ${k}</b> ${DESENHO[k]}</span><span class="peq suave">${pares[k - 1]}</span></li>`).join("")}</ul>
    <p class="peq suave">A porcentagem é o seu acerto por tom.</p></section>
    <button class="prim" id="um">Uma sílaba: que tom é?</button>
    <button class="largo" id="dois">Duas sílabas, em palavras reais</button>`);
  $(".fechar").onclick = () => vai("inicio");
  $("#um").onclick = () => treinoTons(false);
  $("#dois").onclick = () => treinoTons(true);
}
function treinoTons(duplo) {
  const TOTAL = 20;
  let k = 0, ok = 0;
  const topo = () => `<div class="topo"><button class="fechar" aria-label="Sair">×</button><div class="barra"><i style="width:${k / TOTAL * 100}%"></i></div></div>`;
  (function rodada() {
    if (k < TOTAL) return umTom(duplo, topo, () => { $(".fechar").onclick = () => vai("tons"); }, certo => { k++; if (certo) ok++; }, rodada);
    desenha(`<div class="pergunta"><h1>${ok} de ${TOTAL}</h1><p class="suave">${ok >= 17 ? "Ouvido afiado! Experimente o modo de duas sílabas." : "É normal errar no começo. Poucos minutos por dia já melhoram bastante."}</p></div><button class="prim" id="de">Mais uma rodada</button><button class="largo" id="vo">Voltar</button>`, true);
    $("#de").onclick = () => treinoTons(duplo); $("#vo").onclick = () => vai("tons");
  })();
}
// Um exercício de tom. anotou(certo) vem na resposta, depois() quando a pessoa segue.
function umTom(duplo, topo, ligaTopo, anotou, depois) {
  // Fora: 3º+3º tom, 一 e 不, porque ali o tom falado difere do escrito.
  const duplas = P.filter(p => { const s = p.p.split(" "); return s.length === 2 && AUDIO.i[`p:${p.h}:x`] && !/[一不哪]/.test(p.h) && s.every(x => tom(x) < 5) && !(tom(s[0]) === 3 && tom(s[1]) === 3); });
  const grupos = Object.keys(AUDIO.i).filter(c => /^t:[a-z]+1:/.test(c)).map(c => c.replace("1:", ":"));
  function peso() {
    // Os tons em que a pessoa erra mais aparecem mais.
    const w = [1, 2, 3, 4].map(t => { const [a, n] = S.tons[t] || [0, 0]; return 1.25 - (a + 1) / (n + 2); });
    let r = Math.random() * w.reduce((a, b) => a + b); for (let i = 0; i < 4; i++) if ((r -= w[i]) <= 0) return i + 1; return 4;
  }
  function anota(t, certo) { const x = S.tons[t] || (S.tons[t] = [0, 0]); x[0] = x[0] * .97 + (certo ? 1 : 0); x[1] = x[1] * .97 + 1; salva(); }
    let chave, certo, ops, base, extra;
    if (duplo) {
      const p = sorteia(duplas), s = p.p.split(" "); certo = s.map(tom).join("-");
      chave = `p:${p.h}:${sorteia("xy")}`; base = s.map(semTom).join(" ");
      const todas = []; for (let a = 1; a < 5; a++) for (let b = 1; b < 5; b++) if (!(a === 3 && b === 3) && `${a}-${b}` !== certo) todas.push(`${a}-${b}`);
      // Duas opções mudam só uma sílaba, para o contraste ser fino.
      const perto = embaralha(todas.filter(o => (o[0] === certo[0]) !== (o[2] === certo[2])));
      ops = [certo, ...perto.slice(0, 3)].sort();
      extra = `<span class="han" style="font-size:30px">${p.h}</span> <span class="pin">${pinyin(p.p)}</span> ${esc(p.pt)}`;
    } else {
      const [, b, v] = sorteia(grupos).split(":"), t = peso();
      certo = String(t); chave = `t:${b}${t}:${v}`; base = b; ops = ["1", "2", "3", "4"];
      extra = `<div class="linha quebra">${[1, 2, 3, 4].map(x => `<button class="t${x}" data-som="t:${b}${x}:${v}">${I.som}${poeTom(b, x)}</button>`).join("")}</div><p class="peq suave">Compare os quatro na mesma voz.</p>`;
    }
    const rot = o => o.split("-").map(x => `<span class="t${x} opt"><svg viewBox="0 0 36 34" aria-hidden="true"><path pathLength="1" d="${CURVA[x]}"/></svg><span>${"āáǎà"[x - 1]} <small>${x}</small></span></span>`).join("");
    desenha(`${topo()}
      <div class="pergunta"><p class="suave">${duplo ? "Que combinação de tons você ouve?" : "Que tom você ouve?"}</p><div>${botaoSom(chave, "grande")}</div><p class="pin">${base}</p></div>
      <div class="opcoes duas">${ops.map(o => `<button data-o="${o}" aria-label="Tom ${o}">${rot(o)}</button>`).join("")}</div><div id="area"></div>`, true);
    ligaTopo();
    toca(chave);
    $(".opcoes").onclick = e => {
      const b = e.target.closest("[data-o]"); if (!b || b.disabled) return;
      const r = b.dataset.o, acertou = r === certo;
      S.dia.tons = (S.dia.tons || 0) + 1; anotou(acertou);
      certo.split("-").forEach((t, i) => anota(t, r.split("-")[i] === t));
      tela.querySelectorAll("[data-o]").forEach(x => { x.disabled = true; if (x.dataset.o === certo) x.classList.add("certa"); else if (x === b) x.classList.add("errada"); });
      $("#area").innerHTML = `<section class="resultado ${acertou ? "bom" : "mau"}"><h3>${acertou ? "Isso!" : "Era " + certo.replace("-", " + ") + ". Ouça de novo:"}</h3>${extra}<button class="prim" style="margin-top:12px" id="seg">Continuar</button></section>`;
      $("#seg").onclick = depois; $("#seg").focus({ preventScroll: true }); $("#area").scrollIntoView({ block: "end" });
      segueSozinho(!acertou || duplo ? toca(chave) : null, acertou);
    };
    tecla = e => { const b = tela.querySelectorAll("[data-o]")[+e.key - 1]; if (b) b.click(); };
}

/* ---------- diálogos ---------- */
const textos = () => DADOS.dialogos.map((d, i) => ({ d, i, pc: pctConhecido([...new Map(d.l.flatMap(l => l.f).map(t => [t[0], t])).values()]) }));
// O próximo capítulo da história tem preferência. Senão, o texto não lido com mais palavras conhecidas.
function proximoTexto() {
  const l = textos().filter(x => !S.lidos[x.d.t]), cap = l.filter(x => x.d.cap).sort((x, y) => x.d.cap - y.d.cap)[0];
  return cap && cap.pc >= .8 ? cap : l.filter(x => !x.d.cap && x.pc >= .8).sort((x, y) => y.pc - x.pc)[0];
}
function telaDialogos() {
  // Dos mais fáceis para os mais difíceis, pela posição das palavras no curso.
  const dif = d => { const v = d.l.flatMap(l => l.f).map(t => MAPA.has(t[0]) ? MAPA.get(t[0]).i : 0).sort((a, b) => a - b); return v[Math.floor(v.length * .8)]; };
  const ds = textos().filter(x => !x.d.cap).sort((x, y) => dif(x.d) - dif(y.d)), caps = textos().filter(x => x.d.cap).sort((x, y) => x.d.cap - y.d.cap);
  const item = ({ d, i, pc }) => `<li><button class="item" data-d="${i}"><span class="cresce">${S.lidos[d.t] ? "✓ " : ""}${d.cap ? `${d.cap}. ${esc(d.t.split(": ")[1])}` : esc(d.t)}</span><span class="peq ${pc >= .9 ? "t3" : "suave"}">${Math.round(pc * 100)}% conhecido</span></button></li>`;
  desenha(`<h1>Textos e diálogos</h1><p class="suave">Ouça primeiro sem ler. Rende mais quando você já viu a maior parte das palavras (90% ou mais).</p>
    <h2>História: Ana em Xangai</h2><p class="suave">Uma brasileira se muda para a China. Doze capítulos curtos, para ler em ordem.</p><ul class="lista">${caps.map(item).join("")}</ul>
    <h2>Diálogos e textos curtos</h2><ul class="lista">${ds.map(item).join("")}</ul>
    <section class="cartao"><b>Conversar com uma IA gratuita</b><p class="suave">Copie este pedido e cole no DeepSeek ou no Doubao, que funcionam na China. Ele já diz quais palavras você conhece, para a conversa ficar no seu nível.</p><button class="largo" id="ia">Copiar o pedido</button></section>`);
  tela.onclick = e => { const b = e.target.closest("[data-d]"); if (b) abreDialogo(+b.dataset.d); };
  $("#ia").onclick = async () => {
    const pal = P.filter(p => vistas(p.h)).sort((a, b) => carta(b.h).ult - carta(a.h).ult).slice(0, 200).map(p => p.h);
    const txt = `Você é meu parceiro de conversa em mandarim. Sou brasileiro(a), iniciante, e moro na China. Regras:
1. Escreva em chinês simplificado, uma frase curta por vez, com o pinyin embaixo e sem tradução, a não ser que eu peça.
2. Use quase só estas palavras que já conheço: ${pal.length ? pal.join("、") : "(ainda nenhuma, comece por cumprimentos)"}.
3. A cada resposta, introduza no máximo uma palavra nova e explique em português.
4. Se eu errar, mostre a forma correta em uma linha, em português, e continue a conversa.
5. Simule situações do dia a dia: restaurante, táxi, mercado, vizinhos. Comece agora com uma pergunta simples.`;
    avisa(await copia(txt) ? "Copiado! Agora cole no aplicativo de IA." : "Não consegui copiar neste navegador.");
  };
}
async function copia(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select();
    const ok = document.execCommand("copy"); a.remove(); return ok;
  }
}
function abreDialogo(i, depois) {
  const d = DADOS.dialogos[i];
  let texto = false, trad = false, tocando = false;
  const sit = SIT.find(s => s.d === i), ctx = d.c || sit && sit.c, perg = [[d.q, d.o], ...(d.q2 ? [[d.q2, d.o2]] : [])], resp = new Set();
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 class="cresce" style="margin:0">${esc(d.t)}</h1></div>
    ${ctx ? `<section class="cartao costume"><b>Antes de ouvir</b><p>${esc(ctx)}</p><p class="peq suave">Leia a pergunta no fim da tela e ouça uma vez sem ler.</p></section>` : ""}
    <div class="linha" style="margin:14px 0"><button class="prim cresce" id="tudo">${I.play}Ouvir tudo</button><button id="lento" aria-pressed="false" aria-label="Velocidade lenta">${I.lento}</button></div>
    <div class="filtros"><button id="bt" aria-pressed="false">Mostrar texto</button><button id="bp" aria-pressed="false">Mostrar tradução</button></div>
    <div id="falas"></div>
    ${perg.map(([q, o], k) => `<section class="cartao"><b>${esc(q)}</b><div class="opcoes" style="margin-top:12px">${embaralha(o).map(x => `<button data-r="${k}">${esc(x)}</button>`).join("")}</div></section>`).join("")}
    ${depois ? `<button class="prim" id="conc" disabled>Responda para concluir</button>` : `<button class="largo" id="sombra">${I.mic}Falar junto, frase por frase</button>`}`, !!depois);
  if (!depois) $("#sombra").onclick = () => { tocando = false; treinaFala(d.l.map((l, j) => ({ f: l.f, ft: l.ft, a: `d:${i}:${j}` })), () => abreDialogo(i)); };
  if (depois) $("#conc").onclick = () => { tocando = false; paraSom(); depois(); };
  let vel = 1;
  const pinta = () => {
    $("#falas").innerHTML = d.l.map((l, j) => `<div class="fala">${`<button class="som mini" data-som="d:${i}:${j}" data-vel="${vel}" aria-label="Ouvir a fala">${I.som}</button>`}<div class="cresce">${texto ? htmlFrase(l.f) : `<span class="suave">Fala ${j + 1} (${l.q})</span>`}${trad ? `<div class="suave peq">${esc(l.ft)}</div>` : ""}</div></div>`).join("");
    $("#bt").setAttribute("aria-pressed", texto); $("#bp").setAttribute("aria-pressed", trad); $("#lento").setAttribute("aria-pressed", vel < 1);
  };
  pinta();
  $(".fechar").onclick = () => { tocando = false; vai(depois ? "inicio" : "dialogos"); };
  $("#bt").onclick = () => { texto = !texto; pinta(); };
  $("#bp").onclick = () => { trad = !trad; pinta(); };
  $("#lento").onclick = () => { vel = vel < 1 ? 1 : .75; pinta(); avisa(vel < 1 ? "Velocidade lenta" : "Velocidade normal"); };
  const bt = $("#tudo");
  bt.onclick = async () => {
    if (tocando) { tocando = false; paraSom(); return; }
    tocando = true; bt.innerHTML = I.para + "Parar";
    for (let j = 0; j < d.l.length && tocando && bt.isConnected; j++) {
      const meu = pedido + 1;
      const linha = $("#falas").children[j];
      if (linha && !calmo()) linha.scrollIntoView({ block: "nearest", behavior: "smooth" });
      await toca(`d:${i}:${j}`, vel);
      if (pedido !== meu) break; // outro som foi tocado no meio
      await new Promise(r => setTimeout(r, 350));
    }
    tocando = false; bt.innerHTML = I.play + "Ouvir tudo";
  };
  tela.onclick = e => {
    const b = e.target.closest("[data-r]"); if (!b) return;
    const k = +b.dataset.r, certo = b.textContent === perg[k][1][0];
    b.classList.add(certo ? "certa" : "errada");
    if (!certo || resp.has(k)) return;
    resp.add(k);
    if (resp.size < perg.length) return;
    S.lidos[d.t] = 1; S.ult.texto = Date.now(); salva(); texto = true; pinta();
    if (depois) { $("#conc").disabled = false; $("#conc").textContent = "Concluir"; }
    avisa("Isso! Agora leia o texto e toque nas palavras novas.");
    $("#falas").scrollIntoView({ block: "start", behavior: calmo() ? "auto" : "smooth" });
  };
}

/* ---------- frases para mostrar ---------- */
let verFrases = "sit";
function telaFrases() {
  const cats = [...new Set(DADOS.frases.map(f => f.c))];
  desenha(`<h1>Frases</h1><div class="filtros"><button data-v="sit" aria-pressed="${verFrases === "sit"}">Aprender por situação</button><button data-v="mostra" aria-pressed="${verFrases === "mostra"}">Mostrar a alguém</button></div>
    ${verFrases === "sit" ? `<p class="suave">Cada situação tem o contexto, um costume local, quatro frases e um diálogo para encenar.</p><ul class="lista">${SIT.map((s, i) => `<li><button class="item" data-s="${i}"><span class="cresce">${S.sit[s.id] ? "✓ " : ""}${esc(s.t)}<br><span class="peq suave">${esc(s.c)}</span></span></button></li>`).join("")}</ul>`
    : `<p class="suave">Para usar hoje mesmo. Toque na frase para mostrar em letras grandes. Emergências na China: polícia 110, ambulância 120, bombeiros 119.</p>
    ${cats.map(c => `<h2>${esc(c)}</h2><ul class="lista">${DADOS.frases.map((f, i) => f.c !== c ? "" : `<li class="linha"><button class="item cresce" data-f="${i}"><span><b>${esc(f.pt)}</b><br><span class="han" style="font-size:20px">${f.h}</span><br><span class="peq suave">${esc(f.p)}</span></span></button>${botaoSom("s:" + i, "mini")}</li>`).join("")}</ul>`).join("")}`}`);
  tela.onclick = e => {
    const v = e.target.closest("[data-v]"); if (v) { verFrases = v.dataset.v; return telaFrases(); }
    const sit = e.target.closest("[data-s]"); if (sit) return abreSit(SIT[+sit.dataset.s]);
    const b = e.target.closest("[data-f]"); if (!b) return;
    const f = DADOS.frases[+b.dataset.f], d = $("#detalhe");
    d.innerHTML = `<div class="linha entre"><span class="suave">${esc(f.pt)}</span><button class="fechar" aria-label="Fechar">×</button></div><div class="han centro" style="font-size:${f.h.length > 10 ? 44 : 58}px;line-height:1.3;margin:24px 0">${f.h}</div><p class="centro pin">${esc(f.p)}</p><div class="linha" style="justify-content:center">${botaoSom("s:" + b.dataset.f)}${botaoLento("s:" + b.dataset.f)}</div>`;
    d.showModal(); d.querySelector(".fechar").onclick = () => d.close();
  };
}

/* ---------- vocabulário ---------- */
let filtro = "todas", busca = "";
function telaPalavras() {
  desenha(`<h1>Palavras</h1><input type="search" id="bus" placeholder="Buscar em português, pinyin ou chinês" aria-label="Buscar palavra" value="${esc(busca)}">
    <div class="filtros" id="fil"></div><div id="lis"></div>`);
  $("#bus").oninput = e => { busca = e.target.value; listaPalavras(); };
  $("#fil").onclick = e => { const b = e.target.closest("[data-x]"); if (b) { filtro = b.dataset.x; listaPalavras(); } };
  listaPalavras();
}
function listaPalavras() {
  const n = { todas: P.length, sei: 0, apr: 0, nova: 0 };
  P.forEach(p => n[estado(p.h)]++);
  $("#fil").innerHTML = Object.entries({ todas: "Todas", ...NOME }).sort((a, b) => ["todas", "sei", "apr", "nova"].indexOf(a[0]) - ["todas", "sei", "apr", "nova"].indexOf(b[0])).map(([k, r]) => `<button data-x="${k}" aria-pressed="${filtro === k}">${r} ${n[k]}</button>`).join("");
  const limpa = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const b = limpa(busca.trim()), bp = semTom(busca);
  const ps = P.filter(p => (filtro === "todas" || estado(p.h) === filtro) && (!b || p.h.includes(busca.trim()) || limpa(p.pt).includes(b) || (bp && semTom(p.p).startsWith(bp))));
  let u = -1;
  $("#lis").innerHTML = ps.length ? ps.map(p => {
    const cab = p.u !== u ? `${u >= 0 ? "</ul>" : ""}<h2>${esc(DADOS.unidades[u = p.u])}</h2><ul class="lista">` : "";
    const e = estado(p.h);
    return `${cab}<li><button class="item" data-pal="${p.h}"><span class="han">${p.h}</span><span class="cresce"><span class="peq">${pinyin(p.p)}</span><br>${esc(p.pt)}</span><span class="ponto ${e}" title="${NOME[e]}"></span></button></li>`;
  }).join("") + "</ul>" : `<p class="suave">Nenhuma palavra aqui.</p>`;
}

/* ---------- ajustes ---------- */
function telaAjustes() {
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 style="margin:0">Ajustes</h1></div>
    <section class="cartao"><label for="nov"><b>Palavras novas por dia</b></label>
      <p class="peq suave">Cada palavra nova gera várias revisões nas semanas seguintes. No automático, o app equilibra novidade e revisão dentro do tempo que você escolher.</p>
      <select id="nov">${[0, 3, 5, 10, 15, 20, 30].map(n => `<option value="${n}" ${n === S.cfg.novas ? "selected" : ""}>${n || "Automático (conforme o tempo do dia)"}</option>`).join("")}</select>
      <p><label for="cp"><b>Pinyin nas frases</b></label></p><select id="cp">${[["auto", "Só nas palavras que ainda não sei"], ["sim", "Sempre"], ["nao", "Nunca"]].map(([v, t]) => `<option value="${v}" ${v === S.cfg.pin ? "selected" : ""}>${t}</option>`).join("")}</select>
      <p><label class="linha" style="min-height:44px"><input type="checkbox" id="ce" ${S.cfg.esc ? "checked" : ""} style="width:22px;height:22px"> Escrever à mão na sessão do dia</label></p>
      <p><label class="linha" style="min-height:44px"><input type="checkbox" id="ca" ${S.cfg.auto ? "checked" : ""} style="width:22px;height:22px"> Seguir sozinho quando eu acertar</label></p></section>
    <section class="cartao"><b>Backup</b><p class="peq suave">O progresso fica só neste aparelho. Guarde uma cópia de vez em quando e use-a para trocar de celular.</p>
      <button class="largo" id="exp">Salvar uma cópia</button><button class="largo" id="imp">Restaurar uma cópia</button><input type="file" id="arq" accept=".json,application/json,text/plain" hidden></section>
    <section class="cartao"><b>Nivelamento</b><p class="peq suave">Pode refazer quando quiser. O que você já estudou não se perde.</p><button class="largo" id="niv">Fazer o teste</button></section>
    <p class="peq suave" id="baixa">${textoDownload()}</p>
    <button class="link" id="cie">Por que o app funciona assim</button><br><button class="link" id="zer" style="color:var(--erro)">Apagar todo o progresso</button>`);
  $(".fechar").onclick = () => vai("inicio");
  $("#nov").onchange = e => { S.cfg.novas = +e.target.value; salva(); avisa("Salvo"); };
  $("#cp").onchange = e => { S.cfg.pin = e.target.value; salva(); };
  $("#ce").onchange = e => { S.cfg.esc = e.target.checked; salva(); };
  $("#ca").onchange = e => { S.cfg.auto = e.target.checked; salva(); };
  $("#niv").onclick = nivelamento;
  $("#cie").onclick = () => vai("ciencia");
  $("#zer").onclick = () => { if (confirm("Apagar todo o progresso deste aparelho? Isso não pode ser desfeito.")) { S = vazio(); salva(); vai("inicio"); } };
  $("#exp").onclick = async () => {
    const f = new File([JSON.stringify(S)], `mandarim-backup-${hoje()}.json`, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  };
  $("#imp").onclick = () => $("#arq").click();
  $("#arq").onchange = async e => {
    try {
      const x = JSON.parse(await e.target.files[0].text());
      const ok = x && x.v === 1 && x.cartas && Object.values(x.cartas).every(c => c.s > 0 && c.d >= 1 && c.ult > 0 && c.vence > 0);
      if (!ok) throw Error("formato");
      if (!confirm(`Trocar o progresso deste aparelho pelo da cópia (${Object.keys(x.cartas).length} palavras)?`)) return;
      S = completa(x); salva(); avisa("Cópia restaurada"); vai("inicio");
    } catch (err) { avisa("Este arquivo não parece ser um backup do app."); }
  };
}
function telaCiencia() {
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 style="margin:0">Por que assim</h1></div>
    <h2>Revisão espaçada</h2><p>Rever pouco antes de esquecer rende muito mais que repetir em bloco. O app usa o FSRS-6, um modelo aberto que estima a sua memória para cada palavra e marca a revisão para quando a chance de lembrar cai a 90%.</p>
    <h2>Estudo recomendado</h2><p>O botão da tela inicial escolhe por você, nesta ordem: primeiro o que está perto de ser esquecido, depois palavras novas, tons, fala e escrita. Gramática, situações, textos e partes dos caracteres se revezam, para caber no seu tempo. Se o seu acerto cair, ele diminui as palavras novas. Se um tom for mais difícil para você, ele aparece mais. Os tipos de tarefa vêm misturados, porque alternar costuma ajudar a reter, embora em idiomas os estudos ainda divirjam. Os limites exatos (como 78% de acerto) são escolhas nossas, inspiradas nos estudos.</p>
    <h2>Lembrar em vez de reler</h2><p>Tentar lembrar, mesmo errando, fixa mais do que reler. Por isso quase toda tela é uma pergunta, e os tipos se alternam: ouvir, ler, escrever o som, completar e montar frases.</p>
    <h2>Gramática explicada e praticada</h2><p>Em adultos, explicar a regra de forma direta e praticar em seguida costuma render mais do que só ser exposto à língua. Cada lição é curta, compara com o português, mostra o erro típico de brasileiros e volta em revisões espaçadas.</p>
    <h2>Falar junto</h2><p>Repetir junto com o áudio (shadowing) melhora o ritmo, a fluência e o quanto os outros entendem você, segundo uma revisão de 44 estudos. Para sons isolados, o resultado ainda não é claro. Por isso o treino também pede a frase de memória dias depois, e há o treino de tons à parte.</p>
    <h2>Escrever à mão</h2><p>Em um estudo com adultos aprendendo chinês, escrever à mão melhorou o reconhecimento dos caracteres e a ligação com o sentido, e digitar em pinyin melhorou a ligação com o som. Por isso o app usa os dois. Como escrever toma tempo, são poucos caracteres por dia, começando pelos simples e frequentes.</p>
    <h2>Frases em situações</h2><p>Aprender frases inteiras dá algo pronto para dizer. Estudos de ensino de expressões mostram ganho, mas ainda são poucos os que medem a fluência na fala. As frases voltam em dias espaçados, e você tenta dizê-las antes de ouvir.</p>
    <h2>Histórias com ajuda</h2><p>Numa análise de vários estudos, quem lia com a tradução das palavras à mão aprendeu cerca de 45% delas, contra 27% sem essa ajuda. Por isso, basta tocar em uma palavra. Parte das palavras novas do dia vem do próximo capítulo da história, para você reencontrá-las em contexto. O app prefere textos novos, porque reler o mesmo ajudou só no curto prazo em um estudo.</p>
    <h2>Pinyin que some</h2><p>O pinyin aparece só nas palavras que você ainda não firmou. É uma escolha nossa, para dar prática de leitura dos caracteres: não achamos estudo que teste bem essa retirada gradual. Dá para mudar em Ajustes.</p>
    <h2>Partes dos caracteres</h2><p>Em um estudo com iniciantes, aprender juntos os caracteres que dividem uma parte ajudou a lembrar deles e a usar a pista em outros. A ajuda é menor quando a parte não combina com o sentido, então o app só mostra casos em que a pista funciona, e testa com um caractere que você nunca viu.</p>
    <h2>Tons</h2><p>O treino de ouvido com correção imediata melhora a percepção dos tons em adultos. Usar várias vozes é comum nesses estudos, mas a vantagem sobre uma voz só ainda é discutida.</p>
    <h2>Frases que dá para entender</h2><p>O app prefere frases com palavras que você já viu e mostra quanto de cada diálogo você conhece.</p>
    <h2>O que ele não faz</h2><p>Nenhum app substitui conversar. Use as frases na rua, erre e volte. É aí que o estudo vira fala.</p>
    <p class="peq suave">Limites: as vozes são sintéticas, as palavras seguem uma ordem de utilidade escolhida à mão e os textos ainda não foram revisados por um falante nativo.</p>`);
  $(".fechar").onclick = () => vai("ajustes");
}

/* ---------- partida ---------- */
if ("serviceWorker" in navigator && window.isSecureContext) {
  const tinha = navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch(console.warn);
  // Versão nova pronta: recarrega, mas nunca no meio de um exercício.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!tinha) return;
    const tenta = () => tela.classList.contains("cheia") ? setTimeout(tenta, 5000) : location.reload();
    tenta();
  });
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
document.addEventListener("visibilitychange", () => { if (!document.hidden && abaAtual === "inicio" && !tela.classList.contains("cheia")) vai("inicio"); });
baixaAudio();
vai("inicio");
