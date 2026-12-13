import "./style.css";
import { montarHero } from "./hero";
import { montarBancada } from "./bancada";

const app = document.getElementById("app") as HTMLElement;
let limpar: (() => void) | null = null;

function rota(): void {
  if (limpar) limpar();
  app.textContent = "";
  window.scrollTo(0, 0);
  limpar = location.hash === "#bancada" ? montarBancada(app) : montarHero(app);
}

window.addEventListener("hashchange", rota);
rota();
