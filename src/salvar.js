import FileSaver from 'file-saver';

// Salva um arquivo gerado. Dentro do Claude usa a capacidade "downloads";
// fora dele (ex.: Vercel) usa o download normal do navegador.
let dl = null;
async function capacidade() {
  if (dl !== null) return dl;
  try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : false; } catch (e) { dl = false; }
  return dl || false;
}
export async function salvarArquivo(nome, dados) {
  const blob = dados instanceof Blob ? dados : new Blob([dados]);
  const d = await capacidade();
  if (d) {
    try { await d.save({ filename: nome, data: blob }); return true; }
    catch (e) { if (e && e.code === 'declined') return false; if (e && !['unavailable', 'not_granted', 'capability_disabled', 'host_unavailable'].includes(e.code)) throw new Error(e.message || e.code); }
  }
  FileSaver.saveAs(blob, nome);
  return true;
}

// Os binários (.docx, .xlsx) ficam guardados como texto base64 ao lado da página.
export async function carregarBinario(nome) {
  const txt = (await (await fetch(`./${nome}.b64.txt`)).text()).trim();
  const bin = atob(txt);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) u8[i] = bin.charCodeAt(i);
  return u8;
}
