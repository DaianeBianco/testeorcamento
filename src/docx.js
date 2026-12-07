import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { salvarArquivo, carregarBinario } from './salvar.js';
import { resumo, num2, numeroProposta, nomeArquivo, dataExtenso, textoValidade } from './calc.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const runText = (t) => String(t ?? '').split('\n').map((l, i) => (i ? '<w:br/>' : '') + `<w:t xml:space="preserve">${esc(l)}</w:t>`).join('');
const SZ = '<w:sz w:val="24"/><w:szCs w:val="24"/>';

const h2 = (t) => `<w:p><w:pPr><w:pStyle w:val="2"/><w:rPr>${SZ}</w:rPr></w:pPr><w:r><w:rPr>${SZ}</w:rPr>${runText(t)}</w:r></w:p>`;
const h3 = (t) => `<w:p><w:pPr><w:pStyle w:val="3"/><w:rPr>${SZ}</w:rPr></w:pPr><w:r><w:rPr>${SZ}</w:rPr>${runText(t)}</w:r></w:p>`;
const para = (t) => `<w:p><w:pPr><w:rPr><w:rFonts w:hint="eastAsia"/>${SZ}</w:rPr></w:pPr><w:r><w:rPr>${SZ}<w:lang w:val="pt-BR"/></w:rPr>${runText(t)}</w:r></w:p>`;
const BPR = `<w:pPr><w:pStyle w:val="18"/><w:tabs><w:tab w:val="left" w:pos="360"/></w:tabs><w:ind w:left="360" w:hanging="360"/><w:rPr><w:rFonts w:hint="eastAsia"/>${SZ}<w:lang w:val="pt-BR"/></w:rPr></w:pPr>`;
const bullet = (t) => `<w:p>${BPR}<w:r><w:rPr>${SZ}<w:lang w:val="pt-BR"/></w:rPr>${runText(t)}</w:r></w:p>`;
const bulletLabel = (lab, t) => `<w:p>${BPR}<w:r><w:rPr><w:b/><w:bCs/>${SZ}<w:lang w:val="pt-BR"/></w:rPr><w:t xml:space="preserve">${esc(lab)}:</w:t></w:r><w:r><w:rPr>${SZ}<w:lang w:val="pt-BR"/></w:rPr><w:t xml:space="preserve"> ${esc(t)}</w:t></w:r></w:p>`;
const styled = (style, t, extra = '') => `<w:p><w:pPr><w:pStyle w:val="${style}"/><w:rPr>${SZ}</w:rPr></w:pPr><w:r><w:rPr>${extra}${SZ}</w:rPr>${runText(t)}</w:r></w:p>`;
const vazio = () => '<w:p/>';

const BORD = ['top', 'left', 'bottom', 'right'].map((s) => `<w:${s} w:val="single" w:color="D9D9D9" w:sz="4" w:space="0"/>`).join('');
const cell = (text, w, { fill = 'F3F3F3', color = '141414', bold = false, sz = 18, jc = 'left' } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:tcBorders>${BORD}</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/><w:vAlign w:val="center"/></w:tcPr>` +
  `<w:p><w:pPr><w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/>${jc !== 'left' ? `<w:jc w:val="${jc}"/>` : ''}</w:pPr>` +
  `<w:r><w:rPr><w:rFonts w:ascii="Inter" w:hAnsi="Inter"/>${bold ? '<w:b/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:lang w:val="pt-BR"/></w:rPr>${runText(text)}</w:r></w:p></w:tc>`;

const TBLB = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:color="auto" w:sz="4" w:space="0"/>`).join('');
function tabela(cols, header, rows, total) {
  const W = cols.reduce((a, c) => a + c.w, 0);
  let x = `<w:tbl><w:tblPr><w:tblStyle w:val="20"/><w:tblW w:w="${W}" w:type="dxa"/><w:tblInd w:w="0" w:type="dxa"/><w:tblBorders>${TBLB}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>`;
  x += cols.map((c) => `<w:gridCol w:w="${c.w}"/>`).join('') + '</w:tblGrid>';
  x += '<w:tr><w:trPr><w:tblHeader/></w:trPr>' + header.map((h, i) => cell(h, cols[i].w, { fill: '141414', color: 'FFFFFF', bold: true, sz: 20, jc: cols[i].hjc || cols[i].jc || 'left' })).join('') + '</w:tr>';
  for (const r of rows) x += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + r.map((v, i) => cell(v, cols[i].w, { jc: cols[i].jc })).join('') + '</w:tr>';
  if (total) x += '<w:tr>' + total.map((v, i) => cell(v, cols[i].w, { fill: 'FFF2CC', bold: true, jc: cols[i].jc })).join('') + '</w:tr>';
  return x + '</w:tbl>' + vazio();
}

const naoVazio = (arr) => (arr || []).filter((t) => String(t || '').trim());

export function montarCorpo(p) {
  const R = resumo(p);
  const out = [];
  let n = 0;
  const sec = (t) => { n += 1; out.push(h2(`${n} ${t}`)); return n; };

  out.push(h2('Apresentação institucional'));
  naoVazio(p.textos.apresentacao).forEach((t) => out.push(para(t)));
  if (p.textos.diferencial) { out.push(h3('Nosso diferencial'), para(p.textos.diferencial)); }
  if (p.textos.compromisso) { out.push(h3('Nosso compromisso'), para(p.textos.compromisso)); }

  sec('Apresentação e objeto');
  out.push(para(p.textos.objeto));

  const esc2 = p.escopo.filter((s) => s.titulo || naoVazio(s.itens).length);
  if (esc2.length) {
    const s = sec('Escopo técnico');
    esc2.forEach((e, i) => { if (e.titulo) out.push(h3(`${s}.${i + 1} ${e.titulo}`)); naoVazio(e.itens).forEach((t) => out.push(bullet(t))); });
  }
  if (p.normas.length) {
    sec('Normas e referências técnicas');
    out.push(tabela([{ w: 3200 }, { w: 6404 }], ['Referência', 'Aplicação'], p.normas.map((x) => [x.ref, x.aplicacao])));
  }
  if (p.especificacoes.length) {
    sec('Especificações técnicas');
    out.push(tabela([{ w: 2600 }, { w: 7004 }], ['Componente', 'Especificação'], p.especificacoes.map((x) => [x.comp, x.espec])));
  }
  const mats = p.materiais.filter((m) => m.naProposta);
  if (mats.length) {
    sec('Descrição e quantificação dos materiais');
    if (p.textos.materiaisIntro) out.push(para(p.textos.materiaisIntro));
    out.push(tabela([{ w: 800, jc: 'center' }, { w: 6604 }, { w: 1000, jc: 'center' }, { w: 1200, jc: 'center' }], ['Item', 'Material / especificação', 'Un.', 'Qtd.'],
      mats.map((m, i) => [String(i + 1), m.desc, m.un, String(m.qtd).replace('.', ',')])));
  }
  if (naoVazio(p.metodologia).length) { sec('Metodologia de execução'); naoVazio(p.metodologia).forEach((t) => out.push(bullet(t))); }

  const sem = p.histograma.semanas;
  if (p.histograma.linhas.length) {
    sec('Histograma da mão de obra');
    out.push(para('Efetivo previsto por semana.'));
    const wSem = Math.floor(6000 / sem);
    const cols = [{ w: 9604 - wSem * sem }, ...Array.from({ length: sem }, () => ({ w: wSem, jc: 'center' }))];
    const tot = Array.from({ length: sem }, (_, i) => p.histograma.linhas.reduce((a, l) => a + (Number(l.v[i]) || 0), 0));
    out.push(tabela(cols, ['Função', ...Array.from({ length: sem }, (_, i) => `Semana ${i + 1}`)],
      p.histograma.linhas.map((l) => [l.funcao, ...Array.from({ length: sem }, (_, i) => String(l.v[i] ?? 0))]),
      ['Total', ...tot.map(String)]));
  }
  const semC = p.cronograma.semanas;
  if (p.cronograma.linhas.length) {
    sec('Cronograma físico');
    const wSem = Math.floor(4800 / semC);
    const cols = [{ w: 9604 - wSem * semC }, ...Array.from({ length: semC }, () => ({ w: wSem, jc: 'center' }))];
    out.push(tabela(cols, ['Atividade', ...Array.from({ length: semC }, (_, i) => `Sem. ${i + 1}`)],
      p.cronograma.linhas.map((l) => [l.atividade, ...Array.from({ length: semC }, (_, i) => (l.s[i] ? 'X' : ''))])));
  }
  if (naoVazio(p.seguranca).length) { sec('Segurança do trabalho'); naoVazio(p.seguranca).forEach((t) => out.push(bullet(t))); }

  const rc = naoVazio(p.respCliente), ni = naoVazio(p.naoIncluidos);
  if (rc.length || ni.length) {
    const s = sec('Premissas, responsabilidades e exclusões');
    let k = 0;
    if (rc.length) { k += 1; out.push(h3(`${s}.${k} ${p.textos.respClienteTitulo || 'Responsabilidades do cliente'}`)); rc.forEach((t) => out.push(bullet(t))); }
    if (ni.length) { k += 1; out.push(h3(`${s}.${k} Itens não incluídos`)); ni.forEach((t) => out.push(bullet(t))); }
  }
  if (p.textos.garantia) { sec('Garantia de desempenho'); out.push(para(p.textos.garantia)); }

  sec('Proposta comercial');
  if (p.textos.comercialIntro) out.push(para(p.textos.comercialIntro));
  out.push(tabela([{ w: 800, jc: 'center' }, { w: 5504 }, { w: 1100, jc: 'center' }, { w: 2200, jc: 'right' }], ['Item', 'Descrição', 'Un.', 'Valor (R$)'],
    p.itensComerciais.map((d, i) => [String(i + 1), d, 'vb', num2(R.itens[i])]),
    ['', 'PREÇO GLOBAL (impostos inclusos)', '', num2(R.total)]));

  sec('Condições comerciais');
  p.condicoes.filter((c) => c.texto).forEach((c) => out.push(bulletLabel(c.rotulo, c.texto)));
  out.push(bulletLabel('Validade da proposta', textoValidade(p)));

  sec('Aceite');
  out.push(styled('15', 'Colocamo-nos à disposição para esclarecimentos técnicos e ajustes de escopo que se façam necessários.'));
  out.push(styled('15', 'Atenciosamente,'));
  out.push(styled('37', p.assinante.nome || '[Nome]'));
  if (p.assinante.cargo) out.push(styled('38', p.assinante.cargo));
  const ct = [p.assinante.email && `e-mail: ${p.assinante.email}`, p.assinante.tel && `Tel.: ${p.assinante.tel}`].filter(Boolean).join(' | ');
  if (ct) out.push(styled('38', ct));
  out.push(vazio());
  out.push(`<w:p><w:pPr><w:pStyle w:val="15"/><w:rPr>${SZ}</w:rPr></w:pPr><w:r><w:rPr><w:rStyle w:val="41"/>${SZ}</w:rPr><w:t>De acordo – cliente:</w:t></w:r></w:p>`);
  out.push(styled('37', '[Nome / cargo]', '<w:highlight w:val="yellow"/>'));
  out.push(styled('38', `${p.aceiteCliente || p.dados.cliente} | Data: ___/___/______`));
  return out.join('');
}

export async function gerarWord(p) {
  const zip = new PizZip(await carregarBinario('modelo-proposta-thunder.docx'));
  const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true, nullGetter: () => '' });
  doc.render({
    titulo: p.dados.titulo,
    numero: numeroProposta(p),
    revisao: p.rev,
    ac: p.dados.ac,
    contato: p.dados.contato,
    cliente: p.dados.cliente,
    docRef: p.dados.docRef,
    dataEmissaoExtenso: `${p.dados.cidadeEmissao ? p.dados.cidadeEmissao + ', ' : ''}${dataExtenso(p.dados.dataEmissao)}`,
    corpo: montarCorpo(p),
  });
  const blob = doc.getZip().generate({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  await salvarArquivo(nomeArquivo(p, 'docx'), blob);
}
