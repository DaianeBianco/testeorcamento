import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { salvarArquivo } from './salvar.js';
import { resumo, num2, numeroProposta, nomeArquivo, dataExtenso, textoValidade } from './calc.js';

pdfMake.vfs = pdfFonts && pdfFonts.pdfMake ? pdfFonts.pdfMake.vfs : pdfFonts;

const PRETO = '#141414', AMARELO = '#FFC22F', CINZA = '#F3F3F3', CREME = '#FFF2CC';

async function dataURL(src) {
  const b = await (await fetch(src)).blob();
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
}

const naoVazio = (a) => (a || []).filter((t) => String(t || '').trim());

function tabela(widths, header, rows, total, aligns = []) {
  const body = [header.map((h, i) => ({ text: h, bold: true, color: '#FFFFFF', fillColor: PRETO, alignment: aligns[i] || 'left', fontSize: 9.5 }))];
  rows.forEach((r) => body.push(r.map((v, i) => ({ text: v, fillColor: CINZA, alignment: aligns[i] || 'left', fontSize: 9 }))));
  if (total) body.push(total.map((v, i) => ({ text: v, bold: true, fillColor: CREME, alignment: aligns[i] || 'left', fontSize: 9 })));
  return {
    table: { headerRows: 1, widths, body, dontBreakRows: true },
    layout: { hLineColor: () => '#D9D9D9', vLineColor: () => '#D9D9D9', hLineWidth: () => 0.6, vLineWidth: () => 0.6, paddingTop: () => 3, paddingBottom: () => 3 },
    margin: [0, 4, 0, 12],
  };
}

async function montarDD(p) {
  const R = resumo(p);
  const [logo, grafico] = await Promise.all([dataURL('./logo-thunder.png'), dataURL('./capa-grafico.png')]);
  const c = [];
  let n = 0;
  const h2 = (t) => c.push({ text: t, style: 'h2' });
  const sec = (t) => { n += 1; h2(`${n} ${t}`); return n; };
  const h3 = (t) => c.push({ text: t, style: 'h3' });
  const para = (t) => c.push({ text: t, style: 'p' });
  const bullets = (arr) => c.push({ ul: arr.map((t) => (typeof t === 'string' ? { text: t } : t)), style: 'ul' });

  // capa
  c.push({ image: grafico, width: 260, absolutePosition: { x: 335, y: 0 } });
  c.push({ image: logo, width: 230, margin: [0, 150, 0, 26] });
  c.push({ canvas: [{ type: 'rect', x: 0, y: 0, w: 60, h: 4, color: AMARELO }], margin: [0, 0, 0, 14] });
  c.push({ text: 'PROPOSTA TÉCNICA E COMERCIAL', fontSize: 24, bold: true, color: PRETO });
  c.push({ text: p.dados.titulo, fontSize: 12, color: '#404040', margin: [0, 8, 0, 4] });
  c.push({ text: `Nº ${numeroProposta(p)} · Revisão ${p.rev}`, fontSize: 12, bold: true, margin: [0, 0, 0, 22] });
  const info = [['A/C', p.dados.ac], ['Contato', p.dados.contato], ['Cliente:', p.dados.cliente], ['Documento de Referência:', p.dados.docRef], ['Revisão da Proposta:', p.rev],
    ['Data de Emissão:', `${p.dados.cidadeEmissao ? p.dados.cidadeEmissao + ', ' : ''}${dataExtenso(p.dados.dataEmissao)}`]];
  c.push({ table: { widths: [150, '*'], body: info.map(([a, b]) => [{ text: a, bold: true, fillColor: CINZA, fontSize: 10 }, { text: b || '', fontSize: 10 }]) },
    layout: { hLineColor: () => '#E5E5E5', vLineColor: () => '#E5E5E5', paddingTop: () => 5, paddingBottom: () => 5 }, pageBreak: 'after' });

  // corpo
  h2('Apresentação institucional');
  naoVazio(p.textos.apresentacao).forEach(para);
  if (p.textos.diferencial) { h3('Nosso diferencial'); para(p.textos.diferencial); }
  if (p.textos.compromisso) { h3('Nosso compromisso'); para(p.textos.compromisso); }
  sec('Apresentação e objeto'); para(p.textos.objeto || '');
  const esc2 = p.escopo.filter((s) => s.titulo || naoVazio(s.itens).length);
  if (esc2.length) { const s = sec('Escopo técnico'); esc2.forEach((e, i) => { if (e.titulo) h3(`${s}.${i + 1} ${e.titulo}`); bullets(naoVazio(e.itens)); }); }
  if (p.normas.length) { sec('Normas e referências técnicas'); c.push(tabela([140, '*'], ['Referência', 'Aplicação'], p.normas.map((x) => [x.ref, x.aplicacao]))); }
  if (p.especificacoes.length) { sec('Especificações técnicas'); c.push(tabela([120, '*'], ['Componente', 'Especificação'], p.especificacoes.map((x) => [x.comp, x.espec]))); }
  const mats = p.materiais.filter((m) => m.naProposta);
  if (mats.length) {
    sec('Descrição e quantificação dos materiais');
    if (p.textos.materiaisIntro) para(p.textos.materiaisIntro);
    c.push(tabela([34, '*', 40, 50], ['Item', 'Material / especificação', 'Un.', 'Qtd.'], mats.map((m, i) => [String(i + 1), m.desc, m.un, String(m.qtd).replace('.', ',')]), null, ['center', 'left', 'center', 'center']));
  }
  if (naoVazio(p.metodologia).length) { sec('Metodologia de execução'); bullets(naoVazio(p.metodologia)); }
  const sem = p.histograma.semanas;
  if (p.histograma.linhas.length) {
    sec('Histograma da mão de obra'); para('Efetivo previsto por semana.');
    const tot = Array.from({ length: sem }, (_, i) => p.histograma.linhas.reduce((a, l) => a + (Number(l.v[i]) || 0), 0));
    c.push(tabela(['*', ...Array(sem).fill(Math.min(60, 300 / sem))], ['Função', ...Array.from({ length: sem }, (_, i) => `Semana ${i + 1}`)],
      p.histograma.linhas.map((l) => [l.funcao, ...Array.from({ length: sem }, (_, i) => String(l.v[i] ?? 0))]), ['Total', ...tot.map(String)], ['left', ...Array(sem).fill('center')]));
  }
  const semC = p.cronograma.semanas;
  if (p.cronograma.linhas.length) {
    sec('Cronograma físico');
    c.push(tabela(['*', ...Array(semC).fill(Math.min(45, 260 / semC))], ['Atividade', ...Array.from({ length: semC }, (_, i) => `Sem. ${i + 1}`)],
      p.cronograma.linhas.map((l) => [l.atividade, ...Array.from({ length: semC }, (_, i) => (l.s[i] ? 'X' : ''))]), null, ['left', ...Array(semC).fill('center')]));
  }
  if (naoVazio(p.seguranca).length) { sec('Segurança do trabalho'); bullets(naoVazio(p.seguranca)); }
  const rc = naoVazio(p.respCliente), ni = naoVazio(p.naoIncluidos);
  if (rc.length || ni.length) {
    const s = sec('Premissas, responsabilidades e exclusões'); let k = 0;
    if (rc.length) { k += 1; h3(`${s}.${k} ${p.textos.respClienteTitulo || 'Responsabilidades do cliente'}`); bullets(rc); }
    if (ni.length) { k += 1; h3(`${s}.${k} Itens não incluídos`); bullets(ni); }
  }
  if (p.textos.garantia) { sec('Garantia de desempenho'); para(p.textos.garantia); }
  sec('Proposta comercial');
  if (p.textos.comercialIntro) para(p.textos.comercialIntro);
  c.push(tabela([34, '*', 40, 90], ['Item', 'Descrição', 'Un.', 'Valor (R$)'], p.itensComerciais.map((d, i) => [String(i + 1), d, 'vb', num2(R.itens[i])]),
    ['', 'PREÇO GLOBAL (impostos inclusos)', '', num2(R.total)], ['center', 'left', 'center', 'right']));
  sec('Condições comerciais');
  bullets([...p.condicoes.filter((x) => x.texto).map((x) => ({ text: [{ text: x.rotulo + ': ', bold: true }, x.texto] })),
    { text: [{ text: 'Validade da proposta: ', bold: true }, textoValidade(p)] }]);
  sec('Aceite');
  para('Colocamo-nos à disposição para esclarecimentos técnicos e ajustes de escopo que se façam necessários.');
  para('Atenciosamente,');
  c.push({ text: p.assinante.nome || '[Nome]', bold: true, margin: [0, 10, 0, 0] });
  if (p.assinante.cargo) c.push({ text: p.assinante.cargo, fontSize: 10 });
  const ct = [p.assinante.email && `e-mail: ${p.assinante.email}`, p.assinante.tel && `Tel.: ${p.assinante.tel}`].filter(Boolean).join(' | ');
  if (ct) c.push({ text: ct, fontSize: 10 });
  c.push({ text: 'De acordo – cliente:', bold: true, margin: [0, 24, 0, 18] });
  c.push({ text: '[Nome / cargo]', background: '#FFFF00' });
  c.push({ text: `${p.aceiteCliente || p.dados.cliente} | Data: ___/___/______`, fontSize: 10 });

  const dd = {
    pageSize: 'A4',
    pageMargins: [56, 60, 56, 56],
    info: { title: `Proposta ${numeroProposta(p)} ${p.rev}` },
    defaultStyle: { fontSize: 10.5, lineHeight: 1.25, color: PRETO },
    styles: {
      h2: { fontSize: 14, bold: true, margin: [0, 14, 0, 6] },
      h3: { fontSize: 11.5, bold: true, margin: [0, 8, 0, 4] },
      p: { margin: [0, 0, 0, 8], alignment: 'justify' },
      ul: { margin: [0, 0, 0, 8] },
    },
    header: (page) => (page === 1 ? null : {
      columns: [{ image: logo, width: 90 }, { text: `Proposta ${numeroProposta(p)} · ${p.rev}`, alignment: 'right', fontSize: 8.5, color: '#595959', margin: [0, 6, 0, 0] }],
      margin: [56, 24, 56, 0],
    }),
    footer: (page, total) => (page === 1 ? null : {
      columns: [{ text: 'Thunder Soluções Industriais', fontSize: 8.5, color: '#595959' }, { text: `Página ${page} de ${total}`, alignment: 'right', fontSize: 8.5, color: '#595959' }],
      margin: [56, 16, 56, 0],
    }),
    content: c,
  };
  return dd;
}

export async function blobPDF(p) {
  const dd = await montarDD(p);
  return new Promise((res) => pdfMake.createPdf(dd).getBlob(res));
}
export async function gerarPDF(p) {
  await salvarArquivo(nomeArquivo(p, 'pdf'), await blobPDF(p));
}
