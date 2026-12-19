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
let tAviso;
function avisa(t) { const a = $("#aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove("ver"), 3200); }

/* ---------- progresso guardado no aparelho ---------- */
const CHAVE = "mandarimja1";
const vazio = () => ({ v: 1, cartas: {}, cfg: { novas: 10, pin: true }, dia: { data: hoje(), novas: 0, revs: 0 }, hist: {}, tons: {}, inicio: false });
let S = vazio();
try { const t = localStorage.getItem(CHAVE); if (t) S = Object.assign(vazio(), JSON.parse(t)); } catch (e) { console.error(e); }
function salva() {
  try { localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { avisa("Não consegui guardar o progresso. Faça um backup em Ajustes."); }
}
function viraDia() { if (S.dia.data !== hoje()) S.dia = { data: hoje(), novas: 0, revs: 0 }; }
const carta = h => S.cartas[h];
const estado = h => { const c = carta(h); return !c ? "nova" : c.s >= 14 ? "sei" : "apr"; };
const NOME = { nova: "Ainda não vi", apr: "Aprendendo", sei: "Já sei" };
const vistas = h => !!carta(h);
// Palavra de apoio (nome próprio) conta como conhecida.
const pctConhecido = tks => { const v = tks.map(t => !MAPA.has(t[0]) || vistas(t[0])); return v.filter(Boolean).length / v.length; };

function nota(h, n) {
  viraDia();
  const c = carta(h);
  if (!c) S.dia.novas++;
  S.cartas[h] = FSRS.revisar(c || null, n, Date.now());
  S.dia.revs++;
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
    await fim;
  } catch (e) {
    if (e.name !== "NotAllowedError" && e.name !== "AbortError") avisa("Este áudio ainda não foi baixado. Conecte-se à internet uma vez.");
  }
}
function paraSom() { pedido++; tocador.pause(); }
const audioPalavra = (h, v) => AUDIO.i[`p:${h}:${v || "x"}`] ? `p:${h}:${v || sorteia("xy")}` : `f:${h}`;
const botaoSom = (chave, cls = "", rot = "Ouvir") => `<button class="som ${cls}" data-som="${esc(chave)}" aria-label="${rot}">🔊</button>`;
const botaoLento = chave => `<button class="som" data-som="${esc(chave)}" data-vel="0.7" aria-label="Ouvir devagar">🐢</button>`;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-som]");
  if (b) { e.stopPropagation(); toca(b.dataset.som, +b.dataset.vel || 1); return; }
  const w = e.target.closest("[data-pal]");
  if (w) detalhe(w.dataset.pal);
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
const ABAS = [["inicio", "学", "Estudar"], ["tons", "声", "Tons"], ["dialogos", "话", "Diálogos"], ["frases", "帮", "Frases"], ["palavras", "词", "Palavras"]];
const TELAS = { inicio: telaInicio, tons: telaTons, dialogos: telaDialogos, frases: telaFrases, palavras: telaPalavras, ajustes: telaAjustes, ciencia: telaCiencia };
let abaAtual = "inicio", tecla = null;
function desenha(html, cheia = false) {
  tecla = tela.onclick = null;
  tela.className = cheia ? "cheia" : "";
  tela.innerHTML = html;
  $("#abas").style.display = cheia ? "none" : "";
  scrollTo(0, 0);
}
function vai(aba) {
  paraSom();
  abaAtual = aba;
  $("#abas").innerHTML = ABAS.map(([id, h, n]) => `<button data-aba="${id}" ${id === aba ? 'aria-current="page"' : ""}><span>${h}</span>${n}</button>`).join("");
  TELAS[aba]();
}
$("#abas").onclick = e => { const b = e.target.closest("[data-aba]"); if (b) vai(b.dataset.aba); };
document.addEventListener("keydown", e => { if (tecla && !$("#detalhe").open) tecla(e); });

/* ---------- início ---------- */
function pendentes() { const f = fimDoDia(); return P.filter(p => carta(p.h) && carta(p.h).vence < f); }
function cotaNovas() {
  viraDia();
  // Com muita revisão acumulada, não entram palavras novas.
  if (pendentes().length > 80) return 0;
  return Math.min(Math.max(0, S.cfg.novas - S.dia.novas), P.filter(p => !carta(p.h)).length);
}
function telaInicio() {
  if (!S.inicio) return telaBoasVindas();
  const rev = pendentes().length, nov = cotaNovas();
  const sei = P.filter(p => estado(p.h) === "sei").length, apr = P.filter(p => estado(p.h) === "apr").length;
  const min = Math.max(1, Math.round((rev * 12 + nov * 60) / 60));
  const seq = sequencia();
  desenha(`
    <div class="linha entre"><h1>Mandarim Já</h1><button class="link" id="aj">Ajustes</button></div>
    ${avisoIphone()}
    <section class="cartao">
      ${rev + nov ? `<p style="font-size:21px;margin-top:0"><b>${rev ? `${rev} para revisar` : ""}${rev && nov ? " e " : ""}${nov ? `${nov} ${nov > 1 ? "novas" : "nova"}` : ""}</b></p>
      <p class="suave">Cerca de ${min} min. Pode parar quando quiser, tudo fica salvo.</p>
      <button class="prim" id="ir">Começar</button>`
      : `<p style="font-size:21px;margin-top:0"><b>Feito por hoje!</b></p>
      <p class="suave">Descansar entre as sessões ajuda a fixar. Aproveite para treinar tons ou ouvir um diálogo.</p>
      <button class="largo" id="mais">Aprender mais 5 palavras</button>`}
    </section>
    <section class="cartao">
      <div class="numeros"><div><b>${sei}</b><span class="peq suave">já sei</span></div><div><b>${apr}</b><span class="peq suave">aprendendo</span></div><div><b>${seq}</b><span class="peq suave">${seq === 1 ? "dia seguido" : "dias seguidos"}</span></div></div>
      <div class="barra" style="margin-top:14px"><i style="width:${sei / P.length * 100}%"></i><i class="claro" style="width:${apr / P.length * 100}%"></i></div>
      <p class="peq suave">${sei + apr} de ${P.length} palavras (todo o HSK 1 e 2, mais o essencial da vida na China)</p>
    </section>
    <p class="peq suave centro" id="baixa">${textoDownload()}</p>`);
  $("#aj").onclick = () => vai("ajustes");
  if ($("#ir")) $("#ir").onclick = () => sessao();
  if ($("#mais")) $("#mais").onclick = () => { S.dia.novas -= 5; sessao(); };
}
// No iPhone, o app instalado guarda o progresso separado do Safari: é melhor instalar antes de começar.
const avisoIphone = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone
  ? `<section class="cartao" style="background:var(--alerta-f)"><b>Instale antes de começar</b><p>No Safari, toque em Compartilhar e em <b>Adicionar à Tela de Início</b>. Depois abra pelo ícone, ainda com internet. O progresso feito aqui no navegador não passa para o ícone.</p></section>` : "";
function telaBoasVindas() {
  desenha(`
    <h1>Aprenda mandarim a partir do português</h1>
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
function htmlFrase(tks, { pin = S.cfg.pin, alvo, buraco, meio } = {}) {
  return `<div class="frase ${meio ? "meio" : ""}" lang="zh-CN">${tks.map(([h, p, s]) => {
    const b = buraco === h;
    const dentro = `${pin ? `<small>${b ? "&nbsp;" : pinyin(p)}</small>` : ""}<span class="han">${b ? "＿" : h}</span>`;
    const pal = !b && MAPA.has(h) && !buraco;
    return (pal ? `<button class="tk ${alvo === h ? "alvo" : ""}" data-pal="${h}">${dentro}</button>` : `<span class="tk ${b ? "buraco" : ""}">${dentro}</span>`) + (s ? `<span class="han">${s}</span>` : "");
  }).join("")}</div>`;
}
// Entre todas as frases que usam a palavra, escolhe a que tem menos palavras desconhecidas.
function melhorFrase(p) {
  const usa = P.filter(q => q.f.some(t => t[0] === p.h));
  const ponto = q => pctConhecido(q.f.filter(t => t[0] !== p.h).concat([["安娜"]])) + (q === p ? .15 : 0) + Math.random() * .1;
  return usa.map(q => [ponto(q), q]).sort((a, b) => b[0] - a[0])[0][1];
}

/* ---------- sessão de estudo ---------- */
function sessao() {
  paraSom();
  const rev = embaralha(pendentes()).sort((a, b) => FSRS.lembranca(carta(a.h), Date.now()) - FSRS.lembranca(carta(b.h), Date.now())).slice(0, 60);
  const novas = P.filter(p => !carta(p.h)).slice(0, cotaNovas());
  // Intercala: uma palavra nova a cada duas ou três revisões.
  const fila = [], r = embaralha(rev), a = [...novas];
  const ritmo = a.length ? Math.max(2, Math.min(4, Math.floor(r.length / a.length))) : 0;
  while (r.length || a.length) {
    if (a.length) fila.push({ p: a.shift(), tipo: "nova" });
    for (let k = 0; k < ritmo || (!a.length && r.length); k++) { if (!r.length) break; fila.push({ p: r.shift(), tipo: "rev" }); }
  }
  if (!fila.length) return vai("inicio");
  let feitos = 0, certos = 0, total = 0;
  const aprendidas = novas.length, devolve = (it, pos) => fila.splice(Math.min(pos, fila.length), 0, it);

  function passo() {
    paraSom();
    if (!fila.length) return fim();
    const it = fila.shift();
    if (it.tipo === "nova") return apresenta(it);
    exercicio(it);
  }
  const topo = () => `<div class="topo"><button class="fechar" aria-label="Sair da sessão">×</button><div class="barra" role="progressbar" aria-label="Progresso da sessão"><i style="width:${feitos / (feitos + fila.length + 1) * 100}%"></i></div></div>`;
  const ligaTopo = () => { $(".fechar").onclick = () => vai("inicio"); };

  function apresenta(it) {
    const p = it.p;
    desenha(`${topo()}
      <div class="pergunta"><p class="suave peq">Palavra nova</p>
        <div class="gigante han ${p.h.length > 3 ? "longo" : ""}">${p.h}</div><div class="pin">${pinyin(p.p)}</div><div class="sentido">${esc(p.pt)}</div>
        <div class="linha" style="justify-content:center;margin:8px 0 16px">${botaoSom(audioPalavra(p.h, "x"))}${botaoLento(audioPalavra(p.h, "y"))}<button id="grava">🎙 Comparar</button></div>
        <div class="cartao">${htmlFrase(p.f, { pin: true, alvo: p.h, meio: true })}<p class="suave">${esc(p.ft)}</p>${botaoSom("f:" + p.h, "mini", "Ouvir a frase")}</div>
        ${p.d ? `<p class="dica">${esc(p.d)}</p>` : ""}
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
    let f = ["ler", "digitar", "lacuna", "ouvir", "montar"][n % 5];
    const fr = melhorFrase(p), conh = pctConhecido(fr.f);
    if (f === "montar" && (fr.f.length < 3 || fr.f.length > 9 || conh < .99)) f = "lacuna";
    if (f === "lacuna" && (conh < .6 || fr.f.length < 2)) f = p.pt.startsWith("(") ? "ler" : "digitar";
    if (f === "digitar" && p.pt.startsWith("(")) f = "ler";
    return f;
  }

  function exercicio(it) {
    const p = it.p, forma = it.forma || escolheForma(p), t0 = Date.now();
    let acabou = false;
    const conclui = (n, msg) => {
      if (acabou) return;
      acabou = true;
      nota(p.h, n);
      total++; if (n > 1) certos++;
      feitos++;
      if (n === 1) devolve({ p, tipo: "ex", forma: forma === "digitar" ? "digitar" : null, etapa: it.etapa }, 3);
      else if (it.etapa === 1) devolve({ p, tipo: "ex", forma: p.pt.startsWith("(") ? "ler" : "digitar", etapa: 2 }, 5);
      resposta(n, msg);
    };
    const tempo = n => n === 3 && Date.now() - t0 > 20000 ? 2 : n;

    function resposta(n, msg) {
      const r = document.createElement("section");
      r.className = "resultado " + (n === 1 ? "mau" : n === 2 ? "meio" : "bom");
      r.innerHTML = `<h3>${msg || (n === 1 ? "Ainda não. Ela volta daqui a pouco." : n === 2 ? "Certo, mas custou um pouco." : "Certo!")}</h3>
        <div class="linha"><div class="cresce"><span class="han" style="font-size:30px">${p.h}</span> <span class="pin">${pinyin(p.p)}</span><div>${esc(p.pt)}</div></div>${botaoSom(audioPalavra(p.h), "mini")}</div>
        <div class="linha" style="margin-top:10px"><div class="cresce">${htmlFrase(p.f, { pin: true, alvo: p.h })}<div class="suave peq">${esc(p.ft)}</div></div>${botaoSom("f:" + p.h, "mini", "Ouvir a frase")}</div>
        ${p.d && n < 3 ? `<p class="dica">${esc(p.d)}</p>` : ""}
        <button class="prim" style="margin-top:14px" id="seg">Continuar</button>`;
      const area = $("#area");
      if (area) area.replaceWith(r); else tela.append(r);
      $("#seg").onclick = passo;
      $("#seg").focus({ preventScroll: true });
      r.scrollIntoView({ block: "end" });
      if (forma === "lacuna" || forma === "montar") toca("f:" + p.h); else toca(audioPalavra(p.h));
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
      const fr = melhorFrase(p), nela = new Set(fr.f.map(t => t[0]));
      const ops = embaralha([p, ...distratores(p, 3, q => !nela.has(q.h))]);
      escolha(`<p class="suave">Complete a frase</p>${htmlFrase(fr.f, { buraco: p.h, meio: true })}<p class="sentido">${esc(fr.ft)}</p>`, ops,
        o => `<span class="han" style="font-size:23px">${o.h}</span>${S.cfg.pin ? `<br><span class="peq">${pinyin(o.p)}</span>` : ""}`, true);
    } else if (forma === "montar") {
      const fr = melhorFrase(p), pecas = embaralha(fr.f.map((t, k) => ({ h: t[0], k })));
      let posto = [];
      desenha(`${topo()}<div class="pergunta"><p class="suave">Monte a frase em chinês</p><p class="sentido">${esc(fr.ft)}</p></div>
        <div class="montagem" aria-label="Sua frase"></div><div class="pecas"></div>
        <div id="area"><button class="prim" id="ver" disabled style="margin-top:16px">Conferir</button><button class="link largo" id="nsei">Não sei</button></div>`, true);
      ligaTopo();
      const pinta = () => {
        $(".montagem").innerHTML = posto.map(x => `<button class="peca" data-k="${x.k}">${x.h}</button>`).join("");
        $(".pecas").innerHTML = pecas.filter(x => !posto.includes(x)).map(x => `<button class="peca" data-k="${x.k}">${x.h}</button>`).join("");
        $("#ver").disabled = posto.length < pecas.length;
      };
      pinta();
      $(".pecas").onclick = e => { const b = e.target.closest("[data-k]"); if (b && !acabou) { posto.push(pecas.find(x => x.k === +b.dataset.k)); pinta(); } };
      $(".montagem").onclick = e => { const b = e.target.closest("[data-k]"); if (b && !acabou) { posto = posto.filter(x => x.k !== +b.dataset.k); pinta(); } };
      const certa = fr.f.map(t => t[0]).join("");
      const mostra = n => {
        conclui(n, n === 1 ? `A ordem é: <span class="han">${fr.f.map(t => t[0] + t[2]).join("")}</span>` : "");
        toca("f:" + fr.h);
      };
      $("#ver").onclick = () => mostra(posto.map(x => x.h).join("") === certa ? 3 : 1);
      $("#nsei").onclick = () => mostra(1);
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
    desenha(`<div class="pergunta"><h1>Sessão concluída</h1>
      <p class="sentido">${total ? Math.round(certos / total * 100) : 100}% de acerto em ${total} ${total === 1 ? "resposta" : "respostas"}</p>
      <p class="suave">${aprendidas ? `${aprendidas} ${aprendidas > 1 ? "palavras novas" : "palavra nova"} hoje. ` : ""}O próximo encontro com cada uma já está marcado.</p></div>
      <button class="prim" id="ok">Voltar ao início</button>`, true);
    $("#ok").onclick = () => vai("inicio");
  }
  passo();
}

/* ---------- detalhe da palavra ---------- */
function detalhe(h) {
  const p = MAPA.get(h), c = carta(h), d = $("#detalhe");
  const est = estado(h);
  d.innerHTML = `<div class="linha entre"><span class="peq suave">${p.n ? "HSK " + p.n : "Vida na China"} · ${NOME[est]}</span><button class="fechar" aria-label="Fechar">×</button></div>
    <div class="centro"><div class="gigante han ${h.length > 3 ? "longo" : ""}">${h}</div><div class="pin">${pinyin(p.p)}</div><div class="sentido">${esc(p.pt)}</div>
    <div class="linha quebra" style="justify-content:center">${AUDIO.i[`p:${h}:x`] ? botaoSom(`p:${h}:x`, "", "Voz 1") + botaoSom(`p:${h}:y`, "", "Voz 2") : ""}${botaoLento(audioPalavra(h, "x"))}<button id="cmp">🎙 Comparar</button></div></div>
    <div class="cartao linha"><div class="cresce">${htmlFrase(p.f, { pin: true, alvo: h })}<div class="suave peq">${esc(p.ft)}</div></div>${botaoSom("f:" + h, "mini", "Ouvir a frase")}</div>
    ${p.d ? `<p class="dica">${esc(p.d)}</p>` : ""}
    ${c ? `<p class="peq suave">Próxima revisão: ${new Date(c.vence).toLocaleDateString("pt-BR")}. Chance de lembrar agora: ${Math.round(FSRS.lembranca(c, Date.now()) * 100)}%.</p>` : ""}
    <div class="linha">${est !== "sei" ? `<button class="cresce" id="sei">Já sei</button>` : ""}${c ? `<button class="cresce" id="nao">Quero reaprender</button>` : ""}</div>`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  d.querySelector(".fechar").onclick = () => d.close();
  d.querySelector("#cmp").onclick = () => comparaFala(audioPalavra(h, "x"), h, p.p);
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
    <div class="centro"><div class="han" style="font-size:44px">${h}</div><div class="pin">${pinyin(py)}</div></div>
    <svg class="curva" viewBox="0 0 320 130" preserveAspectRatio="none" role="img" aria-label="Curva de tom"></svg>
    <p class="peq"><b style="color:var(--verde)">━ voz nativa</b> &nbsp; <b style="color:var(--t1)">━ você</b></p>
    <div class="linha quebra">${botaoSom(chave)}<button id="rec" class="cresce">🎙 Gravar</button><button id="eu" disabled>▶ Ouvir você</button></div>
    <p class="peq suave">O objetivo é a sua linha ter o mesmo desenho: reta no 1º tom, subindo no 2º, caindo no 4º. O 3º é bem grave, quase reto. O traço é aproximado, confie também no ouvido. A gravação não sai do aparelho.</p>`;
  if (!d.open) d.showModal();
  d.querySelector(".fechar").onclick = () => d.close();
  const svg = d.querySelector("svg"), rec = d.querySelector("#rec"), eu = d.querySelector("#eu");
  let nativa = "", minha = null;
  try {
    nativa = tracos(curvaTom(await contexto().decodeAudioData(await bytes(chave))), "var(--verde)", 5);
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
    const limite = setTimeout(() => pararGravacao && pararGravacao(), 4000);
    pararGravacao = () => { clearTimeout(limite); pararGravacao = null; if (g.state !== "inactive") g.stop(); };
    g.onstop = async () => {
      fluxo.getTracks().forEach(t => t.stop());
      rec.textContent = "🎙 Gravar de novo";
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
    rec.textContent = "⏹ Parar";
  };
}

/* ---------- tons ---------- */
const DESENHO = ["", "(ā) alto e reto", "(á) sobe, como em “hã?”", "(ǎ) baixo e grave", "(à) cai, como uma ordem"];
function telaTons() {
  const t = S.tons, tot = k => (t[k] || [0, 0]);
  const pares = [1, 2, 3, 4].map(k => { const [ok, n] = tot(k); return n ? Math.round(ok / n * 100) + "%" : "–"; });
  desenha(`<h1>Treino de tons</h1>
    <p>Em mandarim o tom muda a palavra: <span class="han">妈</span> mā é mãe, <span class="han">马</span> mǎ é cavalo. Treinar o ouvido agora evita vícios depois.</p>
    <section class="cartao"><ul class="lista">${[1, 2, 3, 4].map(k => `<li class="linha" style="padding:8px 0">${botaoSom(`t:ma${k}:x`, "mini", "Ouvir o tom " + k)}<span class="cresce t${k}"><b>Tom ${k}</b> ${DESENHO[k]}</span><span class="peq suave">${pares[k - 1]}</span></li>`).join("")}</ul>
    <p class="peq suave">A porcentagem é o seu acerto por tom.</p></section>
    <button class="prim" id="um">Uma sílaba: que tom é?</button>
    <button class="largo" id="dois">Duas sílabas, em palavras reais</button>`);
  $("#um").onclick = () => treinoTons(false);
  $("#dois").onclick = () => treinoTons(true);
}
function treinoTons(duplo) {
  const TOTAL = 20;
  let k = 0, ok = 0;
  // Fora: 3º+3º tom, 一 e 不, porque ali o tom falado difere do escrito.
  const duplas = P.filter(p => { const s = p.p.split(" "); return s.length === 2 && AUDIO.i[`p:${p.h}:x`] && !/[一不哪]/.test(p.h) && s.every(x => tom(x) < 5) && !(tom(s[0]) === 3 && tom(s[1]) === 3); });
  const grupos = Object.keys(AUDIO.i).filter(c => /^t:[a-z]+1:/.test(c)).map(c => c.replace("1:", ":"));
  function peso() {
    // Os tons em que a pessoa erra mais aparecem mais.
    const w = [1, 2, 3, 4].map(t => { const [a, n] = S.tons[t] || [0, 0]; return 1.25 - (a + 1) / (n + 2); });
    let r = Math.random() * w.reduce((a, b) => a + b); for (let i = 0; i < 4; i++) if ((r -= w[i]) <= 0) return i + 1; return 4;
  }
  function anota(t, certo) { const x = S.tons[t] || (S.tons[t] = [0, 0]); x[0] = x[0] * .97 + (certo ? 1 : 0); x[1] = x[1] * .97 + 1; salva(); }
  function rodada() {
    if (k >= TOTAL) {
      desenha(`<div class="pergunta"><h1>${ok} de ${TOTAL}</h1><p class="suave">${ok >= 17 ? "Ouvido afiado! Experimente o modo de duas sílabas." : "É normal errar no começo. Poucos minutos por dia já melhoram bastante."}</p></div><button class="prim" id="de">Mais uma rodada</button><button class="largo" id="vo">Voltar</button>`, true);
      $("#de").onclick = () => treinoTons(duplo); $("#vo").onclick = () => vai("tons"); return;
    }
    let chave, certo, ops, base, depois;
    if (duplo) {
      const p = sorteia(duplas), s = p.p.split(" "); certo = s.map(tom).join("-");
      chave = `p:${p.h}:${sorteia("xy")}`; base = s.map(semTom).join(" ");
      const todas = []; for (let a = 1; a < 5; a++) for (let b = 1; b < 5; b++) if (!(a === 3 && b === 3) && `${a}-${b}` !== certo) todas.push(`${a}-${b}`);
      // Duas opções mudam só uma sílaba, para o contraste ser fino.
      const perto = embaralha(todas.filter(o => (o[0] === certo[0]) !== (o[2] === certo[2])));
      ops = [certo, ...perto.slice(0, 3)].sort();
      depois = `<span class="han" style="font-size:30px">${p.h}</span> <span class="pin">${pinyin(p.p)}</span> ${esc(p.pt)}`;
    } else {
      const [, b, v] = sorteia(grupos).split(":"), t = peso();
      certo = String(t); chave = `t:${b}${t}:${v}`; base = b; ops = ["1", "2", "3", "4"];
      depois = `<div class="linha quebra">${[1, 2, 3, 4].map(x => `<button class="t${x}" data-som="t:${b}${x}:${v}">🔊 ${poeTom(b, x)}</button>`).join("")}</div><p class="peq suave">Compare os quatro na mesma voz.</p>`;
    }
    const rot = o => o.split("-").map(x => `<span class="t${x}"><b style="font-size:26px">${"āáǎà"[x - 1]}</b> <span class="peq">${x}</span></span>`).join(" &nbsp; ");
    desenha(`<div class="topo"><button class="fechar" aria-label="Sair">×</button><div class="barra"><i style="width:${k / TOTAL * 100}%"></i></div></div>
      <div class="pergunta"><p class="suave">${duplo ? "Que combinação de tons você ouve?" : "Que tom você ouve?"}</p><div>${botaoSom(chave, "grande")}</div><p class="pin">${base}</p></div>
      <div class="opcoes duas">${ops.map(o => `<button data-o="${o}" aria-label="Tom ${o}">${rot(o)}</button>`).join("")}</div><div id="area"></div>`, true);
    $(".fechar").onclick = () => vai("tons");
    toca(chave);
    $(".opcoes").onclick = e => {
      const b = e.target.closest("[data-o]"); if (!b || b.disabled) return;
      const r = b.dataset.o, acertou = r === certo; k++; if (acertou) ok++;
      certo.split("-").forEach((t, i) => anota(t, r.split("-")[i] === t));
      tela.querySelectorAll("[data-o]").forEach(x => { x.disabled = true; if (x.dataset.o === certo) x.classList.add("certa"); else if (x === b) x.classList.add("errada"); });
      $("#area").innerHTML = `<section class="resultado ${acertou ? "bom" : "mau"}"><h3>${acertou ? "Isso!" : "Era " + certo.replace("-", " + ") + ". Ouça de novo:"}</h3>${depois}<button class="prim" style="margin-top:12px" id="seg">Continuar</button></section>`;
      $("#seg").onclick = rodada; $("#seg").focus({ preventScroll: true }); $("#area").scrollIntoView({ block: "end" });
      if (!acertou || duplo) toca(chave);
    };
    tecla = e => { const b = tela.querySelectorAll("[data-o]")[+e.key - 1]; if (b) b.click(); };
  }
  rodada();
}

/* ---------- diálogos ---------- */
function telaDialogos() {
  const ds = DADOS.dialogos.map((d, i) => ({ d, i, pc: pctConhecido([...new Map(d.l.flatMap(l => l.f).map(t => [t[0], t])).values()]) }));
  desenha(`<h1>Diálogos</h1><p class="suave">Ouça primeiro sem ler. Rende mais quando você já viu a maior parte das palavras (90% ou mais).</p>
    <ul class="lista">${ds.map(({ d, i, pc }) => `<li><button class="item" data-d="${i}"><span class="cresce">${esc(d.t)}</span><span class="peq ${pc >= .9 ? "t3" : "suave"}">${Math.round(pc * 100)}% conhecido</span></button></li>`).join("")}</ul>
    <section class="cartao"><b>Conversar com uma IA gratuita</b><p class="suave">Copie este pedido e cole no DeepSeek ou no Doubao, que funcionam na China. Ele já diz quais palavras você conhece, para a conversa ficar no seu nível.</p><button class="largo" id="ia">Copiar o pedido</button></section>`);
  tela.querySelector(".lista").onclick = e => { const b = e.target.closest("[data-d]"); if (b) abreDialogo(+b.dataset.d); };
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
function abreDialogo(i) {
  const d = DADOS.dialogos[i];
  let texto = false, trad = false, tocando = false;
  const ops = embaralha(d.o);
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 class="cresce" style="margin:0">${esc(d.t)}</h1></div>
    <div class="linha" style="margin:14px 0"><button class="prim cresce" id="tudo">▶ Ouvir tudo</button><button id="lento" aria-pressed="false" aria-label="Velocidade lenta">🐢</button></div>
    <div class="filtros"><button id="bt" aria-pressed="false">Mostrar texto</button><button id="bp" aria-pressed="false">Mostrar tradução</button></div>
    <div id="falas"></div>
    <section class="cartao"><b>${esc(d.q)}</b><div class="opcoes" style="margin-top:12px">${ops.map(o => `<button data-r>${esc(o)}</button>`).join("")}</div></section>`);
  let vel = 1;
  const pinta = () => {
    $("#falas").innerHTML = d.l.map((l, j) => `<div class="fala">${`<button class="som mini" data-som="d:${i}:${j}" data-vel="${vel}" aria-label="Ouvir a fala">🔊</button>`}<div class="cresce">${texto ? htmlFrase(l.f, { pin: true }) : `<span class="suave">Fala ${j + 1} (${l.q})</span>`}${trad ? `<div class="suave peq">${esc(l.ft)}</div>` : ""}</div></div>`).join("");
    $("#bt").setAttribute("aria-pressed", texto); $("#bp").setAttribute("aria-pressed", trad); $("#lento").setAttribute("aria-pressed", vel < 1);
  };
  pinta();
  $(".fechar").onclick = () => { tocando = false; vai("dialogos"); };
  $("#bt").onclick = () => { texto = !texto; pinta(); };
  $("#bp").onclick = () => { trad = !trad; pinta(); };
  $("#lento").onclick = () => { vel = vel < 1 ? 1 : .75; pinta(); avisa(vel < 1 ? "Velocidade lenta" : "Velocidade normal"); };
  const bt = $("#tudo");
  bt.onclick = async () => {
    if (tocando) { tocando = false; paraSom(); return; }
    tocando = true; bt.textContent = "⏹ Parar";
    for (let j = 0; j < d.l.length && tocando && bt.isConnected; j++) {
      const meu = pedido + 1;
      await toca(`d:${i}:${j}`, vel);
      if (pedido !== meu) break; // outro som foi tocado no meio
      await new Promise(r => setTimeout(r, 350));
    }
    tocando = false; bt.textContent = "▶ Ouvir tudo";
  };
  tela.querySelector(".opcoes").onclick = e => {
    const b = e.target.closest("[data-r]"); if (!b) return;
    const certo = b.textContent === d.o[0];
    b.classList.add(certo ? "certa" : "errada");
    if (certo) { texto = trad = true; pinta(); avisa("Isso! Agora leia o texto e toque nas palavras novas."); }
  };
}

/* ---------- frases para mostrar ---------- */
function telaFrases() {
  const cats = [...new Set(DADOS.frases.map(f => f.c))];
  desenha(`<h1>Frases prontas</h1><p class="suave">Para usar hoje mesmo. Toque na frase para mostrar em letras grandes a alguém. Emergências na China: polícia 110, ambulância 120, bombeiros 119.</p>
    ${cats.map(c => `<h2>${esc(c)}</h2><ul class="lista">${DADOS.frases.map((f, i) => f.c !== c ? "" : `<li class="linha"><button class="item cresce" data-f="${i}"><span><b>${esc(f.pt)}</b><br><span class="han" style="font-size:20px">${f.h}</span><br><span class="peq suave">${esc(f.p)}</span></span></button>${botaoSom("s:" + i, "mini")}</li>`).join("")}</ul>`).join("")}`);
  tela.onclick = e => {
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
      <p class="peq suave">Cada palavra nova gera várias revisões nas semanas seguintes. Com 10 por dia, conte com uns 20 a 25 minutos diários.</p>
      <select id="nov">${[3, 5, 10, 15, 20, 30].map(n => `<option ${n === S.cfg.novas ? "selected" : ""}>${n}</option>`).join("")}</select>
      <p><label class="linha" style="min-height:44px"><input type="checkbox" id="cp" ${S.cfg.pin ? "checked" : ""} style="width:22px;height:22px"> Mostrar pinyin nos exercícios de frase</label></p></section>
    <section class="cartao"><b>Backup</b><p class="peq suave">O progresso fica só neste aparelho. Guarde uma cópia de vez em quando e use-a para trocar de celular.</p>
      <button class="largo" id="exp">Salvar uma cópia</button><button class="largo" id="imp">Restaurar uma cópia</button><input type="file" id="arq" accept=".json,application/json,text/plain" hidden></section>
    <section class="cartao"><b>Nivelamento</b><p class="peq suave">Pode refazer quando quiser. O que você já estudou não se perde.</p><button class="largo" id="niv">Fazer o teste</button></section>
    <p class="peq suave" id="baixa">${textoDownload()}</p>
    <button class="link" id="cie">Por que o app funciona assim</button><br><button class="link" id="zer" style="color:var(--erro)">Apagar todo o progresso</button>`);
  $(".fechar").onclick = () => vai("inicio");
  $("#nov").onchange = e => { S.cfg.novas = +e.target.value; salva(); avisa("Salvo"); };
  $("#cp").onchange = e => { S.cfg.pin = e.target.checked; salva(); };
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
      S = Object.assign(vazio(), x); salva(); avisa("Cópia restaurada"); vai("inicio");
    } catch (err) { avisa("Este arquivo não parece ser um backup do app."); }
  };
}
function telaCiencia() {
  desenha(`<div class="linha"><button class="fechar" aria-label="Voltar">‹</button><h1 style="margin:0">Por que assim</h1></div>
    <h2>Revisão espaçada</h2><p>Rever pouco antes de esquecer rende muito mais que repetir em bloco. O app usa o FSRS-6, um modelo aberto que estima a sua memória para cada palavra e marca a revisão para quando a chance de lembrar cai a 90%.</p>
    <h2>Lembrar em vez de reler</h2><p>Tentar lembrar, mesmo errando, fixa mais do que reler. Por isso quase toda tela é uma pergunta, e os tipos se alternam: ouvir, ler, escrever o som, completar e montar frases.</p>
    <h2>Tons</h2><p>O treino de ouvido com correção imediata melhora a percepção dos tons em adultos. Usar várias vozes é comum nesses estudos, mas a vantagem sobre uma voz só ainda é discutida.</p>
    <h2>Frases que dá para entender</h2><p>O app prefere frases com palavras que você já viu e mostra quanto de cada diálogo você conhece.</p>
    <h2>O que ele não faz</h2><p>Nenhum app substitui conversar. Use as frases na rua, erre e volte. É aí que o estudo vira fala.</p>
    <p class="peq suave">Limites: as vozes são sintéticas, as palavras seguem uma ordem de utilidade escolhida à mão e os textos ainda não foram revisados por um falante nativo.</p>`);
  $(".fechar").onclick = () => vai("ajustes");
}

/* ---------- partida ---------- */
if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(console.warn);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
document.addEventListener("visibilitychange", () => { if (!document.hidden && abaAtual === "inicio" && !tela.classList.contains("cheia")) vai("inicio"); });
baixaAudio();
vai("inicio");
