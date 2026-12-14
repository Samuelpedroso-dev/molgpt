// Dois idiomas. A chave vai no atributo data-i18n do elemento
type Dic = Record<string, string>;
const EN: Dic = {
  "lab.target": "Target protein", "lab.ask": "Describe what you want", "lab.search": "Search for one",
  "lab.generate": "Generate molecule", "lab.keep": "Keep generating", "lab.back": "Back",
  "lab.design": "Design", "lab.temp": "Temperature", "lab.band": "Lipophilicity band",
  "lab.screening": "Screening", "lab.synth": "Synthesizability", "lab.tox": "Toxicity alert",
  "lab.aff": "Affinity percentile", "lab.grounding": "Grounding in real data", "lab.more": "More about the molecule",
  "lab.heavy": "Heavy atoms", "lab.hbond": "Donors, acceptors", "lab.formula": "Formula", "lab.mass": "Mass", "lab.rings": "Rings",
  "lab.where": "Where it acts", "lab.session": "This session", "lab.map": "Candidate map", "lab.origin": "Where each piece comes from",
  "lab.settings": "Settings", "lab.language": "Language", "lab.key": "Gemini API key",
  "lab.keyHelp": "Kept in this browser only, never sent anywhere but Google. Get one free at aistudio.google.com.",
  "lab.keySave": "Save key", "lab.keyClear": "Forget key", "lab.keySaved": "Key saved in this browser",
  "lab.motion": "Reduce motion", "lab.density": "Particle density", "lab.close": "Close",
  "dos.title": "Dossier", "dos.make": "How to make it", "dos.act": "How it would act", "dos.build": "How to take it further",
  "dos.ask": "Ask about this molecule", "dos.send": "Ask", "dos.need": "Add a Gemini key in settings to open the dossier.",
  "dos.open": "Write the dossier", "dos.working": "Gemini is reading the molecule", "dos.again": "Write it again",
  "dos.warn": "Written by a language model from the data on this page. Not a protocol, not advice, not verified in a laboratory.",
  "dos.first": "Generate a molecule first.", "dos.fail": "Gemini did not answer",
  "af.title": "Predicted structure", "af.conf": "mean confidence", "af.src": "AlphaFold DB, EMBL EBI",
  "chat.placeholder": "Why these two rings?",
};
const PT: Dic = {
  "lab.target": "Proteína alvo", "lab.ask": "Descreva o que você quer", "lab.search": "Procurar uma",
  "lab.generate": "Gerar molécula", "lab.keep": "Continuar gerando", "lab.back": "Voltar",
  "lab.design": "Projeto", "lab.temp": "Temperatura", "lab.band": "Faixa de lipofilia",
  "lab.screening": "Triagem", "lab.synth": "Facilidade de síntese", "lab.tox": "Alerta de toxicidade",
  "lab.aff": "Percentil de afinidade", "lab.grounding": "Ancoragem em dados reais", "lab.more": "Mais sobre a molécula",
  "lab.heavy": "Átomos pesados", "lab.hbond": "Doadores, aceptores", "lab.formula": "Fórmula", "lab.mass": "Massa", "lab.rings": "Anéis",
  "lab.where": "Onde atua", "lab.session": "Esta sessão", "lab.map": "Mapa de candidatos", "lab.origin": "De onde vem cada peça",
  "lab.settings": "Configurações", "lab.language": "Idioma", "lab.key": "Chave da API do Gemini",
  "lab.keyHelp": "Guardada só neste navegador, enviada apenas ao Google. Pegue uma de graça em aistudio.google.com.",
  "lab.keySave": "Salvar chave", "lab.keyClear": "Esquecer chave", "lab.keySaved": "Chave salva neste navegador",
  "lab.motion": "Reduzir movimento", "lab.density": "Densidade de partículas", "lab.close": "Fechar",
  "dos.title": "Dossiê", "dos.make": "Como fazer", "dos.act": "Como agiria", "dos.build": "Como levar adiante",
  "dos.ask": "Pergunte sobre esta molécula", "dos.send": "Perguntar", "dos.need": "Coloque uma chave do Gemini nas configurações para abrir o dossiê.",
  "dos.open": "Escrever o dossiê", "dos.working": "O Gemini está lendo a molécula", "dos.again": "Escrever de novo",
  "dos.warn": "Escrito por um modelo de linguagem a partir dos dados desta página. Não é protocolo, não é conselho e não foi verificado em laboratório.",
  "dos.first": "Gere uma molécula primeiro.", "dos.fail": "O Gemini não respondeu",
  "af.title": "Estrutura prevista", "af.conf": "confiança média", "af.src": "Banco AlphaFold, EMBL EBI",
  "chat.placeholder": "Por que esses dois anéis?",
};
const DICS: Record<string, Dic> = { en: EN, pt: PT };
export type Lang = "en" | "pt";
export let lang: Lang = (localStorage.getItem("synthra:lang") as Lang) || (navigator.language.startsWith("pt") ? "pt" : "en");
export const t = (k: string): string => DICS[lang][k] ?? DICS.en[k] ?? k;
export function setLang(l: Lang): void { lang = l; localStorage.setItem("synthra:lang", l); aplicar(); ouvintes.forEach(f => f()); }
const ouvintes: (() => void)[] = [];
export const aoTrocar = (f: () => void) => ouvintes.push(f);
export function aplicar(raiz: ParentNode = document): void {
  raiz.querySelectorAll<HTMLElement>("[data-i18n]").forEach(el => (el.textContent = t(el.dataset.i18n!)));
  raiz.querySelectorAll<HTMLElement>("[data-i18n-ph]").forEach(el => el.setAttribute("placeholder", t(el.dataset.i18nPh!)));
  document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
}
