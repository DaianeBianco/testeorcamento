import React, { useEffect, useMemo, useRef, useState } from 'react';
import { propostaExemplo, propostaEmBranco, materiaisIniciais, funcoesIniciais, FAMILIAS, UNIDADES } from './seed.js';
import { DISCIPLINAS, FORMATOS, gerarNumero, previaNumero } from './calc.js';
import { brl, num2, resumo, numeroProposta, dataBR, hojeISO, proximaRev, textoValidade, situacaoCotacao, custoLinha, custoMO, hhMO, CATEGORIAS } from './calc.js';
import { lerPlanilha, planejarImportacao, aplicarImportacao, exportarCadastro, baixarModeloPlanilha } from './excel.js';
import { salvarArquivo } from './salvar.js';

const CHAVE = 'thunder-propostas-exemplo-v2';
const inicial = () => ({
  config: { ultimoNumero: 744, ano: 2026, validadeCotacao: 30, formatoNumero: 'porDisciplina', contadores: { MEC: 1, ELE: 0, INC: 0 } },
  propostas: [propostaExemplo],
  funcoes: funcoesIniciais,
  materiais: materiaisIniciais,
});
const clone = (o) => JSON.parse(JSON.stringify(o));
const n = (v) => (v === '' || v == null ? '' : Number(v));

function carregar() {
  try { const s = localStorage.getItem(CHAVE); if (s) return JSON.parse(s); } catch (e) { /* ignora */ }
  return inicial();
}

/* ---------- componentes básicos ---------- */
const Campo = ({ label, children, largura }) => (
  <label className="campo" style={largura ? { flexBasis: largura } : null}><span>{label}</span>{children}</label>
);
const Txt = ({ value, onChange, ...r }) => <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...r} />;
const Num = ({ value, onChange, ...r }) => <input type="number" step="any" value={value ?? ''} onChange={(e) => onChange(n(e.target.value))} {...r} />;
const Area = ({ value, onChange, rows = 3 }) => <textarea rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;

function ListaTextos({ itens, onChange, rotuloNovo = 'Adicionar linha' }) {
  return (
    <div className="lista">
      {itens.map((t, i) => (
        <div className="lista-linha" key={i}>
          <span className="marcador">•</span>
          <textarea rows={2} value={t} onChange={(e) => { const a = [...itens]; a[i] = e.target.value; onChange(a); }} />
          <button className="btn-remover" title="Remover" aria-label="Remover linha" onClick={() => onChange(itens.filter((_, j) => j !== i))}>Remover</button>
        </div>
      ))}
      <button className="link" onClick={() => onChange([...itens, ''])}>+ {rotuloNovo}</button>
    </div>
  );
}

function TabelaEditavel({ colunas, linhas, onChange, novo, rodape }) {
  const set = (i, k, v) => { const a = clone(linhas); a[i][k] = v; onChange(a); };
  return (
    <div className="tabela-box">
      <table className="tabela">
        <thead><tr>{colunas.map((c) => <th key={c.k} style={{ width: c.w, textAlign: c.num ? 'right' : 'left' }}>{c.t}</th>)}<th style={{ width: 36 }} /></tr></thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i}>
              {colunas.map((c) => (
                <td key={c.k} style={{ textAlign: c.num ? 'right' : 'left' }}>
                  {c.calc ? <span className="calc">{c.calc(l)}</span>
                    : c.num ? <Num value={l[c.k]} onChange={(v) => set(i, c.k, v)} />
                    : c.opcoes ? <select value={l[c.k]} onChange={(e) => set(i, c.k, e.target.value)}>{c.opcoes.map((o) => <option key={o}>{o}</option>)}</select>
                    : c.area ? <textarea rows={2} value={l[c.k] ?? ''} onChange={(e) => set(i, c.k, e.target.value)} />
                    : <Txt value={l[c.k]} onChange={(v) => set(i, c.k, v)} />}
                </td>
              ))}
              <td><button className="btn-remover" aria-label="Remover linha" onClick={() => onChange(linhas.filter((_, j) => j !== i))}>Remover</button></td>
            </tr>
          ))}
        </tbody>
        {rodape}
      </table>
      {novo && <button className="link" onClick={() => onChange([...linhas, novo()])}>+ Adicionar linha</button>}
    </div>
  );
}


function Confirma({ children, pergunta, onSim, className = 'btn', aria }) {
  const [aberto, setAberto] = useState(false);
  if (!aberto) return <button className={className} aria-label={aria} onClick={() => setAberto(true)}>{children}</button>;
  return (
    <span className="confirma">
      <span>{pergunta}</span>
      <button className="btn pequeno escuro" onClick={() => { setAberto(false); onSim(); }}>Sim</button>
      <button className="btn pequeno" onClick={() => setAberto(false)}>Não</button>
    </span>
  );
}

function Ajuda({ titulo, children }) {
  return (
    <details className="ajuda">
      <summary>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
        <span className="ajuda-titulo">{titulo || 'Como funciona'}</span>
        <span className="ajuda-acao"><span className="abrir">Ver explicação</span><span className="fechar">Fechar</span></span>
      </summary>
      <div className="ajuda-texto">{children}</div>
    </details>
  );
}
const corDisc = { 'Mecânica': 'disc-m', 'Elétrica': 'disc-e', 'Incêndio': 'disc-i' };
const DiscTag = ({ d }) => <span className={'badge ' + (corDisc[d] || 'neutro')}>{d}</span>;
const DESC_DISC = {
  'Mecânica': 'Caldeiraria, estruturas, passarelas, NR-12. Já vem com NR-12, NR-35 e NR-06.',
  'Elétrica': 'Instalações, painéis, cabeamento. Já vem com NR-10, NBR 5410, NR-35 e NR-06.',
  'Incêndio': 'Hidrantes, sprinklers, detecção e alarme. Já vem com as NBR de incêndio e a IT do Corpo de Bombeiros.',
};

function BaixarSecao({ p, secoes, rotulo, setAviso }) {
  const [ocupado, setOcupado] = useState('');
  const run = async (tipo) => {
    setOcupado(tipo);
    try { const m = await import('./relatorios.js'); await (tipo === 'xlsx' ? m.exportarExcel(p, secoes) : m.exportarPDFPrecificacao(p, secoes)); }
    catch (e) { console.error(e); setAviso && setAviso('Não foi possível gerar: ' + e.message); }
    setOcupado('');
  };
  return (
    <div className="baixar-secao">
      <span>{rotulo}</span>
      <button className="btn pequeno" disabled={!!ocupado} onClick={() => run('xlsx')}>{ocupado === 'xlsx' ? 'Gerando…' : 'Excel'}</button>
      <button className="btn pequeno" disabled={!!ocupado} onClick={() => run('pdf')}>{ocupado === 'pdf' ? 'Gerando…' : 'PDF'}</button>
    </div>
  );
}

const Badge = ({ tipo, children }) => <span className={'badge ' + tipo}>{children}</span>;
const corSit = { Vigente: 'ok', Vencendo: 'atencao', Vencida: 'erro', 'Sem cotação': 'neutro' };

/* ---------- app ---------- */
export default function App() {
  const [db, setDb] = useState(carregar);
  const [aba, setAba] = useState('propostas');
  const [abertaId, setAbertaId] = useState(null);
  const [aviso, setAviso] = useState('');

  useEffect(() => { try { localStorage.setItem(CHAVE, JSON.stringify(db)); } catch (e) { setAviso('Não foi possível salvar no navegador.'); } }, [db]);
  useEffect(() => { if (!aviso) return undefined; const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); }, [aviso]);

  const atualizarProposta = (id, fn) => setDb((d) => ({ ...d, propostas: d.propostas.map((p) => (p.id === id ? fn(clone(p)) : p)) }));
  const aberta = db.propostas.find((p) => p.id === abertaId);

  return (
    <div className="app">
      <header className="topo">
        <img src="./logo-thunder-branco.png" alt="Thunder" className="logo" />
        <div className="topo-titulo">Report · <strong>Orçamentos e propostas</strong> <span className="tag-teste">versão de teste</span></div>
        <div className="topo-direita">
          <span className="salvo">✓ Tudo é salvo automaticamente</span>
        </div>
      </header>
      <nav className="abas-principais" aria-label="Seções">
        {[['propostas', 'Propostas'], ['funcoes', 'Banco de preços · Funções (HH)'], ['materiais', 'Materiais e cotações'], ['config', 'Configurações e backup']].map(([k, t]) => (
          <button key={k} className={aba === k ? 'ativa' : ''} onClick={() => { setAba(k); setAbertaId(null); }}>{t}</button>
        ))}
      </nav>
      {aviso && <div className="aviso" role="status">{aviso}</div>}
      <main className="conteudo">
        {aba === 'propostas' && !aberta && <ListaPropostas db={db} setDb={setDb} abrir={setAbertaId} setAviso={setAviso} />}
        {aba === 'propostas' && aberta && <Editor p={aberta} db={db} setDb={setDb} upd={(fn) => atualizarProposta(aberta.id, fn)} voltar={() => setAbertaId(null)} setAviso={setAviso} />}
        {aba === 'funcoes' && <Funcoes db={db} setDb={setDb} />}
        {aba === 'materiais' && <Materiais db={db} setDb={setDb} setAviso={setAviso} />}
        {aba === 'config' && <Config db={db} setDb={setDb} setAviso={setAviso} />}
      </main>
    </div>
  );
}

/* ---------- lista de propostas ---------- */
function ListaPropostas({ db, setDb, abrir, setAviso }) {
  const [disc, setDisc] = useState('Mecânica');
  const [base, setBase] = useState('branco');
  const [filtro, setFiltro] = useState('Todas');
  const fmt = FORMATOS[db.config.formatoNumero || 'porDisciplina'];
  const criar = () => {
    const g = gerarNumero(db.config, disc);
    let p;
    if (base === 'branco') p = propostaEmBranco(disc, g.seq, db.config.ano, hojeISO(), g.numero);
    else {
      const o = clone(db.propostas.find((x) => x.id === base));
      p = { ...o, id: 'p' + g.seq + '-' + Date.now(), seq: g.seq, numero: g.numero, ano: db.config.ano, rev: 'R00', disciplina: disc, revisoes: [], criadaEm: hojeISO() };
      p.dados.dataEmissao = hojeISO();
    }
    setDb((d) => ({ ...d, config: g.config, propostas: [p, ...d.propostas] }));
    setAviso(`Proposta ${numeroProposta(p)} criada.`);
    abrir(p.id);
  };
  const lista = db.propostas.filter((p) => filtro === 'Todas' || p.disciplina === filtro);
  return (
    <div className="pilha">
    <section className="como-funciona">
      <div className="passo-guia"><span>1</span><div><strong>Crie a proposta</strong><p>Escolha a disciplina ao lado. O número sai pronto na hora.</p></div></div>
      <div className="passo-guia"><span>2</span><div><strong>Preencha as etapas</strong><p>Dados, escopo, materiais, mão de obra, preço e condições. Tudo salva sozinho.</p></div></div>
      <div className="passo-guia"><span>3</span><div><strong>Gere o Word e o PDF</strong><p>Na última etapa. Mudou algo depois de enviar? Gere uma revisão (R01, R02…).</p></div></div>
    </section>
    <div className="grade-2">
      <section className="card">
        <div className="card-topo">
          <h2>Propostas</h2>
          <div className="pills">{['Todas', ...DISCIPLINAS].map((f) => <button key={f} className={filtro === f ? 'pill on' : 'pill'} onClick={() => setFiltro(f)}>{f}</button>)}</div>
        </div>
        <div className="tabela-box">
          <table className="tabela">
            <thead><tr><th>Número</th><th>Cliente / objeto</th><th>Disciplina</th><th>Rev.</th><th style={{ textAlign: 'right' }}>Valor</th><th>Emissão</th><th /></tr></thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <td className="forte">{numeroProposta(p)}</td>
                  <td>{p.dados.titulo || p.dados.cliente || <em className="suave">sem título</em>}</td>
                  <td><DiscTag d={p.disciplina} /></td><td>{p.rev}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{brl(resumo(p).total)}</td>
                  <td>{dataBR(p.dados.dataEmissao)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn escuro" onClick={() => abrir(p.id)}>Abrir proposta</button>{' '}
                    <Confirma className="btn-remover" aria="Excluir proposta" pergunta={`Excluir ${numeroProposta(p)}?`} onSim={() => setDb((d) => ({ ...d, propostas: d.propostas.filter((x) => x.id !== p.id) }))}>Excluir</Confirma>
                  </td>
                </tr>
              ))}
              {!lista.length && <tr><td colSpan={7} className="suave">Nenhuma proposta nesse filtro.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <aside className="card destaque">
        <h2>Nova proposta</h2>
        <div className="rotulo">1. Escolha a disciplina</div>
        <div className="pills">{DISCIPLINAS.map((d) => <button key={d} className={disc === d ? 'pill on' : 'pill'} onClick={() => setDisc(d)}>{d}</button>)}</div>
        <p className="suave pequeno" style={{ margin: 0 }}>{DESC_DISC[disc]}</p>
        <div className="rotulo">2. Como você quer começar?</div>
        <div className="formatos">
          <label className={'formato' + (base === 'branco' ? ' on' : '')}>
            <input type="radio" name="partida" checked={base === 'branco'} onChange={() => setBase('branco')} />
            <span><strong>Proposta nova, do zero</strong><small>Vem só com o modelo de {disc}: textos institucionais, normas da disciplina, condições comerciais padrão e BDI 12% / 20% / 21%. Escopo, materiais e custos ficam em branco.</small></span>
          </label>
          <label className={'formato' + (base !== 'branco' ? ' on' : '')}>
            <input type="radio" name="partida" checked={base !== 'branco'} onChange={() => setBase(db.propostas[0] ? db.propostas[0].id : 'branco')} disabled={!db.propostas.length} />
            <span><strong>Copiar uma proposta que já existe</strong><small>Para um serviço parecido com outro já orçado. Copia escopo, normas, materiais, mão de obra, custos e condições. Recebe número novo, revisão R00 e data de hoje; o histórico de revisões não é copiado.</small></span>
          </label>
        </div>
        {base !== 'branco' && (
          <Campo label="Qual proposta copiar?">
            <select value={base} onChange={(e) => setBase(e.target.value)}>
              {db.propostas.map((p) => <option key={p.id} value={p.id}>{numeroProposta(p)} {p.rev} – {p.dados.clienteCurto || p.dados.cliente || 'sem cliente'} ({p.disciplina})</option>)}
            </select>
          </Campo>
        )}
        <div className="numero-box"><div>3. Número que será criado ao clicar em “Criar proposta”</div><strong>{previaNumero(db.config, disc)} · R00</strong><div>Formato: {fmt.nome}</div></div>
        <button className="btn amarelo largo" onClick={criar}>Criar proposta</button>
        <Ajuda titulo="De onde vem o número?">O app guarda o último número usado e soma 1 a cada proposta criada. O número nunca se repete, mesmo que a proposta seja excluída. Cada disciplina tem o seu prefixo: <strong>MEC</strong> (mecânica), <strong>ELE</strong> (elétrica) e <strong>INC</strong> (incêndio). O formato pode ser trocado em <strong>Configurações e backup</strong>.</Ajuda>
      </aside>
    </div>
    </div>
  );
}

/* ---------- editor ---------- */
const PASSOS = ['Dados', 'Escopo técnico', 'Materiais', 'Mão de obra e prazos', 'Precificação', 'Condições e aceite', 'Gerar Word / PDF'];
const AJUDA_PASSO = [
  ['Quem é o cliente e qual é o documento de referência', 'Esses campos vão para a capa da proposta. A validade é calculada sozinha a partir da data de emissão.'],
  ['O texto técnico da proposta', 'Cada bloco desta etapa vira uma seção do Word: apresentação, objeto (1), escopo (2), normas (3), especificações (4), metodologia, segurança, premissas e garantia. Blocos vazios não aparecem no documento.'],
  ['Os materiais e o custo deles', 'Busque pelo código ou pelo nome no cadastro de materiais: o preço vem junto. A soma vira o custo de materiais (item 2 da proposta comercial). Desmarque “Sai no item 5” para um material entrar no custo sem aparecer na tabela do documento.'],
  ['Quem trabalha, por quanto tempo e quanto custa', 'Escolha a função e o R$/HH vem do banco de preços; o custo é quantidade × dias × horas por dia × R$/HH. O histograma (7) e o cronograma (8) aparecem no documento.'],
  ['Como o custo vira preço de venda', 'Preencha os demais custos e os percentuais. O app divide o custo por (1 − risco − lucro − impostos), igual à planilha. Embaixo você vê exatamente como o item 12 vai sair no documento.'],
  ['Condições comerciais e quem assina', 'Prazo, pagamento, faturamento e as demais condições. A validade é escrita sozinha. O assinante aparece no aceite (item 14).'],
  ['Conferir e baixar os arquivos', 'Confira o checklist e baixe o Word e o PDF. Se precisar mudar algo depois de enviar ao cliente, clique em “Gerar revisão”: a versão atual fica guardada e a nova recebe R01, R02…'],
];

function statusPasso(p, i, R) {
  const t = (v) => !!String(v || '').trim();
  switch (i) {
    case 0: return t(p.dados.cliente) && t(p.dados.titulo) && t(p.dados.docRef) ? 'ok' : 'falta';
    case 1: return t(p.textos.objeto) && p.escopo.some((s) => s.itens.some(t)) ? 'ok' : 'falta';
    case 2: return p.materiais.length ? 'ok' : 'falta';
    case 3: return p.custos.mo.length ? 'ok' : 'falta';
    case 4: return R.total > 0 ? 'ok' : 'falta';
    case 5: return t(p.assinante.nome) && p.condicoes.some((c) => t(c.texto)) ? 'ok' : 'falta';
    default: return '';
  }
}

function Editor({ p, db, setDb, upd, voltar, setAviso }) {
  const [passo, setPassoRaw] = useState(0);
  const setPasso = (i) => { setPassoRaw(i); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignora */ } };
  const R = resumo(p);
  const set = (path, v) => upd((q) => { const ks = path.split('.'); let o = q; ks.slice(0, -1).forEach((k) => { o = o[k]; }); o[ks.at(-1)] = v; return q; });
  return (
    <div>
      <div className="editor-topo">
        <div>
          <button className="btn pequeno" onClick={voltar}>← Voltar para a lista de propostas</button>
          <h1>{numeroProposta(p)} · <span className="rev">{p.rev}</span></h1>
          <div className="suave">{p.dados.titulo || 'Sem título'} · {p.disciplina}</div>
        </div>
        <div className="total-box"><span>Preço global</span><strong>{brl(R.total)}</strong></div>
      </div>
      <nav className="passos" aria-label="Etapas da proposta">
        {PASSOS.map((t, i) => {
          const st = statusPasso(p, i, R);
          return (
            <button key={t} className={(i === passo ? 'ativo ' : '') + (st === 'ok' ? 'ok' : st === 'falta' ? 'falta' : '')} onClick={() => setPasso(i)}
              title={st === 'ok' ? 'Etapa preenchida' : st === 'falta' ? 'Falta preencher' : ''}>
              <span>{st === 'ok' ? '✓' : i + 1}</span>{t}{st === 'falta' && <em className="ponto-falta" aria-label="falta preencher" />}
            </button>
          );
        })}
      </nav>
      <div className="legenda-passos"><span><i className="leg-ok">✓</i> etapa preenchida</span><span><i className="leg-falta" /> falta preencher</span><span>Clique em qualquer etapa para ir direto a ela.</span></div>
      <div className="passo-corpo">
        <Ajuda titulo={`Etapa ${passo + 1} · ${AJUDA_PASSO[passo][0]}`}>{AJUDA_PASSO[passo][1]}</Ajuda>
        {passo === 0 && <PassoDados p={p} set={set} />}
        {passo === 1 && <PassoEscopo p={p} set={set} />}
        {passo === 2 && <PassoMateriais p={p} set={set} db={db} setAviso={setAviso} />}
        {passo === 3 && <PassoMO p={p} set={set} db={db} setAviso={setAviso} />}
        {passo === 4 && <PassoPreco p={p} set={set} R={R} setAviso={setAviso} />}
        {passo === 5 && <PassoCondicoes p={p} set={set} />}
        {passo === 6 && <PassoGerar p={p} upd={upd} R={R} db={db} setAviso={setAviso} />}
      </div>
      <div className="navegacao">
        <button className="btn grande" disabled={passo === 0} onClick={() => setPasso(passo - 1)}>← Voltar etapa</button>
        <span className="suave">Etapa {passo + 1} de {PASSOS.length} · salvo automaticamente</span>
        {passo < PASSOS.length - 1
          ? <button className="btn amarelo grande" onClick={() => setPasso(passo + 1)}>Próximo: {PASSOS[passo + 1]} →</button>
          : <button className="btn grande" onClick={voltar}>Voltar para a lista de propostas</button>}
      </div>
    </div>
  );
}

function PassoDados({ p, set }) {
  const d = p.dados;
  return (
    <section className="card">
      <h2>Dados da proposta e do cliente</h2>
      <div className="linha-campos">
        <Campo label="Cliente (razão social e unidade)" largura="420px"><Txt value={d.cliente} onChange={(v) => set('dados.cliente', v)} /></Campo>
        <Campo label="Nome curto (usado no nome do arquivo)" largura="220px"><Txt value={d.clienteCurto} onChange={(v) => set('dados.clienteCurto', v)} /></Campo>
        <Campo label="A/C" largura="200px"><Txt value={d.ac} onChange={(v) => set('dados.ac', v)} /></Campo>
        <Campo label="Contato (e-mail | telefone)" largura="380px"><Txt value={d.contato} onChange={(v) => set('dados.contato', v)} /></Campo>
        <Campo label="Título da capa (CLIENTE | OBJETO | CIDADE-UF)" largura="620px"><Txt value={d.titulo} onChange={(v) => set('dados.titulo', v)} /></Campo>
        <Campo label="Documento de referência do cliente" largura="420px"><Txt value={d.docRef} onChange={(v) => set('dados.docRef', v)} /></Campo>
        <Campo label="Cidade de emissão" largura="200px"><Txt value={d.cidadeEmissao} onChange={(v) => set('dados.cidadeEmissao', v)} /></Campo>
        <Campo label="Data de emissão" largura="180px"><input type="date" value={d.dataEmissao} onChange={(e) => set('dados.dataEmissao', e.target.value)} /></Campo>
        <Campo label="Validade (dias corridos)" largura="160px"><Num value={d.validadeDias} onChange={(v) => set('dados.validadeDias', v)} /></Campo>
        <Campo label="Disciplina" largura="180px"><select value={p.disciplina} onChange={(e) => set('disciplina', e.target.value)}>{DISCIPLINAS.map((d) => <option key={d}>{d}</option>)}</select></Campo>
      </div>
      <p className="suave">Validade que vai sair na proposta: {textoValidade(p)}</p>
      <p className="suave pequeno">Número da proposta: <strong>{numeroProposta(p)}</strong>. Ele foi definido na criação e não muda se você trocar a disciplina aqui.</p>
    </section>
  );
}

function PassoEscopo({ p, set }) {
  return (
    <div className="pilha">
      <section className="card">
        <h2>Apresentação institucional</h2>
        <ListaTextos itens={p.textos.apresentacao} onChange={(v) => set('textos.apresentacao', v)} rotuloNovo="Adicionar parágrafo" />
        <div className="linha-campos">
          <Campo label="Nosso diferencial" largura="480px"><Area value={p.textos.diferencial} onChange={(v) => set('textos.diferencial', v)} /></Campo>
          <Campo label="Nosso compromisso" largura="480px"><Area value={p.textos.compromisso} onChange={(v) => set('textos.compromisso', v)} /></Campo>
        </div>
      </section>
      <section className="card"><h2>1 · Apresentação e objeto</h2><Area rows={3} value={p.textos.objeto} onChange={(v) => set('textos.objeto', v)} /></section>
      <section className="card">
        <h2>2 · Escopo técnico</h2>
        {p.escopo.map((s, i) => (
          <div key={i} className="subbloco">
            <div className="linha-campos">
              <Campo label={`Subitem 2.${i + 1} – título`} largura="760px"><Txt value={s.titulo} onChange={(v) => { const a = clone(p.escopo); a[i].titulo = v; set('escopo', a); }} /></Campo>
              <button className="link perigo" onClick={() => set('escopo', p.escopo.filter((_, j) => j !== i))}>Remover subitem</button>
            </div>
            <ListaTextos itens={s.itens} onChange={(v) => { const a = clone(p.escopo); a[i].itens = v; set('escopo', a); }} />
          </div>
        ))}
        <button className="btn pequeno" onClick={() => set('escopo', [...p.escopo, { titulo: '', itens: [''] }])}>+ Subitem do escopo</button>
      </section>
      <section className="card"><h2>3 · Normas e referências técnicas</h2>
        <TabelaEditavel colunas={[{ k: 'ref', t: 'Referência', w: '32%' }, { k: 'aplicacao', t: 'Aplicação', area: true }]} linhas={p.normas} onChange={(v) => set('normas', v)} novo={() => ({ ref: '', aplicacao: '' })} />
        <p className="suave pequeno">Informe a edição/ano da norma quando for relevante para o cliente (ex.: ABNT NBR 8800:2024 – confirmar a edição vigente).</p>
      </section>
      <section className="card"><h2>4 · Especificações técnicas</h2>
        <TabelaEditavel colunas={[{ k: 'comp', t: 'Componente', w: '28%' }, { k: 'espec', t: 'Especificação', area: true }]} linhas={p.especificacoes} onChange={(v) => set('especificacoes', v)} novo={() => ({ comp: '', espec: '' })} />
      </section>
      <section className="card"><h2>Metodologia de execução</h2><ListaTextos itens={p.metodologia} onChange={(v) => set('metodologia', v)} /></section>
      <section className="card"><h2>Segurança do trabalho</h2><ListaTextos itens={p.seguranca} onChange={(v) => set('seguranca', v)} /></section>
      <section className="card"><h2>Premissas, responsabilidades e exclusões</h2>
        <Campo label="Título das responsabilidades do cliente"><Txt value={p.textos.respClienteTitulo} onChange={(v) => set('textos.respClienteTitulo', v)} /></Campo>
        <ListaTextos itens={p.respCliente} onChange={(v) => set('respCliente', v)} />
        <div className="rotulo">Itens não incluídos</div>
        <ListaTextos itens={p.naoIncluidos} onChange={(v) => set('naoIncluidos', v)} />
      </section>
      <section className="card"><h2>Garantia de desempenho</h2><Area value={p.textos.garantia} onChange={(v) => set('textos.garantia', v)} /></section>
    </div>
  );
}

function PassoMateriais({ p, set, db, setAviso }) {
  const [busca, setBusca] = useState('');
  const achados = busca.trim().length < 2 ? [] : db.materiais.filter((m) => (m.codigo + ' ' + m.desc).toLowerCase().includes(busca.toLowerCase())).slice(0, 8);
  const total = p.materiais.reduce((a, l) => a + custoLinha(l), 0);
  const desatualizados = p.materiais.filter((l) => { const m = db.materiais.find((x) => x.codigo === l.codigo); return m && m.preco !== l.unit; });
  const sincronizar = () => set('materiais', p.materiais.map((l) => { const m = db.materiais.find((x) => x.codigo === l.codigo); return m ? { ...l, unit: m.preco, desc: m.desc, un: m.un } : l; }));
  return (
    <div className="pilha">
      <section className="card">
        <div className="card-topo"><h2>5 · Materiais da proposta</h2><BaixarSecao p={p} secoes={['materiais']} rotulo="Baixar lista de materiais com custos:" setAviso={setAviso} /></div>
        <Campo label="Texto antes da tabela"><Txt value={p.textos.materiaisIntro} onChange={(v) => set('textos.materiaisIntro', v)} /></Campo>
        <div className="busca">
          <Campo label="Buscar no cadastro de materiais (código ou descrição)"><Txt value={busca} onChange={setBusca} placeholder="ex.: viga, TUB-0001" /></Campo>
          {achados.map((m) => {
            const sit = situacaoCotacao(m, db.config.validadeCotacao);
            return (
              <div key={m.codigo} className="achado">
                <strong>{m.codigo}</strong><span>{m.desc}</span><span>{m.un} · {brl(m.preco)}</span><Badge tipo={corSit[sit]}>{sit}</Badge>
                <button className="btn pequeno" onClick={() => { set('materiais', [...p.materiais, { codigo: m.codigo, desc: m.desc, un: m.un, qtd: 1, unit: m.preco, naProposta: true }]); setBusca(''); }}>Incluir</button>
              </div>
            );
          })}
        </div>
        {desatualizados.length > 0 && (
          <div className="alerta">{desatualizados.length} material(is) com preço diferente do cadastro atual. <button className="link" onClick={sincronizar}>Atualizar com os preços do cadastro</button></div>
        )}
        <div className="tabela-box">
          <table className="tabela">
            <thead><tr><th style={{ width: 90 }}>Código</th><th>Descrição</th><th style={{ width: 70 }}>Un.</th><th style={{ width: 90 }}>Qtd.</th><th style={{ width: 120 }}>Custo unit.</th><th style={{ width: 120, textAlign: 'right' }}>Custo total</th><th style={{ width: 90 }}>Cotação</th><th style={{ width: 80 }}>Sai no item 5</th><th style={{ width: 36 }} /></tr></thead>
            <tbody>
              {p.materiais.map((l, i) => {
                const m = db.materiais.find((x) => x.codigo === l.codigo);
                const sit = m ? situacaoCotacao(m, db.config.validadeCotacao) : 'Sem cotação';
                const upd = (k, v) => { const a = clone(p.materiais); a[i][k] = v; set('materiais', a); };
                return (
                  <tr key={i}>
                    <td className="forte">{l.codigo || '—'}</td>
                    <td><textarea rows={2} value={l.desc} onChange={(e) => upd('desc', e.target.value)} /></td>
                    <td><Txt value={l.un} onChange={(v) => upd('un', v)} /></td>
                    <td><Num value={l.qtd} onChange={(v) => upd('qtd', v)} /></td>
                    <td><Num value={l.unit} onChange={(v) => upd('unit', v)} /></td>
                    <td style={{ textAlign: 'right' }}>{brl(custoLinha(l))}</td>
                    <td><Badge tipo={corSit[sit]}>{sit}</Badge></td>
                    <td style={{ textAlign: 'center' }}><input type="checkbox" checked={!!l.naProposta} onChange={(e) => upd('naProposta', e.target.checked)} aria-label="Mostrar na tabela de materiais da proposta" /></td>
                    <td><button className="btn-remover" aria-label="Remover" onClick={() => set('materiais', p.materiais.filter((_, j) => j !== i))}>Remover</button></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td colSpan={5} className="forte">Custo direto de materiais</td><td style={{ textAlign: 'right' }} className="forte">{brl(total)}</td><td colSpan={3} /></tr></tfoot>
          </table>
          <button className="link" onClick={() => set('materiais', [...p.materiais, { codigo: '', desc: '', un: 'vb', qtd: 1, unit: 0, naProposta: true }])}>+ Material avulso (sem código)</button>
        </div>
      </section>
    </div>
  );
}

function PassoMO({ p, set, db, setAviso }) {
  const h = p.histograma, c = p.cronograma;
  const setSemanas = (obj, k, nsem, fill) => set(k, { ...obj, semanas: nsem, linhas: obj.linhas.map((l) => { const arr = [...(l.v || l.s)]; while (arr.length < nsem) arr.push(fill); arr.length = nsem; return l.v ? { ...l, v: arr } : { ...l, s: arr }; }) });
  const total = p.custos.mo.reduce((a, l) => a + custoMO(l), 0);
  const sincronizar = () => set('custos.mo', p.custos.mo.map((l) => { const f = db.funcoes.find((x) => x.id === l.funcaoId); return f && !l.manual ? { ...l, valorHH: f.valorHH, funcao: f.nome } : l; }));
  return (
    <div className="pilha">
      <section className="card">
        <div className="card-topo"><h2>Custo de mão de obra</h2><BaixarSecao p={p} secoes={['mo']} rotulo="Baixar mão de obra detalhada:" setAviso={setAviso} /></div>
        <p className="suave">Escolha a função do banco de preços (o valor da hora vem automaticamente) ou use “valor fechado” quando o custo vier de outra planilha.</p>
        <div className="tabela-box">
          <table className="tabela">
            <thead><tr><th>Função</th><th style={{ width: 70 }}>Qtd.</th><th style={{ width: 80 }}>Dias</th><th style={{ width: 80 }}>h/dia</th><th style={{ width: 110 }}>R$/HH</th><th style={{ width: 80 }}>HH</th><th style={{ width: 130, textAlign: 'right' }}>Custo</th><th style={{ width: 36 }} /></tr></thead>
            <tbody>
              {p.custos.mo.map((l, i) => {
                const upd = (patch) => { const a = clone(p.custos.mo); a[i] = { ...a[i], ...patch }; set('custos.mo', a); };
                return (
                  <tr key={i}>
                    <td>
                      {l.manual ? <Txt value={l.funcao} onChange={(v) => upd({ funcao: v })} />
                        : <select value={l.funcaoId} onChange={(e) => { const f = db.funcoes.find((x) => x.id === e.target.value); upd({ funcaoId: e.target.value, funcao: f ? f.nome : '', valorHH: f ? f.valorHH : 0 }); }}>
                          <option value="">Escolha a função…</option>
                          {db.funcoes.map((f) => <option key={f.id} value={f.id}>{f.nome} ({f.disciplina})</option>)}
                        </select>}
                    </td>
                    {l.manual ? (<><td colSpan={4} className="suave">valor fechado</td><td /><td><Num value={l.valor} onChange={(v) => upd({ valor: v })} /></td></>)
                      : (<><td><Num value={l.qtd} onChange={(v) => upd({ qtd: v })} /></td><td><Num value={l.dias} onChange={(v) => upd({ dias: v })} /></td><td><Num value={l.horasDia} onChange={(v) => upd({ horasDia: v })} /></td><td><Num value={l.valorHH} onChange={(v) => upd({ valorHH: v })} /></td><td>{num2(hhMO(l))}</td><td style={{ textAlign: 'right' }}>{brl(custoMO(l))}</td></>)}
                    <td><button className="btn-remover" aria-label="Remover" onClick={() => set('custos.mo', p.custos.mo.filter((_, j) => j !== i))}>Remover</button></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td colSpan={6} className="forte">Custo direto de mão de obra</td><td style={{ textAlign: 'right' }} className="forte">{brl(total)}</td><td /></tr></tfoot>
          </table>
          <div className="acoes-linha">
            <button className="link" onClick={() => set('custos.mo', [...p.custos.mo, { funcaoId: '', funcao: '', qtd: 1, dias: 20, horasDia: 8.8, valorHH: 0, manual: false, valor: 0 }])}>+ Função do banco</button>
            <button className="link" onClick={() => set('custos.mo', [...p.custos.mo, { funcaoId: '', funcao: 'Mão de obra (valor fechado)', manual: true, valor: 0 }])}>+ Valor fechado</button>
            <button className="link" onClick={sincronizar}>Atualizar R$/HH com o banco de preços</button>
          </div>
        </div>
      </section>
      <section className="card">
        <div className="card-topo"><h2>7 · Histograma da mão de obra</h2><Campo label="Semanas"><Num value={h.semanas} min={1} max={26} onChange={(v) => setSemanas(h, 'histograma', Math.max(1, Math.min(26, v || 1)), 0)} /></Campo></div>
        <div className="tabela-box"><table className="tabela"><thead><tr><th>Função</th>{Array.from({ length: h.semanas }, (_, i) => <th key={i} style={{ width: 64 }}>S{i + 1}</th>)}<th style={{ width: 36 }} /></tr></thead>
          <tbody>{h.linhas.map((l, i) => (
            <tr key={i}><td><Txt value={l.funcao} onChange={(v) => { const a = clone(h); a.linhas[i].funcao = v; set('histograma', a); }} /></td>
              {l.v.map((x, k) => <td key={k}><Num value={x} onChange={(v) => { const a = clone(h); a.linhas[i].v[k] = v; set('histograma', a); }} /></td>)}
              <td><button className="btn-remover" aria-label="Remover" onClick={() => set('histograma', { ...h, linhas: h.linhas.filter((_, j) => j !== i) })}>Remover</button></td></tr>
          ))}</tbody></table>
          <button className="link" onClick={() => set('histograma', { ...h, linhas: [...h.linhas, { funcao: '', v: Array(h.semanas).fill(0) }] })}>+ Função</button></div>
      </section>
      <section className="card">
        <div className="card-topo"><h2>8 · Cronograma físico</h2><Campo label="Semanas"><Num value={c.semanas} min={1} max={26} onChange={(v) => setSemanas(c, 'cronograma', Math.max(1, Math.min(26, v || 1)), false)} /></Campo></div>
        <div className="tabela-box"><table className="tabela"><thead><tr><th>Atividade</th>{Array.from({ length: c.semanas }, (_, i) => <th key={i} style={{ width: 56 }}>S{i + 1}</th>)}<th style={{ width: 36 }} /></tr></thead>
          <tbody>{c.linhas.map((l, i) => (
            <tr key={i}><td><Txt value={l.atividade} onChange={(v) => { const a = clone(c); a.linhas[i].atividade = v; set('cronograma', a); }} /></td>
              {l.s.map((x, k) => <td key={k} style={{ textAlign: 'center' }}><button className={x ? 'celula on' : 'celula'} aria-label={`Semana ${k + 1}`} onClick={() => { const a = clone(c); a.linhas[i].s[k] = !x; set('cronograma', a); }}>{x ? 'X' : ''}</button></td>)}
              <td><button className="btn-remover" aria-label="Remover" onClick={() => set('cronograma', { ...c, linhas: c.linhas.filter((_, j) => j !== i) })}>Remover</button></td></tr>
          ))}</tbody></table>
          <button className="link" onClick={() => set('cronograma', { ...c, linhas: [...c.linhas, { atividade: '', s: Array(c.semanas).fill(false) }] })}>+ Atividade</button></div>
      </section>
    </div>
  );
}

function PassoPreco({ p, set, R, setAviso }) {
  const cols = [{ k: 'desc', t: 'Descrição', area: true }, { k: 'un', t: 'Un.', w: 80 }, { k: 'qtd', t: 'Qtd.', w: 90, num: true }, { k: 'unit', t: 'Custo unit.', w: 120, num: true }, { k: 'tot', t: 'Custo total', w: 130, num: true, calc: (l) => brl(custoLinha(l)) }];
  const novo = () => ({ desc: '', un: 'vb', qtd: 1, unit: 0 });
  return (
    <div className="pilha">
      <details className="card baixar-destaque">
        <summary><strong>Baixar precificação detalhada (Excel ou PDF)</strong><span className="suave pequeno"> · documento interno, contém custos: não envie ao cliente</span><span className="ajuda-acao"><span className="abrir">Mostrar opções</span><span className="fechar">Fechar</span></span></summary>
        <div className="pilha-curta">
          <BaixarSecao p={p} secoes={['materiais']} rotulo="Materiais" setAviso={setAviso} />
          <BaixarSecao p={p} secoes={['mo']} rotulo="Mão de obra" setAviso={setAviso} />
          <BaixarSecao p={p} secoes={['custos']} rotulo="Serviços, instalações e operacional" setAviso={setAviso} />
          <BaixarSecao p={p} secoes={['resumo']} rotulo="Resumo e preço de venda" setAviso={setAviso} />
          <BaixarSecao p={p} secoes={['resumo', 'materiais', 'mo', 'custos']} rotulo="Precificação completa" setAviso={setAviso} />
        </div>
      </details>
      <section className="card">
        <h2>Formação do preço de venda</h2>
        <div className="linha-campos">
          <Campo label="Risco + despesas ADM (%)" largura="180px"><Num value={p.bdi.risco} onChange={(v) => set('bdi.risco', v)} /></Campo>
          <Campo label="Lucro (%)" largura="140px"><Num value={p.bdi.lucro} onChange={(v) => set('bdi.lucro', v)} /></Campo>
          <Campo label="Impostos (%)" largura="140px"><Num value={p.bdi.imp} onChange={(v) => set('bdi.imp', v)} /></Campo>
          <div className="kpi"><span>Divisor</span><strong>{R.divisor.toFixed(2).replace('.', ',')}</strong></div>
          <div className="kpi amarelo"><span>Fator de venda</span><strong>{R.fator.toFixed(4).replace('.', ',')}</strong></div>
        </div>
        <p className="suave pequeno">Preço de venda = custo ÷ (1 − soma dos percentuais), mesma regra da planilha de custo.</p>
      </section>
      {[['st', 'Serviços técnicos'], ['inst', 'Instalações provisórias e equipamentos'], ['op', 'Operacional']].map(([k, t]) => (
        <section className="card" key={k}><h2>{t}</h2><TabelaEditavel colunas={cols} linhas={p.custos[k]} onChange={(v) => set('custos.' + k, v)} novo={novo} /></section>
      ))}
      <section className="card">
        <h2>Resumo por categoria</h2>
        <div className="tabela-box"><table className="tabela">
          <thead><tr><th>Categoria</th><th>Item da proposta</th><th style={{ textAlign: 'right' }}>Custo direto</th><th style={{ textAlign: 'right' }}>Venda</th><th style={{ textAlign: 'right' }}>%</th></tr></thead>
          <tbody>{CATEGORIAS.map((c) => <tr key={c.k}><td>{c.nome}</td><td>Item {c.item}</td><td style={{ textAlign: 'right' }}>{brl(R.custo[c.k])}</td><td style={{ textAlign: 'right' }}>{brl(R.venda[c.k])}</td><td style={{ textAlign: 'right' }}>{R.total ? ((R.venda[c.k] / R.total) * 100).toFixed(1).replace('.', ',') + '%' : '—'}</td></tr>)}</tbody>
          <tfoot><tr><td className="forte">Total</td><td /><td style={{ textAlign: 'right' }} className="forte">{brl(R.custoTotal)}</td><td style={{ textAlign: 'right' }} className="forte">{brl(R.total)}</td><td /></tr></tfoot>
        </table></div>
      </section>
      <section className="card escuro">
        <h2>12 · Proposta comercial (como sai no documento)</h2>
        <Campo label="Texto antes da tabela"><Area value={p.textos.comercialIntro} onChange={(v) => set('textos.comercialIntro', v)} /></Campo>
        {p.itensComerciais.map((d, i) => (
          <div className="item-comercial" key={i}>
            <span className="forte">{i + 1}</span>
            <textarea rows={2} value={d} onChange={(e) => { const a = [...p.itensComerciais]; a[i] = e.target.value; set('itensComerciais', a); }} />
            <strong>{brl(R.itens[i])}</strong>
          </div>
        ))}
        <div className="item-comercial total"><span /><span>PREÇO GLOBAL (impostos inclusos)</span><strong>{brl(R.total)}</strong></div>
      </section>
    </div>
  );
}

function PassoCondicoes({ p, set }) {
  return (
    <div className="pilha">
      <section className="card">
        <h2>13 · Condições comerciais</h2>
        <TabelaEditavel colunas={[{ k: 'rotulo', t: 'Condição', w: '24%' }, { k: 'texto', t: 'Texto', area: true }]} linhas={p.condicoes} onChange={(v) => set('condicoes', v)} novo={() => ({ rotulo: '', texto: '' })} />
        <p className="suave">A validade é calculada sozinha a partir da data de emissão: <strong>{textoValidade(p)}</strong></p>
      </section>
      <section className="card">
        <h2>14 · Aceite</h2>
        <div className="linha-campos">
          <Campo label="Assinante" largura="240px"><Txt value={p.assinante.nome} onChange={(v) => set('assinante.nome', v)} /></Campo>
          <Campo label="Cargo | empresa" largura="420px"><Txt value={p.assinante.cargo} onChange={(v) => set('assinante.cargo', v)} /></Campo>
          <Campo label="E-mail" largura="280px"><Txt value={p.assinante.email} onChange={(v) => set('assinante.email', v)} /></Campo>
          <Campo label="Telefone" largura="200px"><Txt value={p.assinante.tel} onChange={(v) => set('assinante.tel', v)} /></Campo>
          <Campo label="Empresa no “De acordo – cliente”" largura="420px"><Txt value={p.aceiteCliente} onChange={(v) => set('aceiteCliente', v)} /></Campo>
        </div>
      </section>
    </div>
  );
}

function PassoGerar({ p, upd, R, db, setAviso }) {
  const [gerando, setGerando] = useState('');
  const [urlPdf, setUrlPdf] = useState('');
  useEffect(() => () => { if (urlPdf) URL.revokeObjectURL(urlPdf); }, [urlPdf]);
  const visualizar = async () => {
    setGerando('ver');
    try { const { blobPDF } = await import('./pdf.js'); const b = await blobPDF(p); setUrlPdf(URL.createObjectURL(b)); }
    catch (e) { console.error(e); setAviso('Erro ao montar a visualização: ' + e.message); }
    setGerando('');
  };
  const run = async (tipo, alvo) => {
    setGerando(tipo);
    try { if (tipo === 'word') { const { gerarWord } = await import('./docx.js'); await gerarWord(alvo); } else { const { gerarPDF } = await import('./pdf.js'); await gerarPDF(alvo); } } catch (e) { console.error(e); setAviso('Erro ao gerar: ' + e.message); }
    setGerando('');
  };
  const checks = [
    ['Cliente, título e documento de referência preenchidos', !!(p.dados.cliente && p.dados.titulo && p.dados.docRef)],
    ['Objeto e escopo técnico preenchidos', !!(p.textos.objeto && p.escopo.some((s) => s.itens.some((t) => t.trim())))],
    ['Divisor de preço válido (maior que zero)', R.divisor > 0],
    ['Preço global maior que zero', R.total > 0],
    ['Nenhum material com cotação vencida', p.materiais.every((l) => { const m = db.materiais.find((x) => x.codigo === l.codigo); return !m || situacaoCotacao(m, db.config.validadeCotacao) !== 'Vencida'; })],
    ['Assinante preenchido', !!p.assinante.nome],
  ];
  const novaRevisao = () => {
    upd((q) => {
      const snap = clone(q); delete snap.revisoes;
      q.revisoes = [...(q.revisoes || []), { rev: q.rev, data: q.dados.dataEmissao, total: resumo(q).total, snap }];
      q.rev = proximaRev(q.rev); q.dados.dataEmissao = hojeISO();
      return q;
    });
    setAviso('Revisão criada. A data de emissão passou para hoje.');
  };
  return (
    <div className="grade-2">
      <section className="card">
        <h2>Gerar documento</h2>
        <p>Arquivo: <strong>{numeroProposta(p)} {p.rev}</strong> · preço global <strong>{brl(R.total)}</strong></p>
        <div className="acoes-linha">
          <button className="btn grande" disabled={!!gerando} onClick={visualizar}>{gerando === 'ver' ? 'Montando…' : urlPdf ? 'Atualizar visualização' : 'Visualizar PDF'}</button>
          <button className="btn escuro grande" disabled={!!gerando} onClick={() => run('word', p)}>{gerando === 'word' ? 'Gerando…' : 'Baixar Word (.docx)'}</button>
          <button className="btn amarelo grande" disabled={!!gerando} onClick={() => run('pdf', p)}>{gerando === 'pdf' ? 'Gerando…' : 'Baixar PDF'}</button>
        </div>
        <p className="suave pequeno">O Word usa o modelo de proposta da Thunder (capa, cabeçalho, rodapé e estilos). O PDF é gerado direto no navegador com o mesmo conteúdo; para um PDF idêntico ao Word, abra o .docx e use “Salvar como PDF”.</p>
        {urlPdf && (
          <div className="visualizador">
            <div className="visualizador-topo"><strong>Visualização do PDF</strong><button className="link" onClick={() => setUrlPdf('')}>Fechar</button></div>
            <iframe title="Visualização da proposta em PDF" src={urlPdf} />
          </div>
        )}
        <h3>Precificação detalhada (interna)</h3>
        <BaixarSecao p={p} secoes={['resumo', 'materiais', 'mo', 'custos']} rotulo="Planilha completa com custos:" setAviso={setAviso} />
        <h3>Checklist antes de emitir</h3>
        <ul className="checklist">{checks.map(([t, ok]) => <li key={t} className={ok ? 'ok' : 'nok'}><span>{ok ? '✓' : '!'}</span>{t}</li>)}</ul>
      </section>
      <aside className="card">
        <h2>Revisões</h2>
        <p className="suave">Atual: <strong>{p.rev}</strong> ({dataBR(p.dados.dataEmissao)})</p>
        <Confirma className="btn largo" pergunta={`Congelar a ${p.rev} e abrir a ${proximaRev(p.rev)}?`} onSim={novaRevisao}>Gerar revisão {proximaRev(p.rev)}</Confirma>
        <div className="revisoes">
          {[...(p.revisoes || [])].reverse().map((r) => (
            <div key={r.rev} className="revisao">
              <div><strong>{r.rev}</strong> · {dataBR(r.data)} · {brl(r.total)}</div>
              <div className="acoes-linha"><button className="link" onClick={() => run('word', r.snap)}>Word</button><button className="link" onClick={() => run('pdf', r.snap)}>PDF</button></div>
            </div>
          ))}
          {!(p.revisoes || []).length && <p className="suave pequeno">Nenhuma revisão anterior. Ao gerar uma revisão, a atual fica congelada aqui e pode ser baixada de novo a qualquer momento.</p>}
        </div>
      </aside>
    </div>
  );
}

/* ---------- banco de preços: funções ---------- */
function Funcoes({ db, setDb }) {
  const [nova, setNova] = useState({ nome: '', disciplina: 'Mecânica', valorHH: '' });
  const setF = (v) => setDb((d) => ({ ...d, funcoes: v }));
  const add = () => {
    if (!nova.nome.trim() || nova.valorHH === '') return;
    setF([...db.funcoes, { id: 'f' + Date.now(), nome: nova.nome.trim(), disciplina: nova.disciplina, valorHH: Number(nova.valorHH), fonte: 'Cadastrada em ' + dataBR(hojeISO()) }]);
    setNova({ nome: '', disciplina: nova.disciplina, valorHH: '' });
  };
  return (
    <div className="grade-2">
      <section className="card">
        <h2>Funções e valor da hora (custo)</h2>
        <TabelaEditavel colunas={[{ k: 'nome', t: 'Função' }, { k: 'disciplina', t: 'Disciplina', w: 140, opcoes: [...DISCIPLINAS, 'Geral'] }, { k: 'valorHH', t: 'R$/HH', w: 120, num: true }, { k: 'fonte', t: 'Fonte', w: 220 }]}
          linhas={db.funcoes} onChange={setF} />
        <p className="suave pequeno">Alterar um valor aqui não muda propostas já criadas. Dentro da proposta, use “Atualizar R$/HH com o banco de preços”.</p>
      </section>
      <aside className="card destaque">
        <h2>Inserir nova função</h2>
        <Campo label="Função"><Txt value={nova.nome} onChange={(v) => setNova({ ...nova, nome: v })} placeholder="ex.: Caldeireiro / montador" /></Campo>
        <div className="rotulo">Disciplina</div>
        <div className="pills">{[...DISCIPLINAS, 'Geral'].map((d) => <button key={d} className={nova.disciplina === d ? 'pill on' : 'pill'} onClick={() => setNova({ ...nova, disciplina: d })}>{d}</button>)}</div>
        <Campo label="Valor da hora (R$/HH, custo)"><Num value={nova.valorHH} onChange={(v) => setNova({ ...nova, valorHH: v })} /></Campo>
        <button className="btn amarelo largo" onClick={add} disabled={!nova.nome.trim() || nova.valorHH === ''}>Adicionar à tabela</button>
      </aside>
    </div>
  );
}

/* ---------- materiais ---------- */
function Materiais({ db, setDb, setAviso }) {
  const [plano, setPlano] = useState(null);
  const [arquivo, setArquivo] = useState('');
  const [erro, setErro] = useState('');
  const [filtro, setFiltro] = useState('Todos');
  const [busca, setBusca] = useState('');
  const [arrastando, setArrastando] = useState(false);
  const [novo, setNovo] = useState({ familia: 'EST', desc: '', un: 'm', preco: '', fornecedor: '' });
  const inputRef = useRef(null);
  const val = db.config.validadeCotacao;

  const processar = async (file) => {
    setErro(''); setPlano(null);
    if (!file) return;
    try { const linhas = await lerPlanilha(file); setArquivo(file.name); setPlano(planejarImportacao(linhas, db.materiais)); }
    catch (e) { setErro(e.message || 'Não consegui ler o arquivo.'); }
  };
  const confirmar = () => {
    const { lista, criados, atualizados } = aplicarImportacao(plano, db.materiais);
    setDb((d) => ({ ...d, materiais: lista }));
    setPlano(null);
    setAviso(`Importação concluída: ${criados} material(is) novo(s), ${atualizados} preço(s) atualizado(s).`);
  };
  const proxCodigo = (fam) => { const max = db.materiais.filter((m) => m.codigo.startsWith(fam + '-')).reduce((a, m) => Math.max(a, Number(m.codigo.split('-')[1]) || 0), 0); return `${fam}-${String(max + 1).padStart(4, '0')}`; };
  const cadastrar = () => {
    if (!novo.desc.trim()) return;
    const cod = proxCodigo(novo.familia);
    setDb((d) => ({ ...d, materiais: [...d.materiais, { codigo: cod, familia: novo.familia, desc: novo.desc.trim(), un: novo.un, preco: novo.preco === '' ? null : Number(novo.preco), fornecedor: novo.fornecedor, dataCotacao: novo.preco === '' ? '' : hojeISO(), prazo: '', obs: '', historico: [] }] }));
    setNovo({ ...novo, desc: '', preco: '', fornecedor: '' });
    setAviso(`Material cadastrado como ${cod}.`);
  };
  const comSit = db.materiais.map((m) => ({ ...m, sit: situacaoCotacao(m, val) }));
  const cont = (s) => comSit.filter((m) => m.sit === s).length;
  const lista = comSit.filter((m) => (filtro === 'Todos' || m.sit === filtro) && (!busca || (m.codigo + ' ' + m.desc + ' ' + m.fornecedor).toLowerCase().includes(busca.toLowerCase())));
  const tipoAcao = { Novo: 'ok', Atualizar: 'info', Revisar: 'atencao', Erro: 'erro' };

  return (
    <div className="pilha">
      <section className="grade-2 sem-margem">
        <div className={'upload' + (arrastando ? ' arrastando' : '')}
          onDragOver={(e) => { e.preventDefault(); setArrastando(true); }} onDragLeave={() => setArrastando(false)}
          onDrop={(e) => { e.preventDefault(); setArrastando(false); processar(e.dataTransfer.files[0]); }}>
          <svg aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M12 18v-6" /><path d="M9 14l3-3 3 3" /></svg>
          <h2>Subir planilha Excel</h2>
          <p>Arraste o arquivo aqui ou escolha no computador. Use a planilha padrão (.xlsx).</p>
          <input ref={inputRef} type="file" accept=".xlsx,.xls" hidden onChange={(e) => { processar(e.target.files[0]); e.target.value = ''; }} />
          <div className="acoes-linha centro">
            <button className="btn amarelo grande" onClick={() => inputRef.current.click()}>Escolher arquivo</button>
            <button className="btn" onClick={() => baixarModeloPlanilha().catch((e) => setAviso('Não foi possível baixar: ' + e.message))}>Baixar planilha padrão</button>
          </div>
          {erro && <div className="alerta erro">{erro}</div>}
        </div>
        <div className="card escuro">
          {!plano && (<>
            <h2>Antes de gravar, o sistema mostra o que vai fazer</h2>
            <ol className="claro">
              <li>Linhas sem código viram materiais novos, com código criado automaticamente pela família.</li>
              <li>Linhas com código atualizam preço, data e fornecedor; o preço anterior vai para o histórico.</li>
              <li>Descrições parecidas com um material já cadastrado ficam marcadas para você decidir.</li>
              <li>Linhas com erro (sem preço, sem unidade, código inexistente) são ignoradas.</li>
              <li>Nada é gravado até você clicar em Confirmar.</li>
            </ol>
          </>)}
          {plano && (<>
            <h2>{arquivo} · {plano.length} linha(s)</h2>
            <div className="previa">
              {plano.map((l, i) => (
                <div key={i} className="previa-linha">
                  <Badge tipo={tipoAcao[l.acao]}>{l.acao}</Badge>
                  <span className="codigo">{l.acao === 'Atualizar' ? l.alvo : l.novoCodigo || l.codigo || '—'}</span>
                  <span>linha {l.linha} · {l.desc} <em>({l.motivo})</em></span>
                  {l.acao === 'Revisar' && (
                    <select value={l.decisao} onChange={(e) => setPlano(plano.map((x, j) => (j === i ? { ...x, decisao: e.target.value } : x)))}>
                      <option value="novo">Criar novo ({l.novoCodigo})</option>
                      <option value="atualizar">Atualizar {l.alvo}</option>
                      <option value="ignorar">Ignorar linha</option>
                    </select>
                  )}
                </div>
              ))}
            </div>
            <div className="acoes-linha">
              <button className="btn amarelo" onClick={confirmar}>Confirmar importação</button>
              <button className="btn contorno-claro" onClick={() => setPlano(null)}>Cancelar</button>
            </div>
          </>)}
        </div>
      </section>

      <section className="kpis">
        {[['Vigente', 'ok'], ['Vencendo', 'atencao'], ['Vencida', 'erro'], ['Sem cotação', 'neutro']].map(([s, t]) => (
          <button key={s} className={'kpi-card ' + (filtro === s ? 'on' : '')} onClick={() => setFiltro(filtro === s ? 'Todos' : s)}><Badge tipo={t}>{s}</Badge><strong>{cont(s)}</strong></button>
        ))}
        <label className="kpi-card escuro">Validade da cotação (dias)<input type="number" value={val} onChange={(e) => setDb((d) => ({ ...d, config: { ...d.config, validadeCotacao: Number(e.target.value) || 0 } }))} /></label>
      </section>

      <div className="grade-2">
        <section className="card">
          <div className="card-topo">
            <h2>Cadastro de materiais {filtro !== 'Todos' && <small>· {filtro}</small>}</h2>
            <div className="acoes-linha"><Txt value={busca} onChange={setBusca} placeholder="Buscar…" /><button className="btn pequeno" onClick={() => exportarCadastro(db.materiais).catch((e) => setAviso('Não foi possível baixar: ' + e.message))}>Exportar cadastro (.xlsx)</button></div>
          </div>
          <div className="tabela-box">
            <table className="tabela">
              <thead><tr><th style={{ width: 90 }}>Código</th><th>Material / especificação</th><th style={{ width: 60 }}>Un.</th><th style={{ width: 110 }}>Custo unit.</th><th style={{ width: 150 }}>Fornecedor</th><th style={{ width: 130 }}>Cotado em</th><th style={{ width: 110 }}>Situação</th></tr></thead>
              <tbody>
                {lista.map((m) => {
                  const idx = db.materiais.findIndex((x) => x.codigo === m.codigo);
                  const upd = (patch) => setDb((d) => { const a = clone(d.materiais); const old = a[idx]; if ('preco' in patch && patch.preco !== old.preco) { old.historico = [...(old.historico || []), { preco: old.preco, dataCotacao: old.dataCotacao, fornecedor: old.fornecedor }]; } a[idx] = { ...old, ...patch }; return { ...d, materiais: a }; });
                  return (
                    <tr key={m.codigo}>
                      <td className="forte">{m.codigo}</td>
                      <td>{m.desc}{m.historico && m.historico.length > 0 && <div className="suave pequeno">Histórico: {m.historico.slice(-3).map((h) => `${brl(h.preco)} (${dataBR(h.dataCotacao)})`).join(' · ')}</div>}</td>
                      <td>{m.un}</td>
                      <td><input key={'p' + m.preco} type="number" step="any" defaultValue={m.preco ?? ''} onBlur={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); if (v !== m.preco) upd({ preco: v, dataCotacao: hojeISO() }); }} aria-label={`Preço de ${m.codigo}`} /></td>
                      <td><input key={'f' + m.fornecedor} defaultValue={m.fornecedor} onBlur={(e) => e.target.value !== m.fornecedor && upd({ fornecedor: e.target.value })} aria-label={`Fornecedor de ${m.codigo}`} placeholder="a informar" /></td>
                      <td><input type="date" value={m.dataCotacao || ''} onChange={(e) => upd({ dataCotacao: e.target.value })} aria-label={`Data da cotação de ${m.codigo}`} /></td>
                      <td><Badge tipo={corSit[m.sit]}>{m.sit}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="suave pequeno">Mudar o preço aqui grava a data de hoje como data da cotação e guarda o preço anterior no histórico.</p>
        </section>
        <aside className="card destaque">
          <h2>Cadastrar um item avulso</h2>
          <div className="rotulo">Família</div>
          <div className="pills">{FAMILIAS.map(([k, t]) => <button key={k} className={novo.familia === k ? 'pill on' : 'pill'} onClick={() => setNovo({ ...novo, familia: k })} title={t}>{k} · {t}</button>)}</div>
          <Campo label="Descrição e especificação"><Area rows={2} value={novo.desc} onChange={(v) => setNovo({ ...novo, desc: v })} /></Campo>
          <div className="linha-campos">
            <Campo label="Unidade" largura="110px"><select value={novo.un} onChange={(e) => setNovo({ ...novo, un: e.target.value })}>{UNIDADES.map((u) => <option key={u}>{u}</option>)}</select></Campo>
            <Campo label="Preço (opcional)" largura="140px"><Num value={novo.preco} onChange={(v) => setNovo({ ...novo, preco: v })} /></Campo>
          </div>
          <Campo label="Fornecedor"><Txt value={novo.fornecedor} onChange={(v) => setNovo({ ...novo, fornecedor: v })} /></Campo>
          <div className="numero-box"><div>Código que o sistema vai criar</div><strong>{proxCodigo(novo.familia)}</strong></div>
          <button className="btn amarelo largo" disabled={!novo.desc.trim()} onClick={cadastrar}>Cadastrar</button>
        </aside>
      </div>
    </div>
  );
}

/* ---------- configurações ---------- */
function Config({ db, setDb, setAviso }) {
  const ref = useRef(null);
  const cfg = db.config;
  const setCfg = (patch) => setDb((d) => ({ ...d, config: { ...d.config, ...patch } }));
  const baixar = () => {
    salvarArquivo(`backup-thunder-propostas-${hojeISO()}.json`, JSON.stringify(db, null, 2)).catch((e) => setAviso('Não foi possível baixar: ' + e.message));
  };
  const restaurar = async (f) => {
    try { const d = JSON.parse(await f.text()); if (!d.propostas || !d.materiais) throw new Error('arquivo inválido'); setDb(d); setAviso('Backup restaurado.'); }
    catch (e) { setAviso('Não foi possível restaurar: ' + e.message); }
  };
  return (
    <div className="grade-2">
      <section className="card">
        <h2>Numeração das propostas</h2>
        <Ajuda titulo="Como o número é gerado">Quando alguém clica em “Criar proposta”, o app pega o contador abaixo, soma 1 e grava o número na proposta. Depois disso o número daquela proposta não muda mais, mesmo que você troque o formato aqui.</Ajuda>
        <div className="rotulo">1. Escolha o formato</div>
        <div className="formatos">
          {Object.entries(FORMATOS).map(([k, f]) => (
            <label key={k} className={'formato' + ((cfg.formatoNumero || 'porDisciplina') === k ? ' on' : '')}>
              <input type="radio" name="formato" checked={(cfg.formatoNumero || 'porDisciplina') === k} onChange={() => setCfg({ formatoNumero: k })} />
              <span><strong>{f.nome}</strong><code>{f.exemplo}</code><small>{f.explica}</small></span>
            </label>
          ))}
        </div>
        <div className="rotulo">2. Ajuste o contador</div>
        <div className="linha-campos">
          {(cfg.formatoNumero || 'porDisciplina') === 'porDisciplina'
            ? [['MEC', 'Mecânica'], ['ELE', 'Elétrica'], ['INC', 'Incêndio']].map(([L, nome]) => (
              <Campo key={L} label={`Último número ${L} (${nome})`} largura="190px"><Num value={(cfg.contadores || {})[L] || 0} onChange={(v) => setCfg({ contadores: { MEC: 0, ELE: 0, INC: 0, ...(cfg.contadores || {}), [L]: Number(v) || 0 } })} /></Campo>
            ))
            : <Campo label="Último número usado (todas as disciplinas)" largura="280px"><Num value={cfg.ultimoNumero} onChange={(v) => setCfg({ ultimoNumero: Number(v) || 0 })} /></Campo>}
          <Campo label="Ano" largura="120px"><Num value={cfg.ano} onChange={(v) => setCfg({ ano: Number(v) || cfg.ano })} /></Campo>
        </div>
        <div className="rotulo">3. Confira como ficam as próximas</div>
        <div className="previas-numero">
          {DISCIPLINAS.map((d) => <div key={d}><DiscTag d={d} /><strong>{previaNumero(cfg, d)}</strong></div>)}
        </div>
      </section>
      <aside className="card">
        <h2>Backup dos dados</h2>
        <p className="suave">Nesta versão de teste os dados ficam só neste navegador. Baixe um backup antes de limpar o navegador ou para passar para outro computador.</p>
        <div className="acoes-linha">
          <button className="btn escuro" onClick={baixar}>Baixar backup (.json)</button>
          <button className="btn" onClick={() => ref.current.click()}>Restaurar backup</button>
          <input ref={ref} type="file" accept=".json" hidden onChange={(e) => e.target.files[0] && restaurar(e.target.files[0])} />
        </div>
        <hr />
        <Confirma className="link perigo" pergunta="Apagar tudo e voltar aos dados de exemplo?" onSim={() => { setDb(inicial()); setAviso('Dados de exemplo restaurados.'); }}>Voltar aos dados de exemplo</Confirma>
      </aside>
    </div>
  );
}
