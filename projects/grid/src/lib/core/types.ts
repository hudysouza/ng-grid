export type SortDir = 'asc' | 'desc';

export interface SortItem {
  field: string;
  dir: SortDir;
}

/**
 * Filtro de uma coluna. Valores ficam como string para o estado ser serializável.
 * Condição (`op`/`value`) e lista de valores (`values`) se combinam com E.
 */
export interface FilterItem {
  field: string;
  /** Operador da condição. Sem `op` (ou sem valor), só a lista de valores vale. */
  op?: string;
  value?: string;
  value2?: string;
  /** Chaves aceitas (ver `filterValueKey`). Ausente = todos os valores. */
  values?: string[];
}

/** Um valor distinto de uma coluna, para o filtro por valores. */
export interface DistinctValue {
  /** Chave gerada por `filterValueKey`. */
  key: string;
  /** Valor original, usado para formatar o rótulo. */
  value?: unknown;
  /** Rótulo pronto (opcional; se ausente, o grid formata `value`). */
  label?: string;
  count?: number;
}

export type AggregateName = 'sum' | 'avg' | 'min' | 'max' | 'count';
export type AggregateFn<T = any> = (values: unknown[], rows: readonly T[]) => unknown;

export type ColumnType = 'text' | 'number' | 'date' | 'boolean' | (string & {});
export type ColumnAlign = 'start' | 'center' | 'end';
export type ColumnPin = 'left' | 'right';

/**
 * Como a edição funciona:
 * - `cell`: uma célula por vez, gravada ao sair dela;
 * - `row`: a linha inteira em edição, gravada de uma vez (Enter) e validada junto;
 * - `grid`: o grid inteiro entra em edição ("✎ Editar"); as alterações ficam pendentes até "Salvar".
 */
export type EditMode = 'cell' | 'row' | 'grid';

export type EditorKind = 'text' | 'number' | 'date' | 'select' | 'checkbox';
export type EditorOption = string | number | boolean | { value: unknown; label: string };

/**
 * Parte de uma coluna composta (ver `ColumnDef.parts`). Uma parte com o mesmo `field` de outra
 * coluna (visível ou não) usa a definição dela; senão vira uma coluna virtual, que não aparece
 * na tela nem na lista de colunas, mas pode ser agrupada, filtrada e ordenada.
 */
export interface ColumnPart<T = any> {
  field: string;
  header?: string;
  type?: ColumnType;
  valueGetter?: (row: T) => unknown;
  formatter?: (value: unknown, row: T | undefined) => string;
  comparator?: (a: unknown, b: unknown) => number;
  filter?: string;
  filterValues?: boolean;
  /** Padrão: true. */
  groupable?: boolean;
  /** Padrão: true. */
  filterable?: boolean;
  /** Ver `ColumnDef.skipBlankGroup`. */
  skipBlankGroup?: boolean;
}

export interface ColumnDef<T = any> {
  /** Identificador único da coluna. Também é o caminho do valor (aceita `a.b.c`). */
  field: string;
  header?: string;
  type?: ColumnType;
  width?: number;
  minWidth?: number;
  /**
   * Divide a sobra de largura do grid (com `fitColumns`). `true` = 1; números dividem na proporção.
   * Sem nenhuma coluna `flex`, estica a última coluna livre.
   */
  flex?: boolean | number;
  /**
   * Coluna composta: a célula mostra vários campos (ex.: descrição + categoria + subcategoria).
   * Arrastar a coluna para o painel agrupa pela primeira parte agrupável ainda livre (de novo, pela
   * seguinte: Categoria › Subcategoria); o menu lista cada parte; o filtro ganha uma aba por parte.
   */
  parts?: readonly ColumnPart<T>[];
  align?: ColumnAlign;
  hidden?: boolean;
  /** Coluna fixa à esquerda ou à direita (continua visível ao rolar na horizontal). */
  pinned?: ColumnPin;
  /**
   * Banda (cabeçalho agrupado) acima da coluna. Colunas vizinhas com a mesma banda são unidas.
   * Use um array para vários níveis, do mais externo para o mais interno: `['Pedido', 'Valores']`.
   */
  band?: string | readonly string[];
  /** Mostra o menu da coluna (⋮ e clique direito). Padrão: true. */
  menu?: boolean;

  sortable?: boolean;
  filterable?: boolean;
  groupable?: boolean;
  /**
   * Agrupada abaixo do primeiro nível, as linhas sem valor ficam direto no grupo de cima em vez de
   * num subgrupo "(vazio)": Mercado › (lançamentos sem subcategoria) junto de Mercado › Feira.
   * As linhas soltas não entram nos níveis seguintes. No primeiro nível não muda nada.
   */
  skipBlankGroup?: boolean;
  resizable?: boolean;
  reorderable?: boolean;

  /** Obtém o valor quando ele não está em `row[field]`. */
  valueGetter?: (row: T) => unknown;
  /** Texto exibido (e usado pela busca rápida e pelo CSV). */
  formatter?: (value: unknown, row: T | undefined) => string;
  comparator?: (a: unknown, b: unknown) => number;
  /** Chave do tipo de filtro. Padrão: `type`. */
  filter?: string;
  /** Mostra a lista de valores distintos no menu de filtro. Padrão: true. */
  filterValues?: boolean;
  aggregate?: AggregateName | AggregateFn<T>;
  numberFormat?: Intl.NumberFormatOptions;
  dateFormat?: Intl.DateTimeFormatOptions;
  cellClass?: string | ((value: unknown, row: T) => string | undefined);
  /** Classes extras no cabeçalho da coluna (ex.: utilitários do Tailwind). */
  headerClass?: string;

  // ---------- Edição ----------
  /**
   * Permite editar (duplo clique, Enter, F2, digitar, colar com Ctrl+V). Pode depender da linha.
   * Sem valor, vale o `editable` do grid; `false` bloqueia a coluna mesmo com o grid editável.
   */
  editable?: boolean | ((row: T) => boolean);
  /** Editor. Padrão pelo `type`: text, number, date, boolean → checkbox; com `options` → select. */
  editor?: EditorKind;
  /** Opções do editor `select`. */
  options?: readonly EditorOption[] | ((row: T) => readonly EditorOption[]);
  /** Não aceita valor vazio. */
  required?: boolean;
  /** Validação: retorne a mensagem de erro, ou null quando o valor é válido. */
  validate?: (value: unknown, row: T) => string | null | undefined;
  /** Grava o valor na linha. Padrão: `row[field] = value` (aceita `a.b.c`). */
  valueSetter?: (row: T, value: unknown) => void;
}

/** Linha gravada no modo `row` (todas as células alteradas juntas). */
export interface RowEditEvent<T = any> {
  row: T;
  changes: CellEditEvent<T>[];
}

/** Uma célula editada (pelo editor, colagem, limpeza com Delete ou desfazer). */
export interface CellEditEvent<T = any> {
  row: T;
  field: string;
  column: ColumnDef<T>;
  oldValue: unknown;
  newValue: unknown;
  source: 'edit' | 'paste' | 'clear' | 'undo';
  /** Desfaz esta alteração (ex.: o backend recusou). */
  revert: () => void;
}

/** Estado serializável do grid: dá para salvar no localStorage/backend e restaurar. */
export interface GridState {
  columnOrder: string[];
  widths: Record<string, number>;
  hidden: string[];
  /** Fixação definida pelo usuário; `null` desafixa uma coluna que vem fixa na definição. */
  pinned: Record<string, ColumnPin | null>;
  sort: SortItem[];
  filters: FilterItem[];
  groupBy: string[];
  quickFilter: string;
  /** Grupos começam expandidos? */
  expandDefault: boolean;
  /** Chaves dos grupos que fogem do padrão acima. */
  toggledGroups: string[];
}

export const DEFAULT_GRID_STATE: Readonly<GridState> = Object.freeze({
  columnOrder: [],
  widths: {},
  hidden: [],
  pinned: {},
  sort: [],
  filters: [],
  groupBy: [],
  quickFilter: '',
  expandDefault: true,
  toggledGroups: [],
});

/** O que define quais linhas existem (sem layout de colunas). */
export type GridQuery = Pick<
  GridState,
  'sort' | 'filters' | 'groupBy' | 'quickFilter' | 'expandDefault' | 'toggledGroups'
>;

export interface DataRow<T> {
  kind: 'data';
  data: T;
  level: number;
}

export interface GroupRow {
  kind: 'group';
  key: string;
  field: string;
  value: unknown;
  level: number;
  count: number;
  aggregates: Record<string, unknown>;
  expanded: boolean;
}

export type GridRow<T> = DataRow<T> | GroupRow;

export type CellFormatter = (column: ColumnDef, value: unknown, row?: unknown) => string;

export type FilterEditor = 'text' | 'number' | 'date' | 'boolean' | 'none';

export interface FilterOperator {
  key: string;
  label: string;
  /** Símbolo curto exibido na linha de filtros. */
  symbol: string;
  /** Quantos valores o operador usa (0 = "vazio", 2 = "entre"). */
  arity: 0 | 1 | 2;
  /** Compila uma vez por filtro e devolve o predicado aplicado a cada célula. */
  compile(value: string | undefined, value2: string | undefined): (cell: unknown) => boolean;
}

export interface FilterType {
  editor: FilterEditor;
  defaultOp: string;
  operators: FilterOperator[];
}

/**
 * Classes extras por região do grid (ex.: utilitários do Tailwind). Os estilos do grid ficam numa
 * camada CSS (`components.dg-grid`), então estas classes vencem sem `!important`.
 */
export interface GridClasses {
  toolbar?: string;
  groupPanel?: string;
  /** Bloco do cabeçalho (bandas, títulos e linha de filtros). */
  header?: string;
  headerCell?: string;
  filterRow?: string;
  row?: string;
  groupRow?: string;
  cell?: string;
  footer?: string;
}
