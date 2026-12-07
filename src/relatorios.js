// Relatórios internos de precificação (Excel e PDF), por seção ou completos.
import * as XLSX from 'xlsx';
import { salvarArquivo } from './salvar.js';
import { resumo, custoLinha, custoMO, hhMO, numeroProposta, CATEGORIAS, dataBR, r2 } from './calc.js';

export const SECOES = {
  materiais: 'Materiais',
  mo: 'Mão de obra',
  custos: 'Serviços, instalações e operacional',
  resumo: 'Resumo e preço de venda',
};

const n2 = (v) => r2(v);

function tabelasDe(p, secao) {
  const R = resumo(p);
  if (secao === 'materiais') {
    return [{
      titulo: 'Materiais',
      cab: ['Código', 'Descrição', 'Un.', 'Qtd.', 'Custo unit. (R$)', 'Custo total (R$)', 'Sai na proposta'],
      num: [3, 4, 5],
      linhas: p.materiais.map((l) => [l.codigo || '—', l.desc, l.un, Number(l.qtd) || 0, n2(l.unit), n2(custoLinha(l)), l.naProposta ? 'Sim' : 'Não']),
      total: ['', 'Custo direto de materiais', '', '', '', n2(R.custo.mat), ''],
    }];
  }
  if (secao === 'mo') {
    return [{
      titulo: 'Mão de obra',
      cab: ['Função', 'Qtd.', 'Dias', 'h/dia', 'HH', 'R$/HH', 'Custo (R$)'],
      num: [1, 2, 3, 4, 5, 6],
      linhas: p.custos.mo.map((l) => (l.manual
        ? [l.funcao + ' (valor fechado)', '', '', '', '', '', n2(custoMO(l))]
        : [l.funcao, Number(l.qtd) || 0, Number(l.dias) || 0, Number(l.horasDia) || 0, n2(hhMO(l)), n2(l.valorHH), n2(custoMO(l))])),
      total: ['Custo direto de mão de obra', '', '', '', n2(R.hh), '', n2(R.custo.mo)],
    }];
  }
  if (secao === 'custos') {
    return [['st', 'Serviços técnicos'], ['inst', 'Instalações provisórias e equipamentos'], ['op', 'Operacional']].map(([k, t]) => ({
      titulo: t,
      cab: ['Descrição', 'Un.', 'Qtd.', 'Custo unit. (R$)', 'Custo total (R$)'],
      num: [2, 3, 4],
      linhas: p.custos[k].map((l) => [l.desc, l.un, Number(l.qtd) || 0, n2(l.unit), n2(custoLinha(l))]),
      total: ['Subtotal', '', '', '', n2(R.custo[k])],
    }));
  }
  // resumo
  return [
    {
      titulo: 'Formação do preço',
      cab: ['Parâmetro', 'Valor'],
      num: [1],
      linhas: [['Risco + despesas ADM (%)', Number(p.bdi.risco) || 0], ['Lucro (%)', Number(p.bdi.lucro) || 0], ['Impostos (%)', Number(p.bdi.imp) || 0],
        ['Divisor (1 − soma)', Math.round(R.divisor * 10000) / 10000], ['Fator de venda', Math.round(R.fator * 10000) / 10000]],
    },
    {
      titulo: 'Resumo por categoria',
      cab: ['Categoria', 'Item da proposta', 'Custo direto (R$)', 'Preço de venda (R$)', '% do preço'],
      num: [2, 3, 4],
      linhas: CATEGORIAS.map((c) => [c.nome, `Item ${c.item}`, n2(R.custo[c.k]), n2(R.venda[c.k]), R.total ? Math.round((R.venda[c.k] / R.total) * 1000) / 10 : 0]),
      total: ['Total', '', n2(R.custoTotal), n2(R.total), 100],
    },
    {
      titulo: 'Proposta comercial (item 12)',
      cab: ['Item', 'Descrição', 'Valor (R$)'],
      num: [2],
      linhas: p.itensComerciais.map((d, i) => [i + 1, d, R.itens[i]]),
      total: ['', 'PREÇO GLOBAL (impostos inclusos)', R.total],
    },
  ];
}

const cabecalho = (p) => [
  `Precificação detalhada – DOCUMENTO INTERNO (contém custos)`,
  `Proposta ${numeroProposta(p)} · ${p.rev} · ${p.dados.cliente || ''}`,
  `${p.dados.titulo || ''}`,
  `Gerado em ${dataBR(new Date().toISOString().slice(0, 10))}`,
];

const nomeBase = (p, secoes) => `${numeroProposta(p).replace(/\//g, '-')}_${p.rev}_precificacao_${secoes.length > 1 ? 'completa' : secoes[0]}`;

export async function exportarExcel(p, secoes) {
  const wb = XLSX.utils.book_new();
  secoes.forEach((sec) => {
    const aoa = cabecalho(p).map((t) => [t]);
    aoa.push([]);
    tabelasDe(p, sec).forEach((t) => {
      aoa.push([t.titulo]);
      aoa.push(t.cab);
      t.linhas.forEach((l) => aoa.push(l));
      if (t.total) aoa.push(t.total);
      aoa.push([]);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 48 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 14 }];
    Object.keys(ws).forEach((k) => { if (k[0] !== '!' && typeof ws[k].v === 'number') ws[k].z = '#,##0.00'; });
    XLSX.utils.book_append_sheet(wb, ws, SECOES[sec].slice(0, 31));
  });
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  await salvarArquivo(nomeBase(p, secoes) + '.xlsx', new Blob([out]));
}

const fmt = (v, isNum) => (isNum && typeof v === 'number' ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(v ?? ''));

export async function exportarPDFPrecificacao(p, secoes) {
  const [{ default: pdfMake }, { default: pdfFonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  pdfMake.vfs = pdfFonts && pdfFonts.pdfMake ? pdfFonts.pdfMake.vfs : pdfFonts;
  const [l1, l2, l3, l4] = cabecalho(p);
  const content = [
    { text: l1, fontSize: 9, bold: true, color: '#8A1C0B' },
    { text: l2, fontSize: 14, bold: true, margin: [0, 4, 0, 0] },
    { text: l3, fontSize: 10, color: '#404040' },
    { text: l4, fontSize: 8.5, color: '#595959', margin: [0, 0, 0, 10] },
  ];
  secoes.forEach((sec) => {
    content.push({ text: SECOES[sec], fontSize: 13, bold: true, margin: [0, 10, 0, 4] });
    tabelasDe(p, sec).forEach((t) => {
      if (tabelasDe(p, sec).length > 1 || t.titulo !== SECOES[sec]) content.push({ text: t.titulo, fontSize: 10.5, bold: true, margin: [0, 6, 0, 3] });
      const body = [t.cab.map((h, i) => ({ text: h, bold: true, color: '#fff', fillColor: '#141414', alignment: t.num.includes(i) ? 'right' : 'left', fontSize: 8.5 }))];
      t.linhas.forEach((l) => body.push(l.map((v, i) => ({ text: fmt(v, t.num.includes(i)), alignment: t.num.includes(i) ? 'right' : 'left', fontSize: 8.5, fillColor: '#F3F3F3' }))));
      if (t.total) body.push(t.total.map((v, i) => ({ text: fmt(v, t.num.includes(i)), bold: true, alignment: t.num.includes(i) ? 'right' : 'left', fontSize: 8.5, fillColor: '#FFF2CC' })));
      content.push({ table: { headerRows: 1, widths: t.cab.map((_, i) => (i === (t.cab[0] === 'Código' || t.cab[0] === 'Item' ? 1 : 0) ? '*' : 'auto')), body },
        layout: { hLineColor: () => '#D9D9D9', vLineColor: () => '#D9D9D9', hLineWidth: () => 0.5, vLineWidth: () => 0.5 }, margin: [0, 0, 0, 8] });
    });
  });
  const dd = {
    pageSize: 'A4', pageOrientation: 'landscape', pageMargins: [36, 36, 36, 40], content,
    footer: (pg, tot) => ({ columns: [{ text: `${numeroProposta(p)} ${p.rev} · precificação interna`, fontSize: 8, color: '#595959' }, { text: `Página ${pg} de ${tot}`, alignment: 'right', fontSize: 8, color: '#595959' }], margin: [36, 12, 36, 0] }),
  };
  const blob = await new Promise((res) => pdfMake.createPdf(dd).getBlob(res));
  await salvarArquivo(nomeBase(p, secoes) + '.pdf', blob);
}
