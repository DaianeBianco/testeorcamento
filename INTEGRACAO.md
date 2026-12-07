# Módulo de Orçamentos e Propostas: guia de integração no Thunder Report

Este pacote é o **protótipo funcional** do módulo de orçamentos e propostas. Ele roda sozinho no navegador (React + Vite) e serve de especificação viva para a equipe do Thunder Report. As telas, as regras de negócio e a geração dos arquivos (Word, PDF e Excel) estão prontas. O que falta para produção é ligar a **persistência** e o **login** ao backend do Report.

- Versão de teste no ar: https://testeorcamento.vercel.app
- Repositório: https://github.com/DaianeBianco/testeorcamento
- Os dados de exemplo são **fictícios**.

---

## 1. Como rodar

```bash
npm install
npm run dev      # desenvolvimento em http://localhost:5173
npm run build    # gera a pasta dist/ (site estático)
```

Node 18 ou superior. Não há variáveis de ambiente.

## 2. Estrutura dos arquivos

| Arquivo | O que faz |
|---|---|
| `src/App.jsx` | Todas as telas: Propostas (lista + nova proposta), editor em 7 etapas, Banco de preços (funções/HH), Materiais e cotações, Configurações e backup |
| `src/calc.js` | Regras de cálculo: numeração, preço de venda, validade, situação de cotação, formatação |
| `src/seed.js` | Dados iniciais: proposta de exemplo, funções, materiais, famílias, unidades, modelos em branco por disciplina |
| `src/docx.js` | Gera o **Word** a partir do modelo Thunder (docxtemplater) |
| `src/pdf.js` | Gera o **PDF** da proposta (pdfmake) e o blob para o visualizador |
| `src/relatorios.js` | Gera a **precificação detalhada** (interna) em Excel com logo (exceljs) e em PDF |
| `src/excel.js` | Lê a planilha padrão de materiais, monta a prévia da importação e aplica; exporta o cadastro |
| `src/salvar.js` | Download de arquivos e leitura dos modelos binários |
| `public/modelo-proposta-thunder.docx.b64.txt` | Modelo Word da proposta (em base64) |
| `public/planilha-padrao-materiais.xlsx.b64.txt` | Planilha padrão de cotação de materiais (em base64) |
| `arquivos-modelo/` (só no pacote .zip) | Os mesmos dois arquivos em .docx e .xlsx, para abrir e editar |

Os modelos estão em base64 só porque a primeira hospedagem de teste não servia .docx/.xlsx. No Report, podem ficar como arquivos normais. Nesse caso, troque `carregarBinario()` por um `fetch` direto.

## 3. Modelo de dados

Hoje tudo fica num objeto único, salvo no `localStorage` (chave `thunder-propostas-exemplo-v2`):

```text
db
├── config      { ano, formatoNumero, contadores {MEC, ELE, INC}, ultimoNumero, validadeCotacao }
├── propostas[] (ver abaixo)
├── funcoes[]   { id, nome, disciplina, valorHH, fonte }
└── materiais[] { codigo, familia, desc, un, preco, fornecedor, dataCotacao, prazo, obs, historico[] }
```

**Proposta:**

```text
id, seq, ano, numero ("MEC-001/2026"), rev ("R00"), disciplina ("Mecânica"|"Elétrica"|"Incêndio")
dados        { cliente, clienteCurto, ac, contato, titulo, docRef, cidadeEmissao, dataEmissao, validadeDias }
textos       { apresentacao[], diferencial, compromisso, objeto, materiaisIntro, garantia, comercialIntro, respClienteTitulo }
escopo[]     { titulo, itens[] }
normas[]     { ref, aplicacao }
especificacoes[] { comp, espec }
materiais[]  { codigo, desc, un, qtd, unit, naProposta }
metodologia[], seguranca[], respCliente[], naoIncluidos[]
histograma   { semanas, linhas[] { funcao, v[] } }
cronograma   { semanas, linhas[] { atividade, s[] (bool) } }
custos       { st[], inst[], op[] (linhas {desc, un, qtd, unit}), mo[] {funcaoId, funcao, qtd, dias, horasDia, valorHH, manual, valor} }
bdi          { risco, lucro, imp }   (percentuais)
itensComerciais[3]  (textos dos itens 1, 2 e 3 do item 12)
condicoes[]  { rotulo, texto }
assinante    { nome, cargo, email, tel }, aceiteCliente
revisoes[]   { rev, data, total, snap (cópia congelada da proposta) }
```

**Sugestão de tabelas no banco do Report:** `propostas` (campos fixos + JSON para os blocos de texto e as listas), `proposta_revisoes` (snapshot JSON + total + data + usuário), `funcoes_hh`, `materiais`, `materiais_cotacoes` (histórico de preço), `config_numeracao`.

## 4. Regras de negócio (manter iguais)

### 4.1 Numeração (`gerarNumero` em calc.js)
- Gerada **automaticamente ao criar** a proposta e gravada nela. Depois disso não muda mais, nem se a disciplina for trocada.
- Formato padrão: **contador separado por disciplina** → `MEC-001/2026`, `ELE-001/2026`, `INC-001/2026`.
- Formatos alternativos (Configurações): contador único com prefixo (`MEC-745/2026`) e contador único sem prefixo (`TH-745/2026`).
- Um número **nunca se repete**, mesmo que a proposta seja excluída.
- ⚠️ **No backend, o contador precisa ser atômico** (transação ou sequence por disciplina e ano). Hoje ele está no navegador e, com várias pessoas usando ao mesmo tempo, geraria números repetidos.
- Ainda falta decidir: o contador **zera na virada do ano** ou continua?

### 4.2 Revisões
- "Gerar revisão" congela uma cópia completa da revisão atual (`snap`), soma 1 na revisão (R00 → R01) e passa a data de emissão para hoje.
- Uma revisão já congelada pode ser baixada de novo (Word/PDF) a qualquer momento, sempre igual ao que foi emitido.
- No Report: snapshot imutável e registro de quem gerou.

### 4.3 Preço de venda (`resumo` em calc.js)
- Custo de cada categoria: serviços técnicos (`st`), instalações (`inst`), operacional (`op`) e materiais = Σ qtd × custo unitário. Mão de obra = Σ qtd × dias × h/dia × R$/HH, ou o valor fechado quando a linha é manual.
- `divisor = 1 − (risco + lucro + impostos) / 100` e `fator = 1 / divisor`. É a mesma regra da planilha de custo atual.
- Itens da proposta comercial: **1** = mão de obra × fator; **2** = materiais × fator; **3** = (st + inst + op) × fator.
- Cada item é **arredondado em centavos** antes de somar, e o preço global é a soma dos 3 itens arredondados. Isso reproduz os valores da proposta real usada como referência.
- Se o divisor for ≤ 0, o preço é inválido (o checklist da etapa 7 avisa).

### 4.4 Validade
- Texto gerado automaticamente: "30 (trinta) dias corridos a partir de dd/mm/aaaa, ou seja, até dd/mm/aaaa". A data final é a data de emissão + N dias.

### 4.5 Materiais e cotações
- Código automático: **família + sequencial de 4 dígitos** (`EST-0004`). Famílias: EST, TUB, CHP, GRD, SOL, FIX, PIN, HID, ELE, DIV.
- Situação da cotação, calculada pela data da cotação e pela validade em dias (Configurações, padrão 30): **Vigente**, **Vencendo** (7 dias ou menos), **Vencida** ou **Sem cotação**.
- Mudou o preço: o preço anterior vai para o `historico`.
- **Importação da planilha padrão:** nada é gravado antes de a pessoa confirmar a prévia. Cada linha cai em um destes casos:
  - linha sem código → **Novo**, com código criado;
  - com código existente → **Atualizar**;
  - descrição ≥ 75% parecida com um material já cadastrado → **Revisar**, e o padrão é *ignorar* até a pessoa decidir;
  - sem preço, sem unidade ou com código inexistente → **Erro**, e a linha é ignorada.
- Proposta **já emitida** não muda de preço quando o cadastro muda. Na proposta em elaboração há o botão "Atualizar com os preços do cadastro".

### 4.6 Disciplinas
- Mecânica, Elétrica e Incêndio. Cada uma tem normas e um texto de segurança pré-carregados no modelo em branco (`seed.js`). As normas estão **sem ano de edição**: a área técnica deve confirmar a edição vigente.

## 5. Geração dos documentos

### Word (`docx.js`)
- Usa o modelo `modelo-proposta-thunder.docx`, que é a proposta Thunder com capa, logos, cabeçalho, rodapé e estilos.
- Campos da capa: `{titulo}`, `{numero}`, `{revisao}`, `{ac}`, `{contato}`, `{cliente}`, `{docRef}`, `{dataEmissaoExtenso}`.
- O corpo inteiro entra por `{@corpo}` (XML bruto) montado em `montarCorpo()`, com os estilos do próprio modelo (Título 2 = estilo "2", Título 3 = "3", marcador = "18") e as tabelas no padrão visual da Thunder.
- As seções sem conteúdo são omitidas e a numeração (1, 2, 3…) se ajusta sozinha.

### PDF da proposta (`pdf.js`)
- Gerado no navegador com pdfmake, com o mesmo conteúdo do Word e um layout próprio.
- Para um PDF idêntico ao Word, a opção no servidor é converter o .docx (por exemplo, LibreOffice headless ou Gotenberg). Fica como sugestão para o Report.

### Precificação detalhada (`relatorios.js`)
- Documento **interno**: cabeçalho com o aviso "contém custos".
- Seções: resumo e preço de venda, materiais, mão de obra, serviços/instalações/operacional, ou tudo junto.
- Excel com logo e formatação (exceljs) e PDF em paisagem (pdfmake).
- ⚠️ **No Report, restringir por perfil.** O cliente nunca deve ter acesso a esse arquivo.

## 6. O que mudar para colocar no Report

1. **Persistência:** trocar `carregar()` e o `useEffect` que grava no `localStorage` (App.jsx) por chamadas à API do Report (listar, criar, salvar, excluir proposta, revisões, funções e materiais).
2. **Numeração no servidor:** endpoint "criar proposta" que reserva o número de forma atômica (item 4.1).
3. **Usuários e permissões:** quem cria e edita, quem vê custos e precificação, quem altera o banco de preços e a numeração.
4. **Revisões imutáveis** no banco, com usuário e data.
5. **Arquivos gerados:** opcionalmente salvar o Word e o PDF emitidos junto da revisão (anexo).
6. **CRM (fase seguinte):** ao emitir, registrar no CRM o número, o cliente, o valor, a data e o status.
7. **Visual:** o protótipo usa as cores Thunder (preto #141414, amarelo #FFC22F) e as fontes Inter e Space Grotesk. Adaptar aos componentes do Report.

## 7. Bibliotecas usadas

react 18, vite 5, docxtemplater + pizzip (Word), pdfmake (PDF), exceljs (Excel com logo), xlsx/SheetJS 0.18 (leitura da planilha de materiais) e file-saver.

Observação: o pacote `xlsx` 0.18.5 do npm tem alertas de segurança conhecidos e não recebe mais atualizações pelo npm. No Report, avaliar trocar a leitura por `exceljs` (já usado) ou pela versão do SheetJS distribuída no CDN oficial deles.

## 8. Roteiro de teste (aceite)

1. Criar uma proposta de cada disciplina → números MEC-, ELE- e INC- corretos e sequenciais.
2. Preencher as 7 etapas e conferir os ✓ nas etapas.
3. Baixar o Word → capa com número e revisão; seções numeradas; tabela do item 12 batendo com a etapa Precificação.
4. Baixar o PDF e abrir o visualizador.
5. Gerar uma revisão → R01; baixar de novo a R00 em Revisões e conferir que não mudou.
6. Baixar a precificação completa em Excel (com logo) e em PDF.
7. Importar a planilha padrão com 1 linha nova, 1 atualização, 1 descrição parecida e 1 linha sem preço → prévia com Novo / Atualizar / Revisar / Erro.
8. Alterar o R$/HH de uma função e usar "Atualizar R$/HH com o banco de preços" numa proposta em elaboração.
