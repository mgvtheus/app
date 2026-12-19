// FSRS-6: modelo de memória que decide quando cada palavra volta.
// Mesmas fórmulas e parâmetros padrão do py-fsrs (open-spaced-repetition, licença MIT).
// Notas: 1 = errei, 2 = difícil, 3 = bom, 4 = fácil.
const FSRS = (() => {
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
    1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const DIA = 86400000, DEC = -W[20], FATOR = Math.pow(0.9, 1 / DEC) - 1;
  const lim = (x, a, b) => Math.min(Math.max(x, a), b);
  const d0 = n => W[4] - Math.exp(W[5] * (n - 1)) + 1;

  // Chance de lembrar agora, de 0 a 1.
  function lembranca(c, agora) {
    const dias = Math.max(0, Math.floor((agora - c.ult) / DIA));
    return Math.pow(1 + FATOR * dias / c.s, DEC);
  }

  function intervalo(s, retencao = 0.9) {
    return lim(Math.round(s / FATOR * (Math.pow(retencao, 1 / DEC) - 1)), 1, 36500);
  }

  function proximaD(d, n) {
    const delta = -(W[6] * (n - 3));
    return lim(W[7] * d0(4) + (1 - W[7]) * (d + (10 - d) * delta / 9), 1, 10);
  }

  function proximaS(c, n, agora) {
    const { d, s } = c;
    if (Math.floor((agora - c.ult) / DIA) < 1) {
      let inc = Math.exp(W[17] * (n - 3 + W[18])) * Math.pow(s, -W[19]);
      if (n >= 2) inc = Math.max(inc, 1);
      return Math.max(s * inc, 0.001);
    }
    const r = lembranca(c, agora);
    if (n === 1) {
      return Math.max(0.001, Math.min(
        W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]),
        s / Math.exp(W[17] * W[18])));
    }
    return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1)
      * (n === 2 ? W[15] : 1) * (n === 4 ? W[16] : 1));
  }

  // Recebe a carta (ou null, se for nova) e a nota. Devolve a carta atualizada.
  function revisar(c, n, agora) {
    const novo = c && c.s
      ? { ...c, s: proximaS(c, n, agora), d: proximaD(c.d, n) }
      : { ...(c || {}), s: W[n - 1], d: lim(d0(n), 1, 10) };
    novo.ult = agora;
    novo.vence = agora + intervalo(novo.s) * DIA;
    novo.n = (novo.n || 0) + 1;
    if (n === 1) novo.erros = (novo.erros || 0) + 1;
    return novo;
  }

  return { revisar, lembranca, intervalo, DIA };
})();
if (typeof module !== "undefined") module.exports = FSRS;
