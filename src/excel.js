import * as XLSX from 'xlsx';
import { FAMILIAS, UNIDADES } from './seed.js';
import { salvarArquivo, carregarBinario } from './salvar.js';
import { hojeISO, toISO } from './calc.js';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const COLS = {
  codigo: ['codigo', 'cod'],
  familia: ['familia'],
  desc: ['descricao e especificacao', 'descricao', 'material', 'material especificacao'],
  un: ['unidade', 'un', 'und'],
  fornecedor: ['fornecedor'],
  preco: ['preco unitario', 'preco unitario r', 'preco', 'valor unitario', 'valor unitario r'],
  dataCotacao: ['data da cotacao', 'data cotacao', 'data'],
  prazo: ['prazo de entrega', 'prazo'],
  obs: ['observacao', 'observacoes', 'obs'],
};

function lerData(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date) return toISO(v);
  if (typeof v === 'number') { const d = XLSX.SSF.parse_date_code(v); return d ? `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}` : ''; }
  const m = String(v).match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return '';
}
function lerNum(v) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/[R$\s]/g, '');
  if (!s) return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) ? n : null;
}

const tokens = (s) => new Set(norm(s).split(' ').filter((t) => t.length > 1));
function parecido(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let i = 0; A.forEach((t) => { if (B.has(t)) i += 1; });
  return i / Math.max(A.size, B.size);
}

export async function lerPlanilha(file) {
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const nome = wb.SheetNames.find((n) => norm(n).includes('materia')) || wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: '' });
  const hi = rows.findIndex((r) => r.some((c) => norm(c).startsWith('descricao')));
  if (hi < 0) throw new Error('Não achei a linha de cabeçalho (coluna “Descrição e especificação”). Use a planilha padrão.');
  const head = rows[hi].map(norm);
  const idx = {};
  for (const [k, nomes] of Object.entries(COLS)) idx[k] = head.findIndex((h) => nomes.includes(h.replace(/ r$/, '')) || nomes.includes(h));
  const out = [];
  rows.slice(hi + 1).forEach((r, i) => {
    const g = (k) => (idx[k] >= 0 ? r[idx[k]] : '');
    if (!String(g('desc')).trim() && !String(g('codigo')).trim()) return;
    out.push({
      linha: hi + i + 2,
      codigo: String(g('codigo')).trim().toUpperCase(),
      familia: String(g('familia')).trim().toUpperCase().slice(0, 3),
      desc: String(g('desc')).trim(),
      un: String(g('un')).trim(),
      fornecedor: String(g('fornecedor')).trim(),
      preco: lerNum(g('preco')),
      dataCotacao: lerData(g('dataCotacao')) || hojeISO(),
      prazo: String(g('prazo')).trim(),
      obs: String(g('obs')).trim(),
    });
  });
  return out;
}

// Monta a prévia: o que cada linha vai fazer.
export function planejarImportacao(linhas, materiais) {
  const contagem = {};
  materiais.forEach((m) => { const [f, n] = m.codigo.split('-'); contagem[f] = Math.max(contagem[f] || 0, Number(n) || 0); });
  const familiasOk = FAMILIAS.map((f) => f[0]);
  return linhas.map((l) => {
    const erros = [];
    if (!l.desc && !l.codigo) erros.push('sem descrição');
    if (l.preco == null) erros.push('preço vazio ou inválido');
    if (l.codigo) {
      const ex = materiais.find((m) => m.codigo === l.codigo);
      if (!ex) return { ...l, acao: 'Erro', motivo: `código ${l.codigo} não existe no cadastro` };
      if (erros.length) return { ...l, acao: 'Erro', motivo: erros.join('; ') };
      return { ...l, acao: 'Atualizar', alvo: l.codigo, motivo: `preço ${ex.preco} → ${l.preco}` };
    }
    if (!l.un) erros.push('sem unidade');
    if (erros.length) return { ...l, acao: 'Erro', motivo: erros.join('; ') };
    const fam = familiasOk.includes(l.familia) ? l.familia : 'DIV';
    let melhor = null, nota = 0;
    materiais.forEach((m) => { const s = parecido(l.desc, m.desc); if (s > nota) { nota = s; melhor = m; } });
    contagem[fam] = (contagem[fam] || 0) + 1;
    const novoCodigo = `${fam}-${String(contagem[fam]).padStart(4, '0')}`;
    if (melhor && nota >= 0.75) return { ...l, familia: fam, acao: 'Revisar', novoCodigo, alvo: melhor.codigo, decisao: 'ignorar', motivo: `parece com ${melhor.codigo} – ${melhor.desc}` };
    return { ...l, familia: fam, acao: 'Novo', novoCodigo, motivo: 'código criado automaticamente' };
  });
}

export function aplicarImportacao(plano, materiais) {
  const lista = materiais.map((m) => ({ ...m, historico: [...(m.historico || [])] }));
  let criados = 0, atualizados = 0;
  const atualizar = (codigo, l) => {
    const m = lista.find((x) => x.codigo === codigo);
    m.historico.push({ preco: m.preco, dataCotacao: m.dataCotacao, fornecedor: m.fornecedor });
    Object.assign(m, { preco: l.preco, dataCotacao: l.dataCotacao, fornecedor: l.fornecedor || m.fornecedor, prazo: l.prazo || m.prazo, obs: l.obs || m.obs });
    atualizados += 1;
  };
  plano.forEach((l) => {
    if (l.acao === 'Atualizar' || (l.acao === 'Revisar' && l.decisao === 'atualizar')) atualizar(l.alvo, l);
    else if (l.acao === 'Novo' || (l.acao === 'Revisar' && l.decisao === 'novo')) {
      lista.push({ codigo: l.novoCodigo, familia: l.familia, desc: l.desc, un: l.un, preco: l.preco, fornecedor: l.fornecedor, dataCotacao: l.dataCotacao, prazo: l.prazo, obs: l.obs, historico: [] });
      criados += 1;
    }
  });
  return { lista, criados, atualizados };
}

export async function exportarCadastro(materiais) {
  const ws = XLSX.utils.aoa_to_sheet([
    ['Código', 'Família', 'Descrição e especificação', 'Unidade', 'Fornecedor', 'Preço unitário (R$)', 'Data da cotação', 'Prazo de entrega', 'Observação'],
    ...materiais.map((m) => [m.codigo, m.familia, m.desc, m.un, m.fornecedor, m.preco, m.dataCotacao ? m.dataCotacao.split('-').reverse().join('/') : '', m.prazo, m.obs]),
  ]);
  ws['!cols'] = [10, 8, 60, 8, 22, 14, 14, 14, 30].map((w) => ({ wch: w }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Materiais');
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  await salvarArquivo('cadastro-materiais-thunder.xlsx', new Blob([out]));
}

export { UNIDADES };

export async function baixarModeloPlanilha() {
  const u8 = await carregarBinario('planilha-padrao-materiais.xlsx');
  await salvarArquivo('planilha-padrao-materiais-thunder.xlsx', new Blob([u8]));
}
