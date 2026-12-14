// Adaptador: transforma uma sessão da bancada num fluxo de eventos e desenha com o
// pretty-events, de Moulik Agarwal, licença MIT, vendorizado em src/kit.
// Cada molécula escrita é um evento, cada triagem é um consumidor que entrega ou falha.
import { createScene } from "./kit/scene.ts";
import { temaSynthra } from "./tema";
import { buildTimeline } from "./kit/stream/timeline.ts";
import type { Callout, Delivery, OutboxPreset, Phase, RawEvent, Scene } from "./kit/types.ts";

export interface MolEvento {
  smiles: string;
  sas: number;
  toxP: number;
  afP: number;
  familia: string;
  topKin: string;
  reais: number;
}

const TRIAGENS = ["SynthScore", "Tox21Alert", "DavisAffinity", "ChEMBLLookup"];
// cada molécula ganha uma composição diferente
const HEROIS = ["orbit", "arc", "arc-right"] as const;

export function cenaConsola(
  cv: HTMLCanvasElement, mols: MolEvento[], alvoNome: string, W: number, H: number, feitio = 0,
): Scene | null {
  if (!mols.length || W < 40 || H < 40) return null;
  const dur = Math.max(8, Math.min(26, mols.length * 1.6));
  const created: RawEvent[] = [];
  const deliveries: Delivery[] = [];
  mols.forEach((m, i) => {
    const t = (i / mols.length) * dur * .88 + .2;
    const base = { group: m.familia, type: `${m.familia}.${m.topKin.toLowerCase().replace(/[^a-z0-9]+/g, "")}`, id: i };
    created.push({ ...base, t });
    deliveries.push({ ...base, t: t + .16, ok: m.sas <= 4.5, latency: 18 + m.sas * 24, handler: "SynthScore" });
    deliveries.push({ ...base, t: t + .3, ok: m.toxP < 70, latency: 10 + m.toxP, handler: "Tox21Alert" });
    deliveries.push({ ...base, t: t + .48, ok: m.afP >= 50, latency: 35 + (100 - m.afP), handler: "DavisAffinity" });
    if (m.reais > 0) {
      deliveries.push({ ...base, t: t + .74, ok: true, latency: 120 + m.reais * 30, handler: "ChEMBLLookup" });
    }
  });
  const timeline = buildTimeline({ created, deliveries, handlers: TRIAGENS, tick: .25 });

  const bons = mols.filter(m => m.sas <= 4.5 && m.toxP < 70 && m.afP >= 50).length;
  const ancorados = mols.filter(m => m.reais > 0).length;
  const fases: Phase[] = [
    { name: "WRITE", at: 0 },
    { name: "SCREEN", at: dur * .22 },
    { name: "GROUND", at: dur * .52 },
    { name: "RANK", at: dur * .78 },
  ];
  const chamadas: Callout[] = [
    {
      t0: dur * .08, t1: dur * .34, title: "GENERATOR",
      lines: ["819,328 parameters, four layers", "one SMILES symbol at a time, in this browser"],
      anchor: { inner: -.4 }, box: [.62, .1],
    },
    {
      t0: dur * .38, t1: dur * .62, title: "SCREENING",
      lines: ["SynthScore, Tox21 alert, Davis affinity", `${bons} of ${mols.length} passed all three`],
      anchor: { inner: -.08 }, box: [.6, .26],
    },
    {
      t0: dur * .64, t1: dur * .92, title: "GROUNDED IN CHEMBL",
      lines: [`${ancorados} of ${mols.length} matched a real compound`, "measured in a laboratory, not by the model"],
      anchor: { inner: -.2 }, box: [.63, .6],
    },
  ];
  const preset: OutboxPreset = {
    name: "synthra",
    duration: dur,
    title: "SYNTHRA / LAB",
    subtitle: `${alvoNome} · ${mols.length} molecules written in this browser`,
    focus: mols[0].familia,
    scale: 3,
    counterBase: 0,
    visuals: { base: 6, extra: 18 },
    phases: fases,
    callouts: chamadas,
    timeline: () => timeline,
  };
  try {
    return createScene(cv, {
      preset, theme: temaSynthra, width: Math.round(W), height: Math.round(H),
      fps: 60, hero: HEROIS[feitio % HEROIS.length], panels: "auto", seed: 11 + feitio * 7, inset: "26,24,26,252",
    });
  } catch {
    return null;
  }
}
