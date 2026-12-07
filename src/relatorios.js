// Relatórios internos de precificação (Excel e PDF), por seção ou completos.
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
        ['Divisor (1 − soma)', R.divisor.toFixed(4).replace('.', ',')], ['Fator de venda (1 ÷ divisor)', R.fator.toFixed(4).replace('.', ',')]],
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
      cab: ['Item e descrição', 'Valor (R$)'],
      num: [1],
      linhas: p.itensComerciais.map((d, i) => [`${i + 1} – ${d}`, R.itens[i]]),
      total: ['PREÇO GLOBAL (impostos inclusos)', R.total],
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

async function logoBase64() {
  const b = await (await fetch('./logo-thunder.png')).blob();
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
}

export async function exportarExcel(p, secoes) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Thunder Soluções Industriais';
  const logoId = wb.addImage({ base64: await logoBase64(), extension: 'png' });
  const PRETO = 'FF141414', CINZA = 'FFF3F3F3', CREME = 'FFFFF2CC', BORDA = { style: 'thin', color: { argb: 'FFD9D9D9' } };
  const borda = { top: BORDA, left: BORDA, bottom: BORDA, right: BORDA };
  const [l1, l2, l3, l4] = cabecalho(p);
  secoes.forEach((sec) => {
    const ws = wb.addWorksheet(SECOES[sec].slice(0, 31), { views: [{ showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
    ws.columns = (sec === 'materiais' ? [12, 60, 8, 10, 16, 18, 14] : [60, 16, 14, 18, 18, 18, 16]).map((width) => ({ width }));
    ws.addImage(logoId, { tl: { col: 0, row: 0 }, ext: { width: 200, height: 45 } });
    ws.getRow(1).height = 22; ws.getRow(2).height = 22;
    ws.getCell('C1').value = l1; ws.getCell('C1').font = { bold: true, color: { argb: 'FF8A1C0B' }, size: 9 };
    ws.getCell('C2').value = l2; ws.getCell('C2').font = { bold: true, size: 13 };
    ws.getCell('C3').value = l3; ws.getCell('C3').font = { size: 10, color: { argb: 'FF404040' } };
    ws.getCell('C4').value = l4; ws.getCell('C4').font = { size: 9, color: { argb: 'FF595959' } };
    ws.getCell('A5').value = SECOES[sec]; ws.getCell('A5').font = { bold: true, size: 14 };
    ws.getRow(5).height = 24;
    let r = 7;
    tabelasDe(p, sec).forEach((t) => {
      ws.getCell(r, 1).value = t.titulo; ws.getCell(r, 1).font = { bold: true, size: 11 }; r += 1;
      const cab = ws.getRow(r);
      t.cab.forEach((h, i) => { const c = cab.getCell(i + 1); c.value = h; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PRETO } }; c.border = borda; c.alignment = { vertical: 'middle', horizontal: t.num.includes(i) ? 'right' : 'left', wrapText: true }; });
      cab.height = 32; r += 1;
      const linha = (vals, fill, bold) => {
        const row = ws.getRow(r);
        vals.forEach((v, i) => { const c = row.getCell(i + 1); c.value = v === '' ? null : v; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } }; c.border = borda; c.font = { bold: !!bold };
          c.alignment = { vertical: 'top', horizontal: t.num.includes(i) ? 'right' : 'left', wrapText: true }; if (typeof v === 'number' && t.num.includes(i)) c.numFmt = '#,##0.00'; });
        r += 1;
      };
      t.linhas.forEach((l) => linha(l, CINZA));
      if (t.total) linha(t.total, CREME, true);
      r += 1;
    });
  });
  const buf = await wb.xlsx.writeBuffer();
  await salvarArquivo(nomeBase(p, secoes) + '.xlsx', new Blob([buf]));
}

const fmt = (v, isNum) => (isNum && typeof v === 'number' ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(v ?? ''));

export async function exportarPDFPrecificacao(p, secoes) {
  const [{ default: pdfMake }, { default: pdfFonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  pdfMake.vfs = pdfFonts && pdfFonts.pdfMake ? pdfFonts.pdfMake.vfs : pdfFonts;
  const [l1, l2, l3, l4] = cabecalho(p);
  const logo = await logoBase64();
  const content = [
    { columns: [{ image: logo, width: 150 }, { text: l1, fontSize: 9, bold: true, color: '#8A1C0B', alignment: 'right', margin: [0, 10, 0, 0] }] },
    { canvas: [{ type: 'rect', x: 0, y: 0, w: 60, h: 3, color: '#FFC22F' }], margin: [0, 8, 0, 6] },
    { text: l2, fontSize: 14, bold: true, margin: [0, 4, 0, 0] },
    { text: l3, fontSize: 10, color: '#404040' },
    { text: l4, fontSize: 8.5, color: '#595959', margin: [0, 0, 0, 10] },
  ];
  secoes.forEach((sec, si) => {
    content.push({ text: SECOES[sec], fontSize: 13, bold: true, margin: [0, 10, 0, 4], pageBreak: si > 0 ? 'before' : undefined });
    tabelasDe(p, sec).forEach((t) => {
      if (tabelasDe(p, sec).length > 1 || t.titulo !== SECOES[sec]) content.push({ text: t.titulo, fontSize: 10.5, bold: true, margin: [0, 6, 0, 3] });
      const body = [t.cab.map((h, i) => ({ text: h, bold: true, color: '#fff', fillColor: '#141414', alignment: t.num.includes(i) ? 'right' : 'left', fontSize: 8.5 }))];
      t.linhas.forEach((l) => body.push(l.map((v, i) => ({ text: fmt(v, t.num.includes(i)), alignment: t.num.includes(i) ? 'right' : 'left', fontSize: 8.5, fillColor: '#F3F3F3' }))));
      if (t.total) body.push(t.total.map((v, i) => ({ text: fmt(v, t.num.includes(i)), bold: true, alignment: t.num.includes(i) ? 'right' : 'left', fontSize: 8.5, fillColor: '#FFF2CC' })));
      content.push({ table: { headerRows: 1, widths: t.cab.map((_, i) => (i === (t.cab[0] === 'Código' ? 1 : 0) ? '*' : 'auto')), body },
        layout: { hLineColor: () => '#D9D9D9', vLineColor: () => '#D9D9D9', hLineWidth: () => 0.5, vLineWidth: () => 0.5 }, margin: [0, 0, 0, 8] });
    });
  });
  const dd = {
    pageSize: 'A4', pageOrientation: 'landscape', pageMargins: [36, 40, 36, 40], content,
    header: (pg) => (pg === 1 ? null : { image: logo, width: 80, margin: [36, 12, 0, 0] }),
    footer: (pg, tot) => ({ columns: [{ text: `${numeroProposta(p)} ${p.rev} · precificação interna`, fontSize: 8, color: '#595959' }, { text: `Página ${pg} de ${tot}`, alignment: 'right', fontSize: 8, color: '#595959' }], margin: [36, 12, 36, 0] }),
  };
  const blob = await new Promise((res) => pdfMake.createPdf(dd).getBlob(res));
  await salvarArquivo(nomeBase(p, secoes) + '.pdf', blob);
}
