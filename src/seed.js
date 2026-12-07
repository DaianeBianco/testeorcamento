// Dados iniciais do app de teste.
// Dados de exemplo FICTÍCIOS: cliente, preços e valores de hora não são reais.

export const FAMILIAS = [
  ['EST', 'Perfis e estruturas'],
  ['TUB', 'Tubos'],
  ['CHP', 'Chapas e barras'],
  ['GRD', 'Grades de piso'],
  ['SOL', 'Solda e corte'],
  ['FIX', 'Fixação e ferragens'],
  ['PIN', 'Pintura'],
  ['HID', 'Hidráulica'],
  ['ELE', 'Elétrica'],
  ['DIV', 'Diversos'],
];

export const UNIDADES = ['m', 'm²', 'm³', 'kg', 'pç', 'cx', 'lote', 'vb', 'cj', 'kit', 'un', 'L'];

const COT = '2026-12-07';

export const materiaisIniciais = [
  ['TUB-0001', 'TUB', 'Tubo aço carbono 1" – corrimão e montantes do guarda-corpo', 'm', 60],
  ['TUB-0002', 'TUB', 'Tubo aço carbono 1/2" – travessões', 'm', 35],
  ['EST-0001', 'EST', 'Viga I 5" laminada 1ª alma (≈14,9 kg/m) ASTM A36', 'm', 120],
  ['EST-0002', 'EST', 'Viga I 4" laminada 1ª alma (≈11,5 kg/m) ASTM A36', 'm', 95],
  ['EST-0003', 'EST', 'Cantoneira 3/16" x 2" ASTM A36', 'm', 30],
  ['CHP-0001', 'CHP', 'Barra chata 3/16" x 200 mm – rodapé', 'm', 65],
  ['GRD-0001', 'GRD', 'Grade de piso eletrofundida serrilhada 25 x 3 mm, malha 30 x 100 mm, galvanizada a fogo', 'm²', 500],
  ['SOL-0001', 'SOL', 'Eletrodo revestido E7018 3,25 mm (lata 15–18 kg)', 'cx', 550],
  ['SOL-0002', 'SOL', 'Disco de corte 7" (caixa)', 'cx', 140],
  ['SOL-0003', 'SOL', 'Disco de desbaste 7" (caixa)', 'cx', 160],
  ['SOL-0004', 'SOL', 'Disco flap 7" (caixa)', 'cx', 200],
  ['FIX-0001', 'FIX', 'Presilhas de fixação da grade de piso (galvanizadas)', 'lote', 1000],
  ['FIX-0002', 'FIX', 'Ferragens do guarda-corpo móvel (dobradiças, travas, fechamento positivo) e fixações da escada marinheiro móvel', 'vb', 1500],
  ['PIN-0001', 'PIN', 'Tintas – fundo epóxi e acabamento, diluentes', 'vb', 3000],
  ['FIX-0003', 'FIX', 'Parafusos, porcas, arruelas e chumbadores galvanizados', 'vb', 800],
].map(([codigo, familia, desc, un, preco]) => ({
  codigo, familia, desc, un, preco, fornecedor: '', dataCotacao: COT, prazo: '', obs: 'Preço fictício de exemplo', historico: [],
}));

export const funcoesIniciais = [
  ['Engenheiro', 'Geral', 150],
  ['Projetista', 'Geral', 70],
  ['Técnico de segurança do trabalho', 'Geral', 50],
  ['Técnico de comissionamento', 'Elétrica', 55],
  ['Encarregado', 'Geral', 60],
  ['Montador eletromecânico / encanador', 'Mecânica', 50],
  ['Eletricista', 'Elétrica', 50],
  ['Ajudante geral', 'Geral', 40],
  ['Soldador', 'Mecânica', 55],
  ['Pintor', 'Mecânica', 35],
].map(([nome, disciplina, valorHH], i) => ({ id: 'f' + (i + 1), nome, disciplina, valorHH, fonte: 'Valor fictício de exemplo' }));

const linha = (desc, un, qtd, unit) => ({ desc, un, qtd, unit });

export const condicoesPadrao = [
  { rotulo: 'Prazo de execução', texto: '' },
  { rotulo: 'Condições de pagamento', texto: '' },
  { rotulo: 'Faturamento', texto: 'notas fiscais de materiais e de serviços emitidas pela Thunder Soluções Industriais, conforme a legislação aplicável.' },
  { rotulo: 'Impostos', texto: 'inclusos no preço. Alterações na legislação tributária após a data desta proposta serão repassadas.' },
  { rotulo: 'Reajuste', texto: 'preço fixo e irreajustável durante a validade da proposta e o prazo de execução.' },
  { rotulo: 'Serviços adicionais', texto: 'serviços fora do escopo ou acréscimos de quantidade solicitados pelo cliente serão orçados à parte e executados somente após aprovação.' },
];

export const propostaExemplo = {
  id: 'p-exemplo',
  seq: 1,
  ano: 2026,
  numero: 'MEC-001/2026',
  rev: 'R00',
  disciplina: 'Mecânica',
  dados: {
    cliente: 'Cliente Exemplo Ltda. – Unidade Industrial',
    clienteCurto: 'EXEMPLO',
    ac: 'Nome do contato',
    contato: 'contato@clienteexemplo.com.br | (00) 0000-0000',
    titulo: 'CLIENTE EXEMPLO | ADEQUAÇÕES NR-12 – PASSARELAS E GUARDA-CORPOS | CIDADE-UF',
    docRef: 'Solicitação de proposta nº 000/2026 – Rev.0',
    cidadeEmissao: 'Curitiba',
    dataEmissao: '2026-12-07',
    validadeDias: 30,
  },
  textos: {
    apresentacao: [
      'A Thunder Soluções Industriais apresenta sua proposta técnica para a fabricação, o fornecimento de materiais e a montagem de passarelas e guarda-corpos de acesso em equipamento do Cliente Exemplo, em atendimento à solicitação de proposta nº 000/2026.',
      'A Thunder atua em manutenção, operações e soluções industriais, com equipe experiente em projetos de mecânica, elétrica e automação.',
    ],
    diferencial: 'Execução completa sob um único responsável: levantamento em campo, fabricação em oficina, montagem e entrega técnica.',
    compromisso: 'Entregar acessos seguros e duráveis, dentro do prazo acordado e com toda a documentação necessária.',
    objeto: 'Fabricação, fornecimento de materiais e montagem de passarela metálica com guarda-corpo, rodapé e piso em grade, conforme a solicitação de proposta nº 000/2026.',
    materiaisIntro: 'Quantidades conforme levantamento em campo realizado pela Thunder Soluções Industriais.',
    garantia: 'A Thunder Soluções Industriais garante a fabricação e a montagem por 6 meses contra defeitos de material, solda e montagem, contados da entrega técnica.',
    comercialIntro: 'O preço abaixo é global e fixo para a execução completa do escopo desta proposta, com todos os impostos inclusos.',
    respClienteTitulo: 'Responsabilidades do cliente',
  },
  escopo: [
    { titulo: 'Passarela de acesso', itens: [
      'Fabricação e montagem de passarela com extensão aproximada de 10 m, conforme levantamento em campo.',
      'Estrutura de sustentação em perfis laminados, fixada na estrutura existente.',
      'Piso em grade eletrofundida galvanizada a fogo, fixada com presilhas.',
      'Guarda-corpo, travessão intermediário e rodapé conforme NR-12.',
    ] },
    { titulo: 'Fornecimentos incluídos', itens: [
      'Todos os materiais utilizados na montagem das novas estruturas.',
      'Mão de obra especializada, ferramental, equipamentos de solda e corte, EPIs e consumíveis.',
      'Documentação final: relatório fotográfico e ART de fabricação e montagem.',
    ] },
  ],
  normas: [
    { ref: 'NR-12 – Anexo III', aplicacao: 'Meios de acesso: guarda-corpo, rodapé, plataformas, passarelas e escadas' },
    { ref: 'NR-35 e NR-06', aplicacao: 'Trabalho em altura e equipamentos de proteção individual' },
    { ref: 'ABNT NBR 8800', aplicacao: 'Projeto e execução de estruturas de aço' },
    { ref: 'AWS D1.1', aplicacao: 'Soldagem estrutural' },
  ],
  especificacoes: [
    { comp: 'Guarda-corpo', espec: 'Corrimão e montantes em tubo de aço carbono; travessão intermediário' },
    { comp: 'Rodapé', espec: 'Barra chata de aço carbono' },
    { comp: 'Estrutura', espec: 'Perfis laminados e cantoneiras em aço ASTM A36' },
    { comp: 'Piso', espec: 'Grade eletrofundida galvanizada a fogo, fixada com presilhas' },
  ],
  materiais: [
    ['TUB-0001', 60, true], ['TUB-0002', 40, true], ['EST-0001', 30, true], ['EST-0003', 20, true],
    ['CHP-0001', 30, true], ['GRD-0001', 25, true], ['SOL-0001', 2, true], ['SOL-0002', 2, true],
    ['FIX-0001', 1, false], ['PIN-0001', 1, false],
  ].map(([codigo, qtd, naProposta]) => {
    const m = materiaisIniciais.find((x) => x.codigo === codigo);
    return { codigo, desc: m.desc, un: m.un, qtd, unit: m.preco, naProposta };
  }),
  metodologia: [
    'Levantamento dimensional em campo e confirmação das interferências.',
    'Fabricação das estruturas em oficina, com pré-montagem e conferência dimensional.',
    'Tratamento superficial e transporte até o local.',
    'Emissão de APR e permissões de trabalho em altura e a quente, com isolamento da área.',
    'Montagem em campo com o equipamento liberado e bloqueado pelo cliente.',
    'Inspeção final, limpeza da área, relatório fotográfico e entrega técnica.',
  ],
  histograma: {
    semanas: 3,
    linhas: [
      { funcao: 'Encarregado', v: [1, 1, 1] },
      { funcao: 'Montador', v: [2, 2, 1] },
      { funcao: 'Soldador', v: [1, 1, 1] },
      { funcao: 'Ajudante', v: [1, 2, 1] },
    ],
  },
  cronograma: {
    semanas: 3,
    linhas: [
      { atividade: 'Mobilização, levantamento e documentação de segurança', s: [true, false, false] },
      { atividade: 'Fabricação em oficina', s: [true, true, false] },
      { atividade: 'Montagem em campo', s: [false, true, true] },
      { atividade: 'Inspeção, entrega técnica e desmobilização', s: [false, false, true] },
    ],
  },
  seguranca: [
    'Equipe com treinamentos de NR-35, NR-12 e NR-06 válidos e ASOs em dia.',
    'APR, permissões de trabalho em altura e a quente e bloqueio de energias conforme os procedimentos do cliente.',
  ],
  respCliente: [
    'Liberação e bloqueio do equipamento nas janelas de montagem.',
    'Ponto de energia para os equipamentos de solda.',
  ],
  naoIncluidos: [
    'Serviços fora do escopo desta proposta.',
    'Andaimes ou plataformas elevatórias de terceiros; se necessários, serão orçados à parte.',
  ],
  custos: {
    st: [
      linha('Levantamento dimensional em campo e detalhamento de fabricação', 'vb', 1, 2000),
      linha('ART de fabricação e montagem', 'vb', 1, 500),
    ],
    inst: [
      linha('Transporte das estruturas da oficina até o local', 'viagem', 1, 1500),
      linha('Veículo de apoio da equipe', 'dia', 15, 200),
    ],
    mo: [
      { funcaoId: 'f5', funcao: 'Encarregado', qtd: 1, dias: 15, horasDia: 8.8, valorHH: 60, manual: false, valor: 0 },
      { funcaoId: 'f6', funcao: 'Montador', qtd: 2, dias: 15, horasDia: 8.8, valorHH: 50, manual: false, valor: 0 },
      { funcaoId: 'f9', funcao: 'Soldador', qtd: 1, dias: 15, horasDia: 8.8, valorHH: 55, manual: false, valor: 0 },
      { funcaoId: 'f8', funcao: 'Ajudante geral', qtd: 1, dias: 15, horasDia: 8.8, valorHH: 40, manual: false, valor: 0 },
    ],
    op: [
      linha('Mobilização e desmobilização da equipe e do ferramental', 'vb', 1, 1000),
      linha('Documentação de SSMA, ASOs e integração', 'vb', 1, 1500),
      linha('EPIs para trabalho em altura e para solda', 'vb', 1, 1500),
    ],
  },
  bdi: { risco: 12, lucro: 20, imp: 21 },
  itensComerciais: [
    'Mão de obra de fabricação e montagem, conforme o histograma, com encargos e benefícios',
    'Materiais: perfis, tubos, barra chata, grade de piso galvanizada, presilhas, tintas, eletrodos e discos',
    'Serviços e despesas operacionais: levantamento, ART, transporte, veículo de apoio, EPIs, documentação de segurança, mobilização e desmobilização',
  ],
  condicoes: [
    { rotulo: 'Prazo de execução', texto: '3 (três) semanas, contadas a partir da emissão do pedido e da liberação do cliente para mobilização.' },
    { rotulo: 'Condições de pagamento', texto: '30% na emissão do pedido; 40% na conclusão da fabricação; 30% na entrega técnica. Pagamentos em 28 (vinte e oito) dias da emissão de cada nota fiscal.' },
    ...condicoesPadrao.slice(2).map((c) => ({ ...c })),
  ],
  assinante: { nome: 'Nome do responsável', cargo: 'Cargo | Thunder Soluções Industriais', email: 'email@thunder.ind.br', tel: '(00) 00000-0000' },
  aceiteCliente: 'Cliente Exemplo Ltda.',
  revisoes: [],
  criadaEm: '2026-12-07',
};

const NORMAS_PADRAO = {
  'Mecânica': [{ ref: 'NR-12', aplicacao: '' }, { ref: 'NR-35 e NR-06', aplicacao: 'Trabalho em altura e equipamentos de proteção individual' }],
  'Elétrica': [{ ref: 'NR-10', aplicacao: 'Segurança em instalações e serviços em eletricidade' }, { ref: 'ABNT NBR 5410', aplicacao: 'Instalações elétricas de baixa tensão' }, { ref: 'NR-35 e NR-06', aplicacao: 'Trabalho em altura e equipamentos de proteção individual' }],
  'Incêndio': [
    { ref: 'Instruções Técnicas do Corpo de Bombeiros do estado', aplicacao: 'Exigências do Corpo de Bombeiros local (confirmar a IT aplicável)' },
    { ref: 'ABNT NBR 13714', aplicacao: 'Sistemas de hidrantes e de mangotinhos' },
    { ref: 'ABNT NBR 10897', aplicacao: 'Sistemas de chuveiros automáticos (sprinklers)' },
    { ref: 'ABNT NBR 17240', aplicacao: 'Sistemas de detecção e alarme de incêndio' },
    { ref: 'NR-23, NR-35 e NR-06', aplicacao: 'Proteção contra incêndios, trabalho em altura e EPI' },
  ],
};
const SEGURANCA_PADRAO = {
  'Mecânica': 'Equipe com treinamentos de NR-35 e NR-06 válidos e ASOs em dia.',
  'Elétrica': 'Equipe com treinamentos de NR-10, NR-35 e NR-06 válidos e ASOs em dia.',
  'Incêndio': 'Equipe com treinamentos de NR-35, NR-06 e NR-23 válidos e ASOs em dia.',
};

export function propostaEmBranco(disciplina, seq, ano, hojeISO, numero) {
  return {
    id: 'p' + seq + '-' + Date.now(),
    seq, ano, numero, rev: 'R00', disciplina,
    dados: { cliente: '', clienteCurto: '', ac: '', contato: '', titulo: '', docRef: '', cidadeEmissao: 'Curitiba', dataEmissao: hojeISO, validadeDias: 30 },
    textos: {
      apresentacao: [
        'A Thunder Soluções Industriais apresenta sua proposta técnica para [objeto], em atendimento a [documento de referência].',
        'A Thunder atua em manutenção, operações e soluções industriais, com equipe experiente em projetos de mecânica, elétrica e automação.',
      ],
      diferencial: '', compromisso: '', objeto: '',
      materiaisIntro: 'Quantidades conforme levantamento em campo realizado pela Thunder Soluções Industriais.',
      garantia: '',
      comercialIntro: 'O preço abaixo é global e fixo para a execução completa do escopo desta proposta, com todos os impostos inclusos.',
      respClienteTitulo: 'Responsabilidades do cliente',
    },
    escopo: [{ titulo: '', itens: [''] }],
    normas: (NORMAS_PADRAO[disciplina] || NORMAS_PADRAO['Mecânica']).map((n) => ({ ...n })),
    especificacoes: [],
    materiais: [],
    metodologia: [''],
    histograma: { semanas: 4, linhas: [{ funcao: 'Encarregado', v: [1, 1, 1, 1] }] },
    cronograma: { semanas: 4, linhas: [{ atividade: 'Mobilização', s: [true, false, false, false] }] },
    seguranca: [SEGURANCA_PADRAO[disciplina] || SEGURANCA_PADRAO['Mecânica']],
    respCliente: [''],
    naoIncluidos: [''],
    custos: { st: [], inst: [], mo: [], op: [] },
    bdi: { risco: 12, lucro: 20, imp: 21 },
    itensComerciais: ['Mão de obra', 'Materiais', 'Serviços e despesas operacionais'],
    condicoes: condicoesPadrao.map((c) => ({ ...c })),
    assinante: { nome: '', cargo: 'Thunder Soluções Industriais', email: '', tel: '' },
    aceiteCliente: '',
    revisoes: [],
    criadaEm: hojeISO,
  };
}
