// Recuperação em base real. A geração é do modelo local, a ancoragem vem do ChEMBL,
// que é a base pública de bioatividade do EMBL-EBI. Nada aqui é inventado pelo modelo.

const RAIZ = "https://www.ebi.ac.uk/chembl/api/data";

export interface Achado {
  id: string;
  nome: string | null;
  sim: number;
  fase: number | null;
  ano: number | null;
  smiles: string;
  qed: number | null;
  retirado: boolean;
}
export interface Atividade {
  tipo: string;
  valor: number | null;
  unidade: string | null;
  alvo: string;
  doc: string | null;
}

const cacheSim = new Map<string, Achado[] | null>();
const cacheAlvo = new Map<string, string | null>();
const cacheAtiv = new Map<string, Atividade[] | null>();

async function pega(url: string, ms = 10000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Moléculas reais parecidas com a que o modelo escreveu. */
export async function parecidas(smiles: string, limiar = 40, quantas = 6): Promise<Achado[] | null> {
  const ch = smiles + "|" + limiar;
  if (cacheSim.has(ch)) return cacheSim.get(ch)!;
  const url = `${RAIZ}/similarity/${encodeURIComponent(smiles)}/${limiar}?format=json&limit=${quantas}`;
  const j = await pega(url);
  if (!j || !Array.isArray(j.molecules)) { cacheSim.set(ch, null); return null; }
  const saida: Achado[] = j.molecules.map((m: any) => ({
    id: m.molecule_chembl_id,
    nome: m.pref_name || null,
    sim: Math.round(parseFloat(m.similarity || "0")),
    fase: m.max_phase === null || m.max_phase === undefined ? null : Number(m.max_phase),
    ano: m.first_approval ?? null,
    smiles: m.molecule_structures?.canonical_smiles || "",
    qed: m.molecule_properties?.qed_weighted != null ? Number(m.molecule_properties.qed_weighted) : null,
    retirado: !!m.withdrawn_flag,
  }));
  cacheSim.set(ch, saida);
  return saida;
}

/** Acha o identificador do alvo no ChEMBL a partir do nome do gene. */
export async function alvoDe(gene: string): Promise<string | null> {
  if (cacheAlvo.has(gene)) return cacheAlvo.get(gene)!;
  const j = await pega(`${RAIZ}/target/search?q=${encodeURIComponent(gene)}&format=json&limit=8`);
  const lista = j?.targets;
  let id: string | null = null;
  if (Array.isArray(lista)) {
    const humano = lista.find((t: any) => t.organism === "Homo sapiens" && t.target_type === "SINGLE PROTEIN");
    id = (humano || lista[0])?.target_chembl_id ?? null;
  }
  cacheAlvo.set(gene, id);
  return id;
}

/** Medidas reais publicadas daquela molécula contra aquele alvo. */
export async function atividades(idMol: string, idAlvo: string, quantas = 4): Promise<Atividade[] | null> {
  const ch = idMol + "|" + idAlvo;
  if (cacheAtiv.has(ch)) return cacheAtiv.get(ch)!;
  const url = `${RAIZ}/activity?molecule_chembl_id=${idMol}&target_chembl_id=${idAlvo}`
    + `&standard_type__in=IC50,Kd,Ki,EC50&format=json&limit=${quantas}`;
  const j = await pega(url);
  const lista = j?.activities;
  if (!Array.isArray(lista)) { cacheAtiv.set(ch, null); return null; }
  const saida: Atividade[] = lista.map((a: any) => ({
    tipo: a.standard_type || "",
    valor: a.standard_value != null ? Number(a.standard_value) : null,
    unidade: a.standard_units || null,
    alvo: a.target_pref_name || "",
    doc: a.document_chembl_id || null,
  }));
  cacheAtiv.set(ch, saida);
  return saida;
}

export const linkMol = (id: string): string => `https://www.ebi.ac.uk/chembl/compound_report_card/${id}/`;
export const linkDoc = (id: string): string => `https://www.ebi.ac.uk/chembl/document_report_card/${id}/`;

export function rotuloFase(f: number | null): string {
  if (f === null) return "not in the clinic";
  if (f >= 4) return "approved drug";
  if (f >= 1) return `clinical phase ${f}`;
  return "preclinical";
}
