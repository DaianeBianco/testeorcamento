export const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const num2 = (v) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

export const DISCIPLINAS = ['Mecânica', 'Elétrica', 'Incêndio'];
export const PREFIXO = { 'Mecânica': 'MEC', 'Elétrica': 'ELE', 'Incêndio': 'INC' };
export const FORMATOS = {
  porDisciplina: { nome: 'Contador separado por disciplina (padrão)', exemplo: 'MEC-001/2026 · ELE-001/2026 · INC-001/2026', explica: 'Cada disciplina tem o seu próprio contador. A primeira proposta de cada uma começa em 001.' },
  unicaPrefixo: { nome: 'Contador único com prefixo da disciplina', exemplo: 'MEC-745/2026 · ELE-746/2026', explica: 'Um contador só para tudo (os números nunca se repetem entre disciplinas), com MEC, ELE ou INC na frente.' },
  unica: { nome: 'Contador único sem prefixo', exemplo: 'TH-745/2026', explica: 'Um contador só e nenhuma indicação de disciplina no número.' },
};
// Gera o número de uma proposta nova e devolve também o config atualizado.
export function gerarNumero(config, disciplina) {
  const fmt = config.formatoNumero || 'porDisciplina';
  const P = PREFIXO[disciplina] || 'MEC';
  if (fmt === 'porDisciplina') {
    const cont = { MEC: 0, ELE: 0, INC: 0, ...(config.contadores || {}) };
    const seq = (Number(cont[P]) || 0) + 1;
    return { seq, numero: `${P}-${String(seq).padStart(3, '0')}/${config.ano}`, config: { ...config, contadores: { ...cont, [P]: seq } } };
  }
  const seq = (Number(config.ultimoNumero) || 0) + 1;
  const numero = fmt === 'unicaPrefixo' ? `${P}-${seq}/${config.ano}` : `TH-${seq}/${config.ano}`;
  return { seq, numero, config: { ...config, ultimoNumero: seq } };
}
export const previaNumero = (config, disciplina) => gerarNumero(config, disciplina).numero;
export const numeroProposta = (p) => p.numero || `TH-${p.seq}/${p.ano}`;
export const nomeArquivo = (p, ext) =>
  `${numeroProposta(p).replace(/\//g, '-')}_${p.rev}_${(p.dados.clienteCurto || p.dados.cliente || 'cliente').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40)}.${ext}`;

export const fator = (bdi) => {
  const div = 1 - ((Number(bdi.risco) || 0) + (Number(bdi.lucro) || 0) + (Number(bdi.imp) || 0)) / 100;
  return { divisor: div, fator: div > 0 ? 1 / div : 0 };
};

export const custoLinha = (l) => (Number(l.qtd) || 0) * (Number(l.unit) || 0);
export const custoMO = (l) => (l.manual ? Number(l.valor) || 0 : (Number(l.qtd) || 0) * (Number(l.dias) || 0) * (Number(l.horasDia) || 0) * (Number(l.valorHH) || 0));
export const hhMO = (l) => (l.manual ? 0 : (Number(l.qtd) || 0) * (Number(l.dias) || 0) * (Number(l.horasDia) || 0));

export const CATEGORIAS = [
  { k: 'st', nome: 'Serviços técnicos', item: 3 },
  { k: 'inst', nome: 'Instalações provisórias e equipamentos', item: 3 },
  { k: 'mo', nome: 'Mão de obra', item: 1 },
  { k: 'op', nome: 'Operacional', item: 3 },
  { k: 'mat', nome: 'Materiais', item: 2 },
];

export function resumo(p) {
  const { divisor, fator: f } = fator(p.bdi);
  const custo = {
    st: p.custos.st.reduce((a, l) => a + custoLinha(l), 0),
    inst: p.custos.inst.reduce((a, l) => a + custoLinha(l), 0),
    mo: p.custos.mo.reduce((a, l) => a + custoMO(l), 0),
    op: p.custos.op.reduce((a, l) => a + custoLinha(l), 0),
    mat: p.materiais.reduce((a, l) => a + custoLinha(l), 0),
  };
  const venda = Object.fromEntries(Object.entries(custo).map(([k, v]) => [k, v * f]));
  const itens = [r2(venda.mo), r2(venda.mat), r2(venda.st + venda.inst + venda.op)];
  const total = r2(itens[0] + itens[1] + itens[2]);
  const custoTotal = Object.values(custo).reduce((a, b) => a + b, 0);
  const hh = p.custos.mo.reduce((a, l) => a + hhMO(l), 0);
  return { divisor, fator: f, custo, venda, itens, total, custoTotal, hh };
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const parseISO = (s) => { const [y, m, d] = (s || '').split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const toISO = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
export const hojeISO = () => toISO(new Date());
export const dataBR = (s) => { if (!s) return ''; const d = parseISO(s); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
export const dataExtenso = (s) => { const d = parseISO(s); return `${String(d.getDate()).padStart(2, '0')} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
export const addDias = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); };

const UN = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
export const extenso = (n) => {
  n = Math.round(n);
  if (n < 20) return UN[n];
  if (n < 100) return DZ[Math.floor(n / 10)] + (n % 10 ? ' e ' + UN[n % 10] : '');
  if (n === 100) return 'cem';
  return String(n);
};

export const textoValidade = (p) => {
  const dias = Number(p.dados.validadeDias) || 0;
  return `${dias} (${extenso(dias)}) dias corridos a partir de ${dataBR(p.dados.dataEmissao)}, ou seja, até ${dataBR(addDias(p.dados.dataEmissao, dias))}.`;
};

export const proximaRev = (rev) => 'R' + String((parseInt(String(rev).replace(/\D/g, ''), 10) || 0) + 1).padStart(2, '0');

export function situacaoCotacao(m, validadeDias, hoje = hojeISO()) {
  if (!m.dataCotacao || m.preco === '' || m.preco == null) return 'Sem cotação';
  const dias = Math.floor((parseISO(hoje) - parseISO(m.dataCotacao)) / 86400000);
  const resta = validadeDias - dias;
  if (resta < 0) return 'Vencida';
  if (resta <= 7) return 'Vencendo';
  return 'Vigente';
}
