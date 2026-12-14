// O dossiê. Como fazer, como agiria e como levar adiante, escrito pelo Gemini a partir do que a página já mediu
import { conversar, temChave } from "./gemini";
import { t, lang, aoTrocar } from "./idioma";

export interface Contexto {
  smiles: string; alvo: string; alvoNome: string; pdb: string;
  sas: number; toxP: number; toxA: string; af: number;
  formula: string; mw: number; aneis: number; bolso: string[];
  reais: { nome: string; sim: number; fase: string }[];
  previsto: { id: string; conf: number } | null;
}

const SECOES = [["make", "dos.make"], ["act", "dos.act"], ["build", "dos.build"]] as const;

function sistema(c: Contexto): string {
  const idioma = lang === "pt" ? "Responda em português do Brasil." : "Answer in English.";
  return `You are a medicinal chemist reading one candidate molecule from Synthra, a browser demo that writes molecules with a small transformer.
${idioma}
Be concrete and specific to THIS molecule and target. Name real reactions, real reagent classes, real residues and real assays. Never invent a measured number: the only numbers you may state are the ones given below, and you must say where each came from. Plain words, no hype, no marketing. Do not claim the molecule works.

MOLECULE
SMILES ${c.smiles}
formula ${c.formula}, mass ${c.mw.toFixed(1)}, rings ${c.aneis}

TARGET
${c.alvoNome} (Davis name ${c.alvo}), crystal structure ${c.pdb}
pocket residues from that structure: ${c.bolso.slice(0, 18).join(", ") || "not loaded"}
${c.previsto ? `AlphaFold predicted structure ${c.previsto.id}, mean pLDDT ${c.previsto.conf.toFixed(1)}` : ""}

WHAT THIS PAGE MEASURED
synthesizability score ${c.sas.toFixed(2)} of 10, lower is easier, a model that reproduces the RDKit sascorer
toxicity alert ${Math.round(c.toxP)}th percentile on the ${c.toxA} assay of Tox21, higher means more flagged
affinity ${Math.round(c.af)}th percentile against ZINC molecules on this target, from a weak model, concordance index about 0.70
${c.reais.length ? `nearest real compounds in ChEMBL: ${c.reais.map(r => `${r.nome} (Tanimoto ${r.sim.toFixed(2)}, ${r.fase})`).join("; ")}` : "no close real compound found in ChEMBL"}

Write exactly three sections, separated by a line containing only ---
1. HOW TO MAKE IT. A plausible route in three or four numbered steps backwards from the SMILES, naming the disconnection and the reaction type for each, the likely starting materials you can buy, and the step you expect to fail first and why.
2. HOW IT WOULD ACT. Which fragment would sit where in the pocket, which named residues it could reach, what it would have to beat, and the single most likely reason it does nothing.
3. HOW TO TAKE IT FURTHER. The cheapest experiment that would kill the idea fastest, then the order of the next ones, with rough scale and what each would cost in time.
No headings inside a section, no bold, no bullet symbols other than 1. 2. 3. inside section one. Six sentences per section at most.`;
}

export function montarDossie(raiz: HTMLElement, pegaContexto: () => Contexto | null) {
  const cx = document.createElement("section");
  cx.id = "dossie"; cx.className = "dir";
  cx.innerHTML = `
    <h4 data-i18n="dos.title"></h4>
    <button class="btn cheio" id="d-abrir" data-i18n="dos.open"></button>
    <p class="nota" id="d-estado"></p>
    <div id="d-corpo"></div>
    <div id="d-chat" hidden>
      <h4 data-i18n="dos.ask"></h4>
      <div id="d-fala"></div>
      <form id="d-form"><input id="d-txt" autocomplete="off" data-i18n-ph="chat.placeholder"><button class="btn" data-i18n="dos.send"></button></form>
    </div>
    <p class="nota aviso" data-i18n="dos.warn"></p>`;
  raiz.querySelector(".bancada")?.append(cx);
  const $ = <T extends HTMLElement>(id: string) => cx.querySelector("#" + id) as T;
  const estado = $("d-estado"), corpo = $("d-corpo"), chat = $("d-chat"), fala = $("d-fala");
  let aborto: AbortController | null = null, dossieTxt = "", feitoDe = "";

  function secoes(txt: string): void {
    const partes = txt.split(/\n-{3,}\n/);
    corpo.replaceChildren(...SECOES.map(([, k], i) => {
      const d = document.createElement("div"); d.className = "secao";
      const h = document.createElement("h5"); h.textContent = t(k);
      const p = document.createElement("p"); p.textContent = (partes[i] || "").trim().replace(/^\s*\d\.\s*[A-Z ]+\.?\s*/, "");
      d.append(h, p); return d;
    }));
  }
  async function escrever(): Promise<void> {
    const c = pegaContexto();
    if (!c || !c.smiles) { estado.textContent = t("dos.first"); return; }
    if (!temChave()) { estado.textContent = t("dos.need"); return; }
    aborto?.abort(); aborto = new AbortController();
    estado.textContent = t("dos.working"); cx.classList.add("ocupado");
    dossieTxt = ""; feitoDe = c.smiles;
    try {
      for await (const p of conversar(sistema(c), [{ papel: "user", texto: "Write the dossier." }], aborto.signal)) {
        dossieTxt += p; secoes(dossieTxt);
      }
      estado.textContent = ""; chat.hidden = false;
      $("d-abrir").textContent = t("dos.again");
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      estado.textContent = `${t("dos.fail")}, ${(e as Error).message}`;
    } finally { cx.classList.remove("ocupado"); }
  }
  $("d-abrir").addEventListener("click", escrever);

  const historia: { papel: "user" | "model"; texto: string }[] = [];
  $("d-form").addEventListener("submit", async ev => {
    ev.preventDefault();
    const caixa = $<HTMLInputElement>("d-txt"), q = caixa.value.trim();
    const c = pegaContexto();
    if (!q || !c) return;
    caixa.value = "";
    const meu = document.createElement("p"); meu.className = "eu"; meu.textContent = q; fala.append(meu);
    const dele = document.createElement("p"); dele.className = "ele"; fala.append(dele);
    fala.scrollTop = fala.scrollHeight;
    historia.push({ papel: "user", texto: q });
    try {
      let acc = "";
      for await (const p of conversar(sistema(c) + "\n\nYou already wrote this dossier:\n" + dossieTxt + "\n\nNow answer follow up questions in two or three sentences.", historia)) {
        acc += p; dele.textContent = acc; fala.scrollTop = fala.scrollHeight;
      }
      historia.push({ papel: "model", texto: acc });
    } catch (e) { dele.textContent = `${t("dos.fail")}, ${(e as Error).message}`; }
  });
  aoTrocar(() => { if (dossieTxt) secoes(dossieTxt); });
  return {
    novaMolecula() { if (feitoDe && feitoDe !== (pegaContexto()?.smiles || "")) { corpo.replaceChildren(); chat.hidden = true; estado.textContent = ""; $("d-abrir").textContent = t("dos.open"); historia.length = 0; } },
    parar() { aborto?.abort(); cx.remove(); },
    el: cx,
  };
}
