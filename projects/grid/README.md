# grid — Data Grid para Angular 21+

Standalone, signals, zoneless, OnPush. Única dependência: `@angular/cdk` (drag & drop).

Recursos:
- **Dados:** ordenação (multi com Shift), filtro por coluna (condição + valores distintos), busca rápida
  (sem acento/caixa) e agrupamento multinível com agregações.
- **Escala:** virtualização com rolagem "esticada" (1M+ linhas) e modo servidor com carregamento em blocos.
- **Interação:** seleção de linha/célula/intervalo com Ctrl+C, edição nos modos célula/linha/grid e detalhe
  da linha (master/detail).
- **Layout:** colunas fixas, bandas, reordenar/redimensionar/ocultar colunas e visões salvas.
- **Estado e exportação:** estado serializável (`[(state)]`) e exportação CSV.
- **Tema:** variáveis CSS e tema Tailwind/PrimeNG opcional.

## Uso básico

```ts
import { DataGrid, DgCellDef, ColumnDef } from '@hudysouza/ng-grid';

columns: ColumnDef<Pedido>[] = [
  { field: 'cliente', header: 'Cliente' },
  { field: 'vendedor.nome', header: 'Vendedor' },                       // caminho aninhado
  { field: 'total', type: 'number', numberFormat: { style: 'currency', currency: 'BRL' }, aggregate: 'sum' },
  { field: 'data', type: 'date' },
  { field: 'pago', type: 'boolean' },
];
```

```html
<dg-grid [columns]="columns" [data]="pedidos" [(state)]="estado" (rowClick)="abrir($event.row)">
  <ng-template dgCell="pago" let-value let-row="row">
    <span class="badge">{{ value ? 'Pago' : 'Pendente' }}</span>
  </ng-template>
</dg-grid>
```

O grid ocupa 100% da altura do pai: dê uma altura ao container.

## Filtros

Cada cabeçalho tem um botão de funil que abre um menu com:

- **Filtrar por condição**: texto (contém, igual, começa com, termina com, não contém, diferente, vazio),
  número (=, ≠, >, ≥, <, ≤, entre), data (na data, antes, depois, entre). Booleanos usam só a lista.
- **Filtrar por valores**: checkboxes com os valores distintos e a contagem de cada um, busca na lista,
  "Selecionar tudo" e "Limpar seleção" (com busca ativa, agem só sobre os itens encontrados, como no Excel).
  A lista considera os filtros das outras colunas (em cascata).

Condição e valores se combinam (E). No estado ficam assim:
`{ field: 'cidade', op: 'startsWith', value: 'sao', values: ['São Paulo', 'São Luís'] }`.

`filterValues: false` na coluna esconde a lista (útil para IDs). `filterable: false` remove o funil.
A antiga linha de filtros continua disponível com `[showFilterRow]="true"`.

## Colunas: fixar, menu e largura

- **Fixar**: `{ field: 'id', pinned: 'left' }` (ou `'right'`) na definição, pelo menu da coluna, ou
  arrastando o cabeçalho para dentro/fora da área fixa. Usa `position: sticky`, então a virtualização e a
  rolagem continuam num único container. Uma sombra aparece na borda quando há conteúdo rolado por baixo.
- **Menu da coluna**: botão ⋮ no cabeçalho ou **clique direito** nele. Ordenar, fixar/desafixar,
  agrupar/desagrupar, ajustar largura (da coluna ou de todas), ocultar e redefinir colunas.
  Navegável com ↑↓/Enter/Esc. `menu: false` na coluna remove o menu.
- **Ajuste ao conteúdo**: duplo clique na borda do cabeçalho. Mede o cabeçalho e até 1000 linhas
  (colunas com template são medidas pelo que está renderizado).
- Os botões do cabeçalho (funil e ⋮) só aparecem ao passar o mouse ou com foco, para não esconder o
  rótulo de colunas estreitas; o funil fica sempre visível quando há filtro ativo.
- API: `pinColumn`, `setSort`, `autoSizeColumn`, `autoSizeAllColumns`, `resetColumns`, `setColumnVisible`.
  A fixação fica salva no estado (`state.pinned`).

- **Largura flexível**: `flex: true` (ou um peso, `flex: 2`) faz a coluna dividir a sobra de largura
  (com `fitColumns`). Sem nenhuma coluna `flex`, estica a última coluna livre.

## Colunas compostas (`parts`)

Uma célula que mostra vários campos (ícone + descrição + categoria › subcategoria, por exemplo) continua
agrupável e filtrável por cada campo:

```ts
{
  field: 'descricao',
  header: 'Lançamento',
  flex: true,
  parts: [
    { field: 'categoria', header: 'Categoria' },
    { field: 'subcategoria', header: 'Subcategoria' },
    { field: 'descricao', header: 'Descrição', groupable: false },
  ],
}
```

- **Agrupar**: arrastar a coluna para o painel agrupa pela primeira parte agrupável ainda livre; arrastar
  de novo, pela seguinte (Categoria › Subcategoria). O menu da coluna lista "Agrupar por …" por parte.
- **Filtrar**: o menu de filtro ganha uma aba por parte filtrável; o funil fica ativo com filtro em
  qualquer uma.
- Uma parte com o `field` de outra coluna (visível ou oculta) usa a definição dela. Senão vira uma
  **coluna virtual**: entra no pipeline (agrupar, filtrar, ordenar, busca rápida), mas não na tela nem
  na lista de colunas. A parte aceita `header`, `type`, `valueGetter`, `formatter`, `comparator`,
  `filter`, `filterValues`, `groupable` e `filterable`.
- **Sem subgrupo vazio**: `skipBlankGroup: true` (na parte ou numa coluna comum) faz as linhas sem valor
  ficarem direto no grupo de cima, depois dos subgrupos, em vez de num subgrupo "(vazio)". Ex.: Mercado ›
  Feira, e os lançamentos de Mercado sem subcategoria logo abaixo. Vale do segundo nível em diante; as
  linhas soltas não entram nos níveis seguintes, e o total do grupo continua contando com elas.
- Funções puras em `core/columns`: `partColumns`, `queryColumns`, `groupFieldsOf`, `filterFieldsOf`,
  `nextGroupField`.

## Bandas (cabeçalhos agrupados)

```ts
{ field: 'cliente',  band: ['Pedido', 'Cliente'] },
{ field: 'cidade',   band: ['Pedido', 'Cliente'] },
{ field: 'produto',  band: ['Pedido', 'Produto'] },
{ field: 'vendedor', band: 'Pedido' },
{ field: 'qtd',      band: 'Valores' },
{ field: 'total',    band: 'Valores' },
```

```
|                 Pedido                  |   Valores   |
|     Cliente     |   Produto   |         |             |
| Cliente | Cidade | Produto    | Vendedor | Qtd | Total |
```

- Quantos níveis quiser: o array vai do nível mais externo para o mais interno.
- As bandas são calculadas a partir da ordem atual: colunas vizinhas com o mesmo caminho viram uma
  célula só. Ao arrastar uma coluna para fora, ocultar ou fixar colunas, a banda se divide.
- Bandas de colunas fixas também ficam fixas; o rótulo de bandas largas acompanha a rolagem horizontal.

## Edição

### Modos

```html
<dg-grid [columns]="cols" [data]="rows" [editable]="true" editMode="row" />
```

| `editMode` | Como funciona | Eventos |
| --- | --- | --- |
| `cell` (padrão) | Uma célula por vez, gravada ao sair dela. | `(cellEdit)` por célula |
| `row` | Duplo clique/Enter abre a **linha inteira**; Tab circula entre os campos; Enter ou "Salvar" grava tudo junto; Esc cancela. Erros aparecem na barra da linha. | `(rowEdit)` por linha (+ `cellEdit`) |
| `grid` | "✎ Editar" põe o **grid inteiro** em edição, como planilha. Alterações ficam **pendentes** (destacadas) até "Salvar"; "Descartar" desfaz tudo. | `(editsSave)` com tudo (+ `cellEdit`) |

- `[editable]="true"` deixa todas as colunas editáveis; cada coluna recusa com `editable: false`
  (colunas com `valueGetter` sem `valueSetter` ficam fora automaticamente). `editable` na coluna também
  aceita `true` com o grid não editável, ou uma função por linha.
- Modo `row`: `[validateRow]="(valores, row) => ..."` valida campos juntos (ex.: "pedido pago não pode ter
  data futura"); retorne uma mensagem ou `{ campo: mensagem }`.
- Modo `grid`: `[(editing)]` controla o modo de fora; API `startEditing()`, `saveEdits()`, `discardEdits()`.
  Filtros e ordenação usam os valores gravados (as pendências entram no Salvar).

### Colunas e editores

```ts
{ field: 'cliente', editable: true, required: true },
{ field: 'categoria', editable: true, options: ['Móveis', 'Papelaria'] },          // select
{ field: 'status', editable: true, options: [{ value: 1, label: 'Aberto' }, { value: 2, label: 'Fechado' }] },
{ field: 'qtd', type: 'number', editable: (row) => !row.fechado,                    // por linha
  validate: (v) => (Number.isInteger(v) && v > 0 ? null : 'Inteiro maior que zero.'),
  valueSetter: (row, v) => { row.qtd = v; row.total = row.qtd * row.preco; } },     // campos derivados
{ field: 'entrega', type: 'date', editable: true },   // mantém o formato original: string, Date ou timestamp
{ field: 'ativo', type: 'boolean', editable: true },  // alterna direto (Espaço, Enter, duplo clique)
```

```html
<dg-grid [columns]="cols" [data]="rows" (cellEdit)="salvar($event)" />
```

```ts
salvar(e: CellEditEvent<Pedido>) {
  this.api.patch(e.row.id, { [e.field]: e.newValue }).subscribe({ error: () => e.revert() });
}
```

| Ação | Teclas / mouse |
| --- | --- |
| Abrir o editor | duplo clique, Enter ou F2 (no modo célula), ou começar a digitar |
| Gravar | Enter (desce), Shift+Enter (sobe), Tab / Shift+Tab (próxima editável, já editando), clicar fora |
| Cancelar | Esc |
| Limpar a célula | Delete (Backspace abre o editor vazio) |
| Colar do Excel/Sheets | Ctrl+V a partir da célula ativa (no modo linha, a partir da 1ª coluna) |
| Desfazer | Ctrl+Z (uma colagem inteira volta de uma vez) |

- Números aceitam o formato do locale ("1.234,56", "R$ 10,00"); datas aceitam "dd/mm/aaaa" e "aaaa-mm-dd".
- Valor inválido mostra a mensagem e o editor continua aberto; ao clicar fora, o valor inválido é descartado.
- Na colagem, células não editáveis ou inválidas são ignoradas e contadas no rodapé.
- Por padrão o grid grava na linha (`valueSetter` ou `row[field]`) e recalcula filtros, ordenação e totais.
  Para dados imutáveis (store), use `[applyEdits]="false"` e atualize os dados a partir de `(cellEdit)`.
- Se alterar linhas por fora, chame `grid.refreshRows()`.
- Editor próprio:

```html
<ng-template dgEditor="cor" let-value let-set="setValue" let-commit="commit">
  <input type="color" [value]="value" (input)="set($any($event.target).value)" (change)="commit()" />
</ng-template>
```

API: `startEdit(linha, coluna)`, `commitEdit()`, `cancelEdit()`, `undo()`, `canEdit(coluna, linha)`, `refreshRows()`.

## Detalhe da linha (master/detail)

```html
<dg-grid [columns]="pedidos" [data]="rows" [detailHeight]="280" [hasDetail]="temItens">
  <ng-template dgDetail let-pedido let-close="close">
    <h4>Itens do pedido #{{ pedido.id }}</h4>
    <dg-grid [columns]="itemCols" [data]="pedido.itens" [showToolbar]="false" />
  </ng-template>
</dg-grid>
```

- Aparece a coluna › na frente das linhas; o painel abre logo abaixo da linha, com qualquer conteúdo
  (inclusive outro grid, com filtros, edição e cópia independentes).
- Teclado: no modo linha, → abre o detalhe (de novo → entra no modo célula) e ← fecha.
- `detailHeight` é fixo ou por linha (`(row) => number`); conteúdo maior rola dentro do painel.
  A rolagem virtual continua funcionando com qualquer quantidade de detalhes abertos.
- O detalhe acompanha a linha (pelo `rowId`) ao ordenar e filtrar. No modo servidor, só contam as linhas já carregadas.
- O painel fica preso à área visível ao rolar na horizontal.
- API: `expandDetail`, `collapseDetail`, `toggleDetail`, `collapseAllDetails`, `isDetailExpanded`.
  Evento: `(detailToggle)`.

## Visões salvas

```html
<dg-grid [columns]="columns" [data]="pedidos" viewsKey="pedidos" [(activeView)]="visaoAtiva" />
```

Com `viewsKey`, aparece o seletor "Visão: … ▾" na barra. O usuário pode aplicar uma visão, salvar o layout atual
como nova visão, salvar alterações na visão ativa (um "•" indica que ela foi alterada), renomear, excluir (com
confirmação) e escolher uma visão para abrir por padrão (aplicada só quando o grid começa sem estado).

A visão guarda colunas (ordem, larguras, ocultas, fixas), ordenação, filtros e agrupamento. Busca rápida e
grupos abertos/fechados não entram.

Por padrão as visões ficam no `localStorage`. Para o backend (por usuário, por equipe…), implemente
`GridViewStore` e forneça globalmente ou por grid:

```ts
providers: [{ provide: DG_VIEW_STORE, useClass: MinhasVisoesApi }]
// ou: <dg-grid [viewStore]="minhasVisoes" ...>

class MinhasVisoesApi implements GridViewStore {
  private http = inject(HttpClient);
  load(key: string) { return firstValueFrom(this.http.get<GridViewsData>(`/api/grid-views/${key}`)); }
  save(key: string, data: GridViewsData) { return firstValueFrom(this.http.put<void>(`/api/grid-views/${key}`, data)); }
}
```

API: `applyView`, `saveViewAs`, `saveCurrentView`, `renameView`, `deleteView`, `setDefaultView`, `views`.
Evento: `(viewsChange)`.

## Seleção de linhas

```html
<dg-grid [columns]="columns" [data]="pedidos" selectionMode="multiple" [rowId]="porId" [(selection)]="selecionados" />
```

- `selectionMode`: `'none'` (padrão), `'single'` ou `'multiple'`.
- Clique seleciona a linha; Ctrl/Cmd+clique alterna; Shift+clique seleciona o intervalo
  (pulando as linhas de grupo). `[selectOnRowClick]="false"` deixa só o checkbox selecionar.
- No modo `multiple` aparece a coluna de checkboxes (`[showCheckboxes]="false"` esconde). O checkbox do
  cabeçalho marca/desmarca **as linhas filtradas**, sem mexer no que já estava selecionado fora do filtro.
- A seleção é guardada pela chave de `rowId` (padrão: o próprio objeto), então sobrevive a filtro, ordenação
  e agrupamento. **No modo servidor informe `rowId`**: os objetos mudam a cada busca. Lá o checkbox do
  cabeçalho não aparece, porque o grid não tem todas as linhas.
- API: `isSelected`, `setSelected`, `toggleSelected`, `selectAll`, `clearSelection`.

## Teclado e área de transferência

O grid tem dois modos de foco, como planilhas e o Explorer:

- **Modo linha** (padrão): o 1º clique numa linha destaca a linha inteira (e a seleciona).
  Ctrl+C copia as linhas selecionadas (ou a linha ativa, se nada estiver selecionado).
- **Modo célula**: clicar de novo numa linha marcada (a ativa ou qualquer selecionada) destaca só a célula
  clicada. Ctrl+C copia só ela. Clicar numa linha não marcada volta ao modo linha.

| Tecla | Modo linha | Modo célula |
|---|---|---|
| ↑ ↓ / PageUp PageDown | Move **e seleciona** a linha (Ctrl só move) | Move a célula, sem mexer na seleção |
| Shift+↑↓ | Estende a seleção | — |
| → / F2 | Entra no modo célula | → anda para a direita |
| ← | — | Anda para a esquerda |
| Home / End | Entra no modo célula na 1ª / última coluna | 1ª / última coluna |
| Ctrl+Home / Ctrl+End | Primeira / última linha | Primeira / última linha |
| Espaço | Seleciona/desmarca a linha | Seleciona/desmarca a linha |
| Enter / duplo clique | Emite `rowActivate` | Emite `rowActivate` |
| Esc | Limpa a seleção | Volta ao modo linha |
| Ctrl+A | Seleciona todas as filtradas | Seleciona todas as filtradas |
| Ctrl+C | Copia as linhas | Copia a célula |

Numa linha de grupo: → expande, ← recolhe, Enter/Espaço alternam.

A cópia de linhas gera texto separado por tabulação, na ordem em que aparecem no grid e com os valores
formatados: cola direto no Excel/Sheets. `[copyWithHeaders]="true"` inclui o cabeçalho. Texto selecionado
com o mouse dentro de uma célula usa o Ctrl+C nativo. O texto copiado vem do formatador da coluna
(não do template customizado): use `formatter` se quiser que bata com o que a célula mostra.
Eventos: `(copied)` (`{ kind: 'cell' | 'rows', text, rows }`). API: `copyToClipboard()`,
`setActiveCell()`, `activeCell()`, `cellMode()`, `focusGrid()`.

## Modo servidor

```ts
source = new ServerDataSource<Pedido>((req) =>
  this.http.post<ServerResponse<Pedido>>('/api/pedidos/grid', req),   // Promise ou Observable
  { blockSize: 200 },
);
```
```html
<dg-grid [columns]="columns" [dataSource]="source" />
```

`req` traz `sort`, `filters`, `quickFilter`, `groupBy`, `expandDefault`, `toggledGroups`, `start` e `end`.
Para a lista de valores no modo servidor, passe `distinct: (field, query) => ...` nas opções,
retornando `DistinctValue[]` (`{ key, value?, label?, count? }`, com `key` gerada por `filterValueKey`).

Responda `{ data, total }` (sem agrupamento) ou `{ rows, total }` com linhas já achatadas
(grupos com chave gerada por `childGroupKey`). As funções `filterRows`, `sortRows`, `groupRows` e
`flattenGroups` são TypeScript puro e rodam no Node.

Para outra origem (GraphQL, IndexedDB, Web Worker…), implemente `GridDataSource<T>`.

## Configuração global

```ts
providers: [provideDataGrid({ rowHeight: 32, locale: 'en-US', texts: { noRows: 'No rows' }, filterTypes: { meuTipo } })]
```

Tipos de filtro customizados: registre um `FilterType` e use `column.filter = 'meuTipo'`.

## Tema e estilo

### Variáveis

Sobrescreva as variáveis no `dg-grid`, numa classe dele ou em qualquer ancestral: `--dg-accent`, `--dg-bg`,
`--dg-fg`, `--dg-muted`, `--dg-border`, `--dg-header-bg`, `--dg-header-fg`, `--dg-row-alt`, `--dg-row-hover`,
`--dg-group-bg`, `--dg-selected-bg`, `--dg-input-bg`, `--dg-font`, `--dg-font-size`, `--dg-radius`, `--dg-cell-px`.
Tema escuro: classe `dg-dark` no grid ou num ancestral (ex.: `<html class="dg-dark">`).

### Aparência `soft`

`<dg-grid appearance="soft">` (ou `provideDataGrid({ appearance: 'soft' })`): sem divisórias verticais,
cabeçalho leve, hover arredondado e grupos como títulos de seção. Os botões do cabeçalho flutuam sobre a
ponta da célula, então o rótulo nunca é espremido (em colunas alinhadas à direita, vão para a esquerda).
O cabeçalho usa o fundo do grid (`--dg-header-bg: var(--dg-bg)`) e os grupos não têm faixa
(`--dg-group-bg: transparent`); são padrões com especificidade zero, então definir essas variáveis no
`dg-grid` os substitui. Para trocar só na aparência padrão: `dg-grid:not(.dg-soft) { … }`.

### Camada CSS

Os estilos do grid ficam na camada `@layer components.dg-grid`. Consequências:

- Qualquer CSS **sem camada** da aplicação vence o do grid, sem precisar de especificidade maior.
- No Tailwind 4, as utilidades (camada `utilities`) vencem o grid sem `!`.
- Resets globais de elemento (`button { … }`, `ul { padding-left }`, como no Bootstrap) não alcançam os
  controles do próprio grid. O conteúdo dos seus templates continua recebendo esses estilos normalmente.

### Tailwind CSS

```css
/* tailwind.css */
@import "tailwindcss";
@plugin "tailwindcss-primeui";      /* opcional: cores do preset PrimeNG */
@custom-variant dark (&:where(.app-dark, .app-dark *));

@import "@hudysouza/ng-grid/themes/tailwind.css";
```

O tema liga as variáveis do grid ao Tailwind:

- **Destaque:** `--color-primary` do seu `@theme`. Com PrimeNG, a primária do preset (`--p-primary-color`),
  que acompanha troca de preset em tempo real. Sem nenhuma das duas, `blue-600`.
- **Neutros:** escala `surface` (PrimeNG) ou `gray` (Tailwind). Raio: `--p-content-border-radius` ou `--radius-lg`.
- **Escuro:** a variante `dark:` do projeto (e também a classe `dg-dark`).

Com o tema ativo, troque as entradas (`--color-primary`…) num ancestral, ou as `--dg-*` no próprio `dg-grid`.

### Classes por região

Para ajustes com utilitários (Tailwind ou as suas classes):

```html
<dg-grid
  [classes]="{ toolbar: 'bg-gray-50 px-4 py-3', headerCell: 'uppercase text-xs tracking-wider', cell: 'tabular-nums' }"
/>
```

Regiões: `toolbar`, `groupPanel`, `header`, `headerCell`, `filterRow`, `row`, `groupRow`, `cell`, `footer`.
Para todos os grids: `provideDataGrid({ classes: { … } })`; o `[classes]` do grid substitui região por região.
Por coluna: `headerClass` e `cellClass`; por linha: `[rowClass]`.

## API do componente

Saída `(filteredData)`: as linhas que passam nos filtros do grid (colunas e busca rápida), emitida quando
muda. Só com `data` em memória. Serve para totais fora do grid seguirem o que ele mostra.

`toggleSort`, `setFilter`, `clearFilters`, `addGroup`, `removeGroup`, `toggleGroup`, `expandAll`,
`setColumnVisible`, `scrollToIndex`, `exportCsv`, `patchState`, `resetState`.

## Volume de dados

- Só as linhas visíveis (+ uma margem) são renderizadas, em coordenadas relativas à área visível.
- Navegadores limitam a altura de um elemento (~33 mi px no Chrome, ~17,8 mi px no Firefox). Acima de
  `maxScrollHeight` (padrão 10 mi px ≈ 277 mil linhas de 36px) a rolagem fica **esticada**: a barra tem
  altura limitada e sua posição é convertida proporcionalmente. Tudo continua alcançável (testado com
  1 milhão de linhas, até a última). Efeito colateral: a roda do mouse anda proporcionalmente mais
  (com 1 mi de linhas, ~3,6× — 100px de roda ≈ 10 linhas). Teclado, `scrollToIndex` e a célula ativa
  são posicionados com exatidão.

## Limites conhecidos

- Sem edição inline e sem linha de detalhe (master/detail) (ainda).
- Linhas de altura fixa (`rowHeight`), necessário para a virtualização sem medição.
