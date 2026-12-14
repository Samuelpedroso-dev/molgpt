// Configurações. Idioma, chave do Gemini e o quanto a página se mexe
import { t, lang, setLang, aplicar, Lang } from "./idioma";
import { chave, guardarChave } from "./gemini";

export interface Ajustes { densidade: number; calma: boolean }
const G = "synthra:ajustes";
export const ajustes: Ajustes = { densidade: 1, calma: matchMedia("(prefers-reduced-motion: reduce)").matches, ...(JSON.parse(localStorage.getItem(G) || "{}")) };
const salvar = () => localStorage.setItem(G, JSON.stringify(ajustes));
const ouvintes: ((a: Ajustes) => void)[] = [];
export const aoAjustar = (f: (a: Ajustes) => void) => ouvintes.push(f);
const avisar = () => { salvar(); ouvintes.forEach(f => f(ajustes)); };

export function montarConfig(raiz: HTMLElement) {
  const b = document.createElement("button");
  b.id = "b-config"; b.className = "btn suave"; b.setAttribute("aria-haspopup", "dialog");
  b.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg><span data-i18n="lab.settings"></span>`;
  const d = document.createElement("dialog");
  d.id = "config";
  d.innerHTML = `
    <h3 data-i18n="lab.settings"></h3>
    <label class="linha2"><span data-i18n="lab.language"></span>
      <select id="c-lang"><option value="en">English</option><option value="pt">Português</option></select></label>
    <label class="linha2"><span data-i18n="lab.key"></span></label>
    <div class="chave"><input id="c-key" type="password" autocomplete="off" spellcheck="false" placeholder="AIza...">
      <button class="btn" id="c-save" data-i18n="lab.keySave"></button></div>
    <p class="nota" id="c-keyn" data-i18n="lab.keyHelp"></p>
    <button class="btn suave" id="c-clear" data-i18n="lab.keyClear"></button>
    <label class="linha2"><span data-i18n="lab.density"></span>
      <input id="c-dens" type="range" min="0.3" max="1" step="0.1"></label>
    <label class="linha2"><span data-i18n="lab.motion"></span>
      <input id="c-calma" type="checkbox"></label>
    <form method="dialog"><button class="btn cheio" data-i18n="lab.close"></button></form>`;
  raiz.append(b, d);
  const q = <T extends HTMLElement>(id: string) => d.querySelector("#" + id) as T;
  const key = q<HTMLInputElement>("c-key"), dens = q<HTMLInputElement>("c-dens"), calma = q<HTMLInputElement>("c-calma");
  q<HTMLSelectElement>("c-lang").value = lang;
  dens.value = String(ajustes.densidade); calma.checked = ajustes.calma;
  if (chave()) q("c-keyn").textContent = t("lab.keySaved");
  b.addEventListener("click", () => d.showModal());
  q("c-lang").addEventListener("change", e => setLang((e.target as HTMLSelectElement).value as Lang));
  q("c-save").addEventListener("click", () => { guardarChave(key.value); key.value = ""; q("c-keyn").textContent = t("lab.keySaved"); });
  q("c-clear").addEventListener("click", () => { guardarChave(""); key.value = ""; q("c-keyn").textContent = t("lab.keyHelp"); });
  dens.addEventListener("input", () => { ajustes.densidade = parseFloat(dens.value); avisar(); });
  calma.addEventListener("change", () => { ajustes.calma = calma.checked; avisar(); });
  aplicar(d); aplicar(b);
  return () => { b.remove(); d.remove(); };
}
