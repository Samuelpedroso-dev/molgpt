// Estrutura prevista pelo AlphaFold, do banco aberto do EMBL EBI. Sem chave
const UNIPROT: Record<string, string> = { ABL1: "P00519", EGFR: "P00533", BRAF: "P15056", "p38-alpha": "Q16539", CDK2: "P24941", VEGFR2: "P35968" };
export interface Previsto { id: string; gene: string; conf: number; uniprot: string; link: string }
const cache = new Map<string, Previsto | null>();

export async function previsto(davis: string): Promise<Previsto | null> {
  const up = UNIPROT[davis];
  if (!up) return null;
  if (cache.has(up)) return cache.get(up)!;
  try {
    const r = await fetch(`https://alphafold.ebi.ac.uk/api/prediction/${up}`);
    if (!r.ok) throw new Error(String(r.status));
    const e = (await r.json())?.[0];
    if (!e) throw new Error("vazio");
    let conf = Number(e.globalMetricValue ?? 0);
    if (!conf && e.cifUrl) conf = await media(e.cifUrl);
    const p: Previsto = { id: e.entryId, gene: e.gene || davis, uniprot: up, conf, link: `https://alphafold.ebi.ac.uk/entry/${up}` };
    cache.set(up, p); return p;
  } catch { cache.set(up, null); return null; }
}
// pLDDT médio lido do próprio arquivo, quando a API não traz o número
async function media(url: string): Promise<number> {
  try {
    const txt = await (await fetch(url)).text();
    let s = 0, n = 0;
    for (const l of txt.split("\n")) {
      if (!l.startsWith("ATOM")) continue;
      const c = l.trim().split(/\s+/);
      const v = Number(c[14]);
      if (c[3] === "CA" && Number.isFinite(v)) { s += v; n++; }
    }
    return n ? s / n : 0;
  } catch { return 0; }
}
