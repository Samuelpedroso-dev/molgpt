// Ponte com o Gemini. A chave é do usuário e fica só neste navegador
const GUARDA = "synthra:gemini";
export const chave = (): string => localStorage.getItem(GUARDA) || "";
export const guardarChave = (k: string): void => { k ? localStorage.setItem(GUARDA, k.trim()) : localStorage.removeItem(GUARDA); };
export const temChave = (): boolean => !!chave();
const MODELO = "gemini-2.5-flash";

export async function* conversar(sistema: string, historia: { papel: "user" | "model"; texto: string }[], sinal?: AbortSignal): AsyncGenerator<string> {
  const k = chave();
  if (!k) throw new Error("sem chave");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:streamGenerateContent?alt=sse&key=${encodeURIComponent(k)}`;
  const corpo = {
    systemInstruction: { parts: [{ text: sistema }] },
    contents: historia.map(h => ({ role: h.papel, parts: [{ text: h.texto }] })),
    generationConfig: { temperature: .55, maxOutputTokens: 2200 },
  };
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo), signal: sinal });
  if (!r.ok || !r.body) {
    let msg = `HTTP ${r.status}`;
    try { msg = (await r.json())?.error?.message || msg; } catch { /* resposta sem json */ }
    throw new Error(msg);
  }
  const leitor = r.body.getReader(), dec = new TextDecoder();
  let resto = "";
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    resto += dec.decode(value, { stream: true });
    const linhas = resto.split("\n"); resto = linhas.pop() || "";
    for (const l of linhas) {
      if (!l.startsWith("data:")) continue;
      const bruto = l.slice(5).trim();
      if (!bruto || bruto === "[DONE]") continue;
      try {
        const j = JSON.parse(bruto);
        const txt = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "";
        if (txt) yield txt;
      } catch { /* pedaço partido, o próximo completa */ }
    }
  }
}
