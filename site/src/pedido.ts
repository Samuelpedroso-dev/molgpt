// Tradução de um pedido escrito para os controles que o modelo realmente tem.
// O gerador não lê texto. Ele aceita temperatura e faixa de lipofilia, e o resto
// vira filtro sobre o que ele escreve. Isso está dito na tela.

export interface Pedido {
  temp: number | null;
  faixa: number | null;
  alvo: number | null;
  mwMin: number | null;
  mwMax: number | null;
  sasMax: number | null;
  toxMax: number | null;
  afMin: number | null;
  aneisMin: number | null;
  lidos: string[];
}

const tem = (t: string, ...ps: string[]): boolean => ps.some(p => t.includes(p));

export function lerPedido(texto: string, alvos: { davis: string; nome: string }[]): Pedido {
  const t = texto.toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "");
  const p: Pedido = {
    temp: null, faixa: null, alvo: null, mwMin: null, mwMax: null,
    sasMax: null, toxMax: null, afMin: null, aneisMin: null, lidos: [],
  };
  // alvo pelo gene ou pelo nome
  alvos.forEach((a, i) => {
    const g = a.davis.toLowerCase();
    if (t.includes(g) || t.includes(a.nome.toLowerCase().split(",")[0])) {
      p.alvo = i; p.lidos.push("target " + a.davis);
    }
  });
  // lipofilia
  if (tem(t, "lipofil", "gorduros", "apolar", "oleos", "membrana", "greasy", "lipophil")) {
    p.faixa = 4; p.lidos.push("high lipophilicity, band 4");
  } else if (tem(t, "solv", "polar", "agua", "hidrossol", "soluble", "water")) {
    p.faixa = 0; p.lidos.push("low lipophilicity, band 0");
  } else if (tem(t, "equilibrad", "balanc", "medio", "balanced")) {
    p.faixa = 2; p.lidos.push("middle lipophilicity, band 2");
  }
  // ousadia
  if (tem(t, "ousad", "criativ", "diferente", "exotic", "incomum", "novel", "weird", "creative")) {
    p.temp = 1.05; p.lidos.push("temperature 1.05");
  } else if (tem(t, "conservador", "segur", "parecid", "classic", "conventional", "safe bet")) {
    p.temp = .55; p.lidos.push("temperature 0.55");
  }
  // tamanho
  if (tem(t, "pequen", "leve", "fragment", "small", "light")) { p.mwMax = 330; p.lidos.push("mass under 330"); }
  if (tem(t, "grande", "pesad", "large", "heavy")) { p.mwMin = 400; p.lidos.push("mass over 400"); }
  const faixaMw = t.match(/(\d{3})\s*(?:a|to|e|-)\s*(\d{3})\s*(?:da|g\/mol|daltons?)?/);
  if (faixaMw) {
    p.mwMin = Number(faixaMw[1]); p.mwMax = Number(faixaMw[2]);
    p.lidos.push(`mass ${p.mwMin} to ${p.mwMax}`);
  }
  // triagem
  if (tem(t, "facil de fazer", "facil de sintet", "sintetiz", "easy to make", "synthesiz", "simples")) {
    p.sasMax = 3.2; p.lidos.push("synthesizability under 3.2");
  }
  if (tem(t, "pouco toxic", "nao toxic", "baixa toxic", "segura", "low toxicity", "non toxic", "safe")) {
    p.toxMax = 45; p.lidos.push("toxicity alert under the 45th");
  }
  if (tem(t, "forte", "potente", "alta afinidade", "potent", "strong", "tight")) {
    p.afMin = 75; p.lidos.push("affinity above the 75th");
  }
  // aneis
  const an = t.match(/(\d)\s*(?:aneis|anel|rings?|ring)/);
  if (an) { p.aneisMin = Number(an[1]); p.lidos.push(`at least ${p.aneisMin} rings`); }
  else if (tem(t, "aromatic", "anel", "ring")) { p.aneisMin = 2; p.lidos.push("at least 2 rings"); }
  return p;
}

export interface Candidato { mw: number; sas: number; toxP: number; afP: number; aneis: number }

export function atende(p: Pedido, c: Candidato): boolean {
  if (p.mwMin !== null && c.mw < p.mwMin) return false;
  if (p.mwMax !== null && c.mw > p.mwMax) return false;
  if (p.sasMax !== null && c.sas > p.sasMax) return false;
  if (p.toxMax !== null && c.toxP > p.toxMax) return false;
  if (p.afMin !== null && c.afP < p.afMin) return false;
  if (p.aneisMin !== null && c.aneis < p.aneisMin) return false;
  return true;
}
