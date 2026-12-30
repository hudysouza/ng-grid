import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  Injector,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  contentChildren,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { createFormatter, DG_GRID_CONFIG, GridAppearance, GridTexts } from '../core/config';
import { filterFieldsOf, groupFieldsOf, nextGroupField, queryColumns } from '../core/columns';
import { accessorOf } from '../core/pipeline';
import {
  EditError,
  editorKindOf,
  NormalizedOption,
  optionsOf,
  parseEditText,
  parseTsv,
  sameValue,
  setterOf,
  toEditText,
  validateValue,
} from '../core/editing';
import {
  CellEditEvent,
  ColumnAlign,
  EditMode,
  RowEditEvent,
  ColumnDef,
  EditorKind,
  ColumnPin,
  DEFAULT_GRID_STATE,
  FilterItem,
  FilterType,
  GridQuery,
  GridRow,
  GridState,
  GroupRow,
  SortDir,
  SortItem,
  GridClasses,
} from '../core/types';
import { ClientDataSource } from '../data/client-data-source';
import { GridDataSource } from '../data/data-source';
import { CellContext, DetailContext, DgCellDef, DgDetailDef, DgEditorDef, DgGroupCellDef, EditorContext } from './cell-def';
import { DgFilterCell } from './filter-cell';
import { DgFilterMenu, FilterMenuValue } from './filter-menu';
import { DgViewMenu } from './view-menu';
import {
  DG_VIEW_STORE,
  EMPTY_VIEWS,
  GridView,
  GridViewsData,
  GridViewStore,
  newViewId,
  toViewState,
  viewSignature,
} from '../core/views';

/** Um campo filtrável no menu de filtro (a coluna, ou uma parte de coluna composta). */
export interface FilterTarget<T> {
  field: string;
  col: ColumnDef<T>;
  label: string;
  filterType: FilterType;
  filterItem: FilterItem | undefined;
  filterValues: boolean;
}

export interface ViewColumn<T> {
  col: ColumnDef<T>;
  field: string;
  label: string;
  width: number;
  align: ColumnAlign;
  sortable: boolean;
  filterable: boolean;
  groupable: boolean;
  /** Campos pelos quais a coluna agrupa (coluna composta: as partes; simples: ela mesma). */
  groupFields: { field: string; label: string }[];
  /** Há filtro em algum campo da coluna (o dela ou o de uma parte). */
  filtered: boolean;
  resizable: boolean;
  reorderable: boolean;
  sortDir: SortDir | null;
  sortIndex: number;
  pin: ColumnPin | null;
  /** Deslocamento `left`/`right` (px) do `position: sticky` das colunas fixas. */
  stickyLeft: number | null;
  stickyRight: number | null;
  /** Classes de fixação (dg-pin-left, dg-pin-edge...). */
  pinClass: string;
  menu: boolean;
  filterType: FilterType;
  filterItem: FilterItem | undefined;
  /** Mostra a lista de valores no menu de filtro. */
  filterValues: boolean;
  template: TemplateRef<CellContext<T>> | null;
  editorTemplate: TemplateRef<EditorContext<T>> | null;
  /** A coluna tem alguma edição (a linha ainda pode recusar). */
  editable: boolean;
}

/** Célula aberta para edição (dentro de uma sessão). */
interface EditCell<T> {
  col: number;
  field: string;
  column: ColumnDef<T>;
  kind: EditorKind;
  options: NormalizedOption[];
  /** Texto inicial do editor (para listas, o índice da opção; para sim/não, 'true'/'false'). */
  initial: string;
  /** Valor no início da edição. */
  value: unknown;
  custom: TemplateRef<EditorContext<T>> | null;
  ctx: EditorContext<T> | null;
  /** Rascunho: não é signal para digitar não re-renderizar o grid. */
  draft: unknown;
}

/** Edição em andamento: uma célula (modos cell/grid) ou a linha inteira (modo row). */
interface EditSession<T> {
  row: number;
  data: T;
  mode: 'cell' | 'row';
  cells: Map<string, EditCell<T>>;
}

/** Erro da linha inteira (de `validateRow`) no mapa de erros. */
const ROW_ERROR = '__row';

interface PendingUndo<T> {
  row: T;
  field: string;
  prev: CellChange<T> | undefined;
}

interface CellChange<T> {
  row: T;
  column: ColumnDef<T>;
  oldValue: unknown;
  newValue: unknown;
}

interface ViewCell {
  field: string;
  value: unknown;
  text: string;
  cls: string;
}

interface VisibleRow<T> {
  index: number;
  top: number;
  track: unknown;
  data: T | null;
  group: GroupRow | null;
  level: number;
  cells: ViewCell[];
  cls: string;
  selected: boolean;
  /** Tem botão de detalhe? */
  canExpand: boolean;
  /** Altura do painel de detalhe aberto, ou null. */
  detail: number | null;
  detailCtx: DetailContext<T> | null;
}

/** Célula de uma linha de bandas (cabeçalho agrupado). */
interface BandCell {
  label: string | null;
  /** Coluna inicial na grade CSS (1 = primeira, contando as colunas de controle). */
  start: number;
  span: number;
  cls: string;
  left: number | null;
  right: number | null;
  /** Banda sem fixação: o rótulo gruda após as colunas fixas à esquerda ao rolar na horizontal. */
  labelLeft: number | null;
}

/** Linhas com detalhe aberto, em ordem de índice, com a altura acumulada antes de cada uma. */
interface DetailLayout {
  index: number[];
  height: number[];
  /** before[k] = soma das alturas dos detalhes 0..k-1 (tamanho n + 1). */
  before: number[];
  byIndex: Map<number, number>;
}

const NO_DETAILS: DetailLayout = { index: [], height: [], before: [0], byIndex: new Map() };

export type SelectionMode = 'none' | 'single' | 'multiple';

/** Largura da coluna do botão de detalhe, em px. */
const DETAIL_COL_WIDTH = 32;
/** Largura da coluna de checkbox, em px. */
const SELECT_COL_WIDTH = 40;

export interface RowClickEvent<T> {
  row: T;
  index: number;
  event: MouseEvent;
}

/** Enter ou duplo clique numa linha de dados. */
export interface RowActivateEvent<T> {
  row: T;
  index: number;
  event: MouseEvent | KeyboardEvent;
}

export interface CopyResult {
  kind: 'cell' | 'rows';
  text: string;
  rows: number;
}

export interface ActiveCell {
  /** Índice da linha plana (grupos contam). */
  row: number;
  /** Índice entre as colunas visíveis. */
  col: number;
}

let nextId = 0;

@Component({
  selector: 'dg-grid',
  imports: [NgTemplateOutlet, CdkDropList, CdkDrag, DgFilterCell, DgFilterMenu, DgViewMenu],
  templateUrl: './data-grid.html',
  styleUrl: './data-grid.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'dg-grid',
    '[style.--dg-row-height.px]': 'rowHeight()',
    '[class.dg-soft]': "appearance() === 'soft'",
    '[class.dg-grid-editing]': "editMode() === 'grid' && editing()",
  },
})
export class DataGrid<T = any> {
  protected readonly config = inject(DG_GRID_CONFIG);
  protected readonly id = `dg-${nextId++}`;

  // ---------- Entradas ----------
  readonly columns = input.required<readonly ColumnDef<T>[]>();
  /** Dados em memória. Ignorado quando `dataSource` é informado. */
  readonly data = input<readonly T[] | null | undefined>();
  /** Origem de dados customizada (ex.: `ServerDataSource`). */
  readonly dataSource = input<GridDataSource<T> | null | undefined>();
  /** Estado do grid, com two-way binding: `[(state)]="gridState"`. */
  readonly state = model<Partial<GridState>>({});
  readonly rowHeight = input(this.config.rowHeight);
  /** Aparência (ver `GridAppearance`). Padrão: a do `provideDataGrid`, ou `default`. */
  readonly appearance = input<GridAppearance>(this.config.appearance);
  readonly showToolbar = input(true);
  readonly showGroupPanel = input(true);
  /** Linha de filtros abaixo do cabeçalho (alternativa ao menu de filtro). */
  readonly showFilterRow = input(false);
  /** Botão de filtro no cabeçalho, que abre o menu com condição + valores. */
  readonly showFilterMenu = input(true);
  readonly showFooter = input(true);
  /** Última coluna ocupa o espaço que sobrar. */
  readonly fitColumns = input(true);
  readonly trackBy = input<(row: T) => unknown>((row) => row);
  readonly rowClass = input<((row: T, index: number) => string | undefined) | null>(null);
  /**
   * Classes extras por região (toolbar, header, headerCell, row, cell, footer...), ex.: utilitários do
   * Tailwind. Complementa o `classes` de `provideDataGrid`, região por região.
   */
  readonly classes = input<GridClasses | null>(null);
  protected readonly cls = computed<Required<GridClasses>>(() => {
    const merged = { ...this.config.classes, ...this.classes() };
    const out = {} as Required<GridClasses>;
    for (const k of ['toolbar', 'groupPanel', 'header', 'headerCell', 'filterRow', 'row', 'groupRow', 'cell', 'footer'] as const) out[k] = merged[k] ?? '';
    return out;
  });
  readonly texts = input<Partial<GridTexts>>({});

  // ---------- Seleção ----------
  readonly selectionMode = input<SelectionMode>('none');
  /** Coluna de checkboxes (só no modo `multiple`). */
  readonly showCheckboxes = input(true);

  // ---------- Detalhe da linha (master/detail) ----------
  /** Altura do painel de detalhe (px), fixa ou por linha. O conteúdo maior rola dentro do painel. */
  readonly detailHeight = input<number | ((row: T) => number)>(280);
  /** Quais linhas têm detalhe. Padrão: todas (quando há `<ng-template dgDetail>`). */
  readonly hasDetail = input<((row: T) => boolean) | null>(null);
  readonly detailToggle = output<{ row: T; expanded: boolean }>();
  /** Clicar na linha seleciona (Ctrl = alternar, Shift = intervalo). Com false, só o checkbox seleciona. */
  readonly selectOnRowClick = input(true);
  /**
   * Identidade da linha para a seleção. Padrão: `trackBy` (o próprio objeto).
   * No modo servidor informe uma chave (ex.: `row => row.id`), pois os objetos mudam a cada busca.
   */
  readonly rowId = input<((row: T) => unknown) | null>(null);
  /** Linhas selecionadas, com two-way binding: `[(selection)]="selecionados"`. */
  readonly selection = model<readonly T[]>([]);

  /** Ctrl+C inclui a linha de cabeçalho. */
  readonly copyWithHeaders = input(false);

  // ---------- Visões salvas ----------
  /** Chave das visões deste grid (ex.: 'pedidos'). Sem ela, o seletor de visões não aparece. */
  readonly viewsKey = input<string | null>(null);
  /** Onde salvar as visões. Padrão: `DG_VIEW_STORE` (localStorage). */
  readonly viewStore = input<GridViewStore | null>(null);
  /** Visão ativa (id), com two-way binding: `[(activeView)]`. */
  readonly activeView = model<string | null>(null);
  readonly viewsChange = output<GridViewsData>();

  /**
   * Linhas que passam nos filtros do grid (colunas + busca rápida), na ordem dos dados. Emite quando
   * muda. Só com dados em memória (`data`); no modo servidor o grid não tem todas as linhas.
   * Útil para totais fora do grid seguirem o que ele mostra.
   */
  readonly filteredData = output<readonly T[]>();
  readonly rowClick = output<RowClickEvent<T>>();
  readonly rowActivate = output<RowActivateEvent<T>>();
  readonly copied = output<CopyResult>();

  // ---------- Edição ----------
  /** Torna todas as colunas editáveis (cada coluna pode recusar com `editable: false`). */
  readonly editable = input(false);
  /** Como a edição funciona: `cell` (padrão), `row` (linha inteira) ou `grid` (grid inteiro, com Salvar). */
  readonly editMode = input<EditMode>('cell');
  /** Modo `grid`: o grid está em edição? Com two-way binding: `[(editing)]`. */
  readonly editing = model(false);
  /** Modo `grid`: mostra os botões Editar / Salvar / Descartar na barra. */
  readonly showEditToggle = input(true);
  /**
   * Modo `row`: validação da linha inteira (ex.: "fim depois do início"). Recebe os valores novos.
   * Retorne uma mensagem, um mapa `{ campo: mensagem }`, ou null.
   */
  readonly validateRow = input<((values: Record<string, unknown>, row: T) => string | Record<string, string> | null | undefined) | null>(null);
  /** Grava as edições nas linhas (padrão). Com false, só emite os eventos e a aplicação atualiza os dados. */
  readonly applyEdits = input(true);
  readonly cellEdit = output<CellEditEvent<T>>();
  /** Modo `row`: a linha foi gravada. */
  readonly rowEdit = output<RowEditEvent<T>>();
  /** Modo `grid`: "Salvar" gravou as alterações pendentes. */
  readonly editsSave = output<CellEditEvent<T>[]>();

  private readonly cellDefs = contentChildren(DgCellDef);
  protected readonly groupCellDef = contentChild(DgGroupCellDef);
  private readonly editorDefs = contentChildren(DgEditorDef);
  protected readonly detailDef = contentChild(DgDetailDef);
  /** Chaves (rowId) das linhas com detalhe aberto. */
  private readonly expandedDetails = signal<ReadonlySet<unknown>>(new Set());
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly head = viewChild.required<ElementRef<HTMLElement>>('head');

  // ---------- Estado derivado ----------
  protected readonly s = computed<GridState>(() => ({ ...DEFAULT_GRID_STATE, ...this.state() }));
  protected readonly t = computed<GridTexts>(() => ({ ...this.config.texts, ...this.texts() }));
  private readonly format = computed(() => createFormatter(this.config.locale, this.t()));

  private readonly client = new ClientDataSource<T>();
  protected readonly ds = computed<GridDataSource<T>>(() => this.dataSource() ?? this.client);

  private readonly colMap = computed(() => new Map(this.columns().map((c) => [c.field, c])));
  /** Colunas de verdade + as virtuais das partes: é o que o pipeline (e o agrupamento/filtro) enxerga. */
  private readonly queryCols = computed(() => queryColumns(this.columns()));
  private readonly fieldMap = computed(() => new Map(this.queryCols().map((c) => [c.field, c])));
  private labelOf(field: string): string {
    const col = this.colMap().get(field);
    if (col) return col.header ?? field;
    for (const c of this.columns()) {
      const part = c.parts?.find((p) => p.field === field);
      if (part) return part.header ?? field;
    }
    return this.fieldMap().get(field)?.header ?? field;
  }

  private readonly orderedColumns = computed(() => {
    const map = this.colMap();
    const order = this.s().columnOrder.filter((f) => map.has(f));
    const seen = new Set(order);
    return [...order.map((f) => map.get(f)!), ...this.columns().filter((c) => !seen.has(c.field))];
  });

  private readonly hiddenSet = computed(
    () => new Set(this.state().hidden ?? this.columns().filter((c) => c.hidden).map((c) => c.field)),
  );

  protected readonly viewColumns = computed<ViewColumn<T>[]>(() => {
    const st = this.s();
    const hidden = this.hiddenSet();
    const templates = new Map(this.cellDefs().map((d) => [d.field(), d.template]));
    const editors = new Map(this.editorDefs().map((d) => [d.field(), d.template]));
    const types = this.config.filterTypes;
    const pinOf = (c: ColumnDef<T>): ColumnPin | null =>
      c.field in st.pinned ? st.pinned[c.field] : (c.pinned ?? null);
    const visible = this.orderedColumns().filter((c) => !hidden.has(c.field));
    // Fixas à esquerda, depois as livres, depois as fixas à direita (cada grupo na ordem do usuário).
    const ordered = [
      ...visible.filter((c) => pinOf(c) === 'left'),
      ...visible.filter((c) => !pinOf(c)),
      ...visible.filter((c) => pinOf(c) === 'right'),
    ];
    const fields = this.fieldMap();
    const list: ViewColumn<T>[] = ordered.map((col) => {
        const groupFields = groupFieldsOf(col, fields);
        const sortIndex = st.sort.findIndex((x) => x.field === col.field);
        const pin = pinOf(col);
        return {
          col,
          field: col.field,
          label: col.header ?? col.field,
          width: st.widths[col.field] ?? col.width ?? this.config.defaultColumnWidth,
          align: col.align ?? (col.type === 'number' ? 'end' : col.type === 'boolean' ? 'center' : 'start'),
          sortable: col.sortable !== false,
          filterable: filterFieldsOf(col, fields).length > 0,
          groupable: groupFields.length > 0,
          groupFields: groupFields.map((field) => ({ field, label: this.labelOf(field) })),
          filtered: st.filters.some((f) => f.field === col.field || filterFieldsOf(col, fields).includes(f.field)),
          resizable: col.resizable !== false,
          reorderable: col.reorderable !== false,
          sortDir: sortIndex >= 0 ? st.sort[sortIndex].dir : null,
          sortIndex,
          pin,
          stickyLeft: null,
          stickyRight: null,
          pinClass: '',
          menu: col.menu !== false,
          filterType: types[col.filter ?? col.type ?? 'text'] ?? types['text'],
          filterItem: st.filters.find((f) => f.field === col.field),
          filterValues: col.filterValues !== false,
          template: templates.get(col.field) ?? null,
          editorTemplate: editors.get(col.field) ?? null,
          editable: col.editable !== undefined ? col.editable !== false : this.editable() && !(col.valueGetter && !col.valueSetter),
        };
      });

    // Deslocamentos do sticky: soma das larguras das fixas anteriores (esq.) / posteriores (dir.).
    let left = this.leadWidth();
    const lefts = list.filter((c) => c.pin === 'left');
    lefts.forEach((c, i) => {
      c.stickyLeft = left;
      left += c.width;
      c.pinClass = ' dg-pinned dg-pin-left' + (i === lefts.length - 1 ? ' dg-pin-edge' : '');
    });
    let right = 0;
    const rights = list.filter((c) => c.pin === 'right');
    [...rights].reverse().forEach((c, i) => {
      c.stickyRight = right;
      right += c.width;
      c.pinClass = ' dg-pinned dg-pin-right' + (i === rights.length - 1 ? ' dg-pin-edge' : '');
    });
    return list;
  });

  /** Largura ocupada pelas colunas fixas (para rolar a célula ativa para a área livre). */
  private readonly pinnedWidths = computed(() => {
    const cols = this.viewColumns();
    const sum = (pin: ColumnPin) => cols.filter((c) => c.pin === pin).reduce((s, c) => s + c.width, 0);
    return { left: sum('left') + this.leadWidth(), right: sum('right') };
  });

  protected readonly allColumns = computed(() =>
    this.orderedColumns().map((c) => ({ field: c.field, label: c.header ?? c.field, visible: !this.hiddenSet().has(c.field) })),
  );

  private readonly idOf = computed(() => this.rowId() ?? this.trackBy());
  private readonly selectedKeys = computed(() => new Set(this.selection().map(this.idOf())));
  protected readonly checkboxColumn = computed(() => this.selectionMode() === 'multiple' && this.showCheckboxes());
  protected readonly detailColumn = computed(() => !!this.detailDef());
  /** Colunas "de controle" antes dos dados: botão de detalhe e checkbox. */
  protected readonly leadCount = computed(() => (this.detailColumn() ? 1 : 0) + (this.checkboxColumn() ? 1 : 0));
  private readonly leadWidth = computed(
    () => (this.detailColumn() ? DETAIL_COL_WIDTH : 0) + (this.checkboxColumn() ? SELECT_COL_WIDTH : 0),
  );
  /** `left` do sticky da coluna de checkbox (depois do botão de detalhe). */
  protected readonly selectLeft = computed(() => (this.detailColumn() ? DETAIL_COL_WIDTH : 0));

  protected readonly gridTemplate = computed(() => {
    const cols = this.viewColumns();
    const fit = this.fitColumns();
    // Quem estica: as colunas livres com `flex`; sem nenhuma, a última livre
    // (esticar uma fixa desalinharia o sticky).
    const weight = (c: ViewColumn<T>) => (c.pin || !c.col.flex ? 0 : c.col.flex === true ? 1 : Math.max(0, c.col.flex));
    const flexes = fit ? cols.map(weight) : cols.map(() => 0);
    if (fit && !flexes.some((w) => w > 0)) {
      let last = -1;
      for (let i = cols.length - 1; i >= 0; i--) if (!cols[i].pin) { last = i; break; }
      flexes[last < 0 ? cols.length - 1 : last] = 1;
    }
    const tracks = cols.map((c, i) => (flexes[i] > 0 ? `minmax(${c.width}px, ${flexes[i]}fr)` : `${c.width}px`));
    if (this.checkboxColumn()) tracks.unshift(`${SELECT_COL_WIDTH}px`);
    if (this.detailColumn()) tracks.unshift(`${DETAIL_COL_WIDTH}px`);
    return tracks.join(' ');
  });

  protected readonly totalWidth = computed(
    () => this.viewColumns().reduce((sum, c) => sum + c.width, 0) + this.leadWidth(),
  );

  /** Quantas colunas o rótulo do grupo ocupa (até a primeira coluna com agregação). */
  protected readonly groupSpan = computed(() => {
    const cols = this.viewColumns();
    const first = cols.findIndex((c) => c.col.aggregate);
    return first <= 0 ? (first === 0 ? 1 : cols.length) : first;
  });
  protected readonly aggColumns = computed(() => this.viewColumns().slice(this.groupSpan()));

  protected readonly groupChips = computed(() =>
    this.s().groupBy.map((field) => ({ field, label: this.labelOf(field) })),
  );

  private readonly query = computed<GridQuery>(() => {
    const st = this.s();
    return {
      sort: st.sort,
      filters: st.filters,
      groupBy: st.groupBy,
      quickFilter: st.quickFilter,
      expandDefault: st.expandDefault,
      toggledGroups: st.toggledGroups,
    };
  });

  // ---------- Virtualização ----------
  private readonly scrollTop = signal(0);
  private readonly viewportHeight = signal(0);
  protected readonly viewportWidth = signal(0);
  private readonly headHeight = signal(0);

  protected readonly length = computed(() => this.ds().length());

  // ---------- Navegação por teclado ----------
  private readonly activeCellRaw = signal<ActiveCell | null>(null);
  /** Célula ativa, sempre dentro dos limites atuais (os dados podem ter encolhido). */
  readonly activeCell = computed<ActiveCell | null>(() => {
    const a = this.activeCellRaw();
    const len = this.length();
    const cols = this.viewColumns().length;
    if (!a || !len || !cols) return null;
    return { row: Math.min(a.row, len - 1), col: Math.min(a.col, cols - 1) };
  });
  /**
   * false = modo linha (a linha inteira está em foco; Ctrl+C copia linhas).
   * true = modo célula (uma célula em foco; Ctrl+C copia só ela).
   */
  readonly cellMode = signal(false);
  protected readonly hasFocus = signal(false);
  protected readonly activeDescendant = computed(() => {
    const a = this.activeCell();
    if (!a) return null;
    if (this.ds().rowAt(a.row)?.kind === 'group') return `${this.id}-g-${a.row}`;
    return this.cellMode() ? `${this.id}-c-${a.row}-${a.col}` : `${this.id}-r-${a.row}`;
  });
  protected readonly copiedMessage = signal('');
  protected readonly editSession = signal<EditSession<T> | null>(null);
  /** Mensagens de erro por campo (e `__row` para a linha). */
  protected readonly editErrors = signal<Record<string, string>>({});
  /** Modo linha: erros listados na barra de ações (rótulo da coluna + mensagem). */
  protected readonly rowErrorList = computed(() => {
    const errors = this.editErrors();
    const s = this.editSession();
    return Object.entries(errors).map(([field, message]) => ({
      label: field === ROW_ERROR ? '' : (s?.cells.get(field)?.column.header ?? field),
      message,
    }));
  });
  /** Modo grid: alterações ainda não gravadas, por linha e campo. */
  private readonly pending = signal<ReadonlyMap<T, ReadonlyMap<string, CellChange<T>>>>(new Map());
  protected readonly pendingCount = computed(() => {
    let n = 0;
    for (const fields of this.pending().values()) n += fields.size;
    return n;
  });
  private pendingUndo: PendingUndo<T>[][] = [];
  /** Posição da rolagem horizontal (para a barra de ações da linha em edição). */
  protected readonly hScroll = signal(0);
  /** Muda quando linhas são alteradas no lugar. */
  private readonly dataVersion = signal(0);
  private undoStack: CellChange<T>[][] = [];
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  private copyHandled = false;
  /**
   * Rolagem "esticada": navegadores limitam a altura de um elemento (~33 mi px no Chrome, ~17 mi no
   * Firefox). Acima de `maxScrollHeight`, o corpo fica com altura limitada e a posição da barra é
   * convertida proporcionalmente para a posição real (virtual) no conteúdo.
   */
  /**
   * Detalhes abertos que estão na lista atual (após filtros/ordenação), com suas alturas.
   * No modo servidor, só contam as linhas já carregadas.
   */
  private readonly detailLayout = computed<DetailLayout>(() => {
    const keys = this.expandedDetails();
    if (!keys.size || !this.detailDef()) return NO_DETAILS;
    const ds = this.ds();
    const idOf = this.idOf();
    const h = this.detailHeight();
    const found: [number, number][] = [];
    const visit = (i: number, row: GridRow<T> | undefined) => {
      if (row?.kind === 'data' && keys.has(idOf(row.data))) found.push([i, typeof h === 'function' ? h(row.data) : h]);
    };
    if (ds.forEachLoaded) ds.forEachLoaded(visit);
    else for (let i = 0, len = ds.length(); i < len; i++) visit(i, ds.rowAt(i));
    found.sort((a, b) => a[0] - b[0]);
    const layout: DetailLayout = { index: [], height: [], before: [0], byIndex: new Map() };
    for (const [i, height] of found) {
      layout.index.push(i);
      layout.height.push(height);
      layout.before.push(layout.before[layout.before.length - 1] + height);
      layout.byIndex.set(i, height);
    }
    return layout;
  });

  /** Posição (px de conteúdo) do topo da linha `i`, contando os detalhes abertos acima dela. */
  private offsetOf(i: number): number {
    const d = this.detailLayout();
    // k = quantos detalhes estão em linhas antes de i (busca binária).
    let lo = 0;
    let hi = d.index.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (d.index[mid] < i) lo = mid + 1;
      else hi = mid;
    }
    return i * this.rowHeight() + d.before[lo];
  }

  /** Linha na posição `y` (px de conteúdo). Dentro de um painel de detalhe, devolve a linha dona dele. */
  private indexAt(y: number): number {
    const d = this.detailLayout();
    const rh = this.rowHeight();
    // Último detalhe cuja linha começa em y ou antes.
    let lo = 0;
    let hi = d.index.length - 1;
    let k = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (d.index[mid] * rh + d.before[mid] <= y) {
        k = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (k < 0) return Math.max(0, Math.floor(y / rh));
    const rowTop = d.index[k] * rh + d.before[k];
    const end = rowTop + rh + d.height[k];
    if (y < end) return d.index[k];
    return d.index[k] + 1 + Math.floor((y - end) / rh);
  }

  private readonly scrollGeometry = computed(() => {
    const content = this.length() * this.rowHeight() + this.detailLayout().before.at(-1)!;
    const body = Math.min(content, this.config.maxScrollHeight);
    const visible = Math.max(0, this.viewportHeight() - this.headHeight());
    const maxScroll = Math.max(0, body - visible);
    const maxVirtual = Math.max(0, content - visible);
    return { content, body, visible, ratio: maxScroll > 0 && body < content ? maxVirtual / maxScroll : 1, maxVirtual };
  });

  protected readonly bodyHeight = computed(() => this.scrollGeometry().body);

  /**
   * Rolagens feitas pelo próprio grid (teclado, scrollToIndex) guardam a posição virtual exata:
   * o navegador não aceita scrollTop exato na casa dos milhões de px, e com a rolagem esticada
   * cada px de barra vale `ratio` px de conteúdo. Vale enquanto a barra estiver naquele ponto.
   */
  private readonly scrollAnchor = signal<{ scroll: number; virtual: number } | null>(null);

  /** Posição real (em px de conteúdo) do topo da área visível. */
  private readonly virtualTop = computed(() => {
    const g = this.scrollGeometry();
    const anchor = this.scrollAnchor();
    if (anchor && g.ratio !== 1 && anchor.scroll === this.scrollTop()) return Math.min(g.maxVirtual, anchor.virtual);
    return Math.min(g.maxVirtual, this.scrollTop() * g.ratio);
  });

  private readonly range = computed(
    () => {
      const len = this.length();
      const overscan = this.config.overscan;
      const top = this.virtualTop();
      const start = Math.max(0, Math.min(len - 1, this.indexAt(top)) - overscan);
      const end = Math.min(len, this.indexAt(top + this.scrollGeometry().visible) + 1 + overscan);
      return { start, end: Math.max(start, end) };
    },
    { equal: (a, b) => a.start === b.start && a.end === b.end },
  );

  /**
   * Posição (no corpo) do bloco de linhas renderizadas. As linhas ficam em coordenadas pequenas
   * relativas ao bloco, nunca em px gigantes (o layout do navegador perde precisão acima de ~33 mi px).
   */
  protected readonly rowsOffset = computed(() => {
    const start = this.offsetOf(this.range().start);
    return start - this.virtualTop() + this.scrollTop();
  });

  /**
   * Rola até a posição virtual `top`. O navegador arredonda o scrollTop e, com a rolagem esticada,
   * 1px de barra vale `ratio` px de conteúdo: arredonda para o lado que mantém o alvo visível
   * (para baixo quando o alvo vai no topo, para cima quando vai no rodapé).
   */
  private scrollToVirtual(top: number, align: 'start' | 'end' = 'start'): void {
    const g = this.scrollGeometry();
    const vp = this.viewport().nativeElement;
    const virtual = Math.max(0, Math.min(g.maxVirtual, top));
    const exact = virtual / g.ratio;
    vp.scrollTop = align === 'start' ? Math.floor(exact) : Math.ceil(exact);
    if (g.ratio !== 1) {
      // Lê de volta o valor que o navegador aceitou e ancora a posição virtual exata nele.
      const actual = vp.scrollTop;
      this.scrollAnchor.set({ scroll: actual, virtual });
      this.scrollTop.set(actual);
    }
  }

  protected readonly visibleRows = computed<VisibleRow<T>[]>(() => {
    const { start, end } = this.range();
    const ds = this.ds();
    const rh = this.rowHeight();
    const cols = this.viewColumns();
    const format = this.format();
    const trackBy = this.trackBy();
    const rowClass = this.rowClass();
    const regionCls = this.cls();
    const selectedKeys = this.selectedKeys();
    const idOf = this.idOf();
    this.dataVersion();
    const pending = this.pending();
    this.editing();
    const details = this.detailLayout().byIndex;
    const hasDetail = this.detailDef() ? (this.hasDetail() ?? (() => true)) : null;
    const startTop = this.offsetOf(start);
    const out: VisibleRow<T>[] = [];
    const none = { canExpand: false, detail: null, detailCtx: null };

    for (let i = start; i < end; i++) {
      const row = ds.rowAt(i);
      const base = { index: i, top: this.offsetOf(i) - startTop };
      if (!row) {
        out.push({ ...base, ...none, track: `__loading_${i}`, data: null, group: null, level: 0, cells: [], cls: 'dg-loading-row', selected: false });
      } else if (row.kind === 'group') {
        out.push({ ...base, ...none, track: `__group_${row.key}`, data: null, group: row, level: row.level, cells: [], cls: regionCls.groupRow, selected: false });
      } else {
        const data = row.data;
        const dirty = pending.get(data);
        const cells = cols.map((vc) => {
          const p = dirty?.get(vc.field);
          const value = p ? p.newValue : accessorOf(vc.col)(data);
          const cc = vc.col.cellClass;
          return {
            field: vc.field,
            value,
            text: vc.template ? '' : format(vc.col, value, data),
            cls:
              ((typeof cc === 'function' ? cc(value, data) : cc) ?? '') +
              (regionCls.cell ? ' ' + regionCls.cell : '') +
              (vc.editable && this.canEdit(vc.col, data) ? ' dg-editable' : '') +
              (p ? ' dg-dirty' : ''),
          };
        });
        out.push({
          ...base,
          track: trackBy(data),
          data,
          group: null,
          level: row.level,
          cells,
          cls: (regionCls.row + ' ' + (rowClass?.(data, i) ?? '')).trim(),
          selected: selectedKeys.has(idOf(data)),
          canExpand: !!hasDetail?.(data),
          detail: details.get(i) ?? null,
          detailCtx: details.has(i) ? this.detailContext(data, i) : null,
        });
      }
    }
    return out;
  });

  protected readonly filteredCount = computed(() => this.ds().filteredCount());
  protected readonly totalCount = computed(() => this.ds().totalCount());
  protected readonly loading = computed(() => this.ds().loading());
  protected readonly canExport = computed(() => !!this.ds().exportRows);
  protected readonly hasFilters = computed(() => this.s().filters.length > 0 || !!this.s().quickFilter);

  /**
   * Estado do checkbox "selecionar todos" sobre as linhas filtradas.
   * null quando a origem não entrega todas as linhas de forma síncrona (ex.: servidor).
   */
  protected readonly headerCheckbox = computed(() => {
    const rows = this.ds().exportRows?.();
    if (!Array.isArray(rows)) return null;
    const keys = this.selectedKeys();
    const idOf = this.idOf();
    let selected = 0;
    if (keys.size) for (const row of rows as readonly T[]) if (keys.has(idOf(row))) selected++;
    return { all: rows.length > 0 && selected === rows.length, some: selected > 0 && selected < rows.length };
  });

  protected readonly menuPos = signal({ top: 0, right: 0 });

  private readonly injectedViewStore = inject(DG_VIEW_STORE);
  private readonly store = computed(() => this.viewStore() ?? this.injectedViewStore);
  protected readonly viewsData = signal<GridViewsData>(EMPTY_VIEWS);
  protected readonly currentView = computed(() => this.viewsData().views.find((v) => v.id === this.activeView()) ?? null);
  /** O layout atual difere da visão ativa (ou do padrão)? */
  protected readonly viewModified = computed(
    () => viewSignature(this.state()) !== viewSignature(this.currentView()?.state ?? {}),
  );
  private readonly viewPop = viewChild<ElementRef<HTMLElement>>('viewPop');
  protected readonly viewMenu = signal<{ top: number; left: number; maxHeight: number } | null>(null);
  /** Índice da última linha clicada: ponto de partida do Shift+clique. */
  private selectionAnchor: number | null = null;

  // ---------- Menu de filtro da coluna ----------
  private readonly filterPop = viewChild<ElementRef<HTMLElement>>('filterPop');
  protected readonly filterMenu = signal<{ field: string; top: number; left: number; maxHeight: number } | null>(null);
  /** Lista com 0 ou 1 item: o `track` por campo recria o menu ao trocar de coluna. */
  /**
   * Alvos do menu de filtro aberto: a própria coluna ou, numa coluna composta, uma aba por parte.
   */
  protected readonly filterTargets = computed<FilterTarget<T>[]>(() => {
    const field = this.filterMenu()?.field;
    const vc = field ? this.viewColumns().find((c) => c.field === field) : undefined;
    if (!vc) return [];
    const fields = this.fieldMap();
    const types = this.config.filterTypes;
    const filters = this.s().filters;
    return filterFieldsOf(vc.col, fields).map((f) => {
      const col = fields.get(f)!;
      return {
        field: f,
        col,
        // na aba vale o nome da parte ("Descrição"), não o da coluna que a contém ("Lançamento")
        label: vc.col.parts?.find((p) => p.field === f)?.header ?? this.labelOf(f),
        filterType: types[col.filter ?? col.type ?? 'text'] ?? types['text'],
        filterItem: filters.find((x) => x.field === f),
        filterValues: col.filterValues !== false,
      };
    });
  });
  /** Aba escolhida no menu de filtro (coluna composta). */
  protected readonly filterTab = signal<string | null>(null);
  protected readonly activeFilterTarget = computed(() => {
    const list = this.filterTargets();
    return list.find((t) => t.field === this.filterTab()) ?? list.find((t) => t.filterItem) ?? list[0];
  });
  private lastMenuClose = { field: '', at: 0 };

  // ---------- Menu da coluna (⋮ / clique direito) ----------
  private readonly columnPop = viewChild<ElementRef<HTMLElement>>('columnPop');
  protected readonly columnMenu = signal<{ field: string; top: number; left: number; maxHeight: number } | null>(null);
  protected readonly columnMenuColumns = computed(() => {
    const field = this.columnMenu()?.field;
    const vc = field ? this.viewColumns().find((c) => c.field === field) : undefined;
    return vc ? [vc] : [];
  });
  private lastColumnMenuClose = { field: '', at: 0 };
  private readonly injector = inject(Injector);
  /** A checkbox de seleção é a borda da área fixa quando não há colunas fixas à esquerda. */
  protected readonly selectIsPinEdge = computed(() => !this.viewColumns().some((c) => c.pin === 'left'));
  /**
   * Linhas de bandas, do nível mais externo ao mais interno. Calculadas a partir da ordem atual das
   * colunas visíveis: colunas vizinhas com o mesmo caminho de banda (e a mesma fixação) viram uma célula.
   */
  protected readonly bandRows = computed<BandCell[][]>(() => {
    const cols = this.viewColumns();
    const paths = cols.map((vc) => {
      const b = vc.col.band;
      return b == null ? [] : typeof b === 'string' ? [b] : [...b];
    });
    const depth = paths.reduce((max, p) => Math.max(max, p.length), 0);
    if (!depth) return [];
    const lead = this.leadCount();
    const pinnedLeft = this.pinnedWidths().left;
    const keyAt = (i: number, level: number) => (paths[i].length > level ? paths[i].slice(0, level + 1).join('\u0001') : null);
    const rows: BandCell[][] = [];
    for (let level = 0; level < depth; level++) {
      const cells: BandCell[] = [];
      if (lead) {
        cells.push({
          label: null,
          start: 1,
          span: lead,
          cls: ' dg-pinned dg-pin-left' + (this.selectIsPinEdge() ? ' dg-pin-edge' : ''),
          left: 0,
          right: null,
          labelLeft: null,
        });
      }
      let i = 0;
      while (i < cols.length) {
        const key = keyAt(i, level);
        let j = i + 1;
        while (j < cols.length && cols[j].pin === cols[i].pin && keyAt(j, level) === key) j++;
        const first = cols[i];
        const last = cols[j - 1];
        const cls =
          first.pin === 'left'
            ? ' dg-pinned dg-pin-left' + (last.pinClass.includes('dg-pin-edge') ? ' dg-pin-edge' : '')
            : first.pin === 'right'
              ? ' dg-pinned dg-pin-right' + (first.pinClass.includes('dg-pin-edge') ? ' dg-pin-edge' : '')
              : '';
        cells.push({
          label: key === null ? null : paths[i][level],
          start: lead + i + 1,
          span: j - i,
          cls: cls + (key === null ? ' dg-band-empty' : ''),
          left: first.pin === 'left' ? first.stickyLeft : null,
          right: last.pin === 'right' ? last.stickyRight : null,
          labelLeft: first.pin ? null : pinnedLeft,
        });
        i = j;
      }
      rows.push(cells);
    }
    return rows;
  });

  /** Linhas do cabeçalho (bandas + títulos), para o aria-rowindex das linhas de dados. */
  protected readonly headerRowCount = computed(() => this.bandRows().length + 1);

  protected readonly expanderIsPinEdge = computed(() => !this.checkboxColumn() && this.selectIsPinEdge());
  private lastDragEnd = 0;
  private quickTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => this.client.setData(this.data() ?? []));
    // Dados novos: o histórico de desfazer e a edição em andamento não valem mais.
    effect(() => {
      this.data();
      this.dataSource();
      this.undoStack = [];
      untracked(() => {
        this.editSession.set(null);
        this.clearPending();
      });
    });
    // Saiu do modo de edição (grid) por fora: descarta o que estava pendente.
    effect(() => {
      if (this.editing()) return;
      untracked(() => {
        if (this.editMode() !== 'grid') return;
        this.cancelEdit(false);
        this.clearPending();
      });
    });

    effect(() => {
      const ctx = {
        query: this.query(),
        columns: this.queryCols(),
        filterTypes: this.config.filterTypes,
        format: this.format(),
      };
      const ds = this.ds();
      untracked(() => ds.update(ctx));
    });

    effect(() => {
      if (this.dataSource()) return;
      const rows = this.client.filtered();
      untracked(() => this.filteredData.emit(rows));
    });

    effect(() => {
      const { start, end } = this.range();
      const ds = this.ds();
      untracked(() => ds.setViewport?.(start, end));
    });

    // Carrega as visões quando a chave/armazenamento muda. Aplica a visão padrão só se o grid
    // começou sem estado (não atropela um estado restaurado pela aplicação).
    effect(() => {
      const key = this.viewsKey();
      const store = this.store();
      untracked(() => {
        if (!key) {
          this.viewsData.set(EMPTY_VIEWS);
          return;
        }
        const startedEmpty = Object.keys(this.state()).length === 0 && this.activeView() === null;
        Promise.resolve(store.load(key)).then(
          (data) => {
            if (this.viewsKey() !== key) return;
            this.viewsData.set(data);
            const def = data.views.find((v) => v.id === data.defaultId);
            if (startedEmpty && def && Object.keys(this.state()).length === 0) this.applyView(def.id);
          },
          (err) => console.error('[dg-grid] Falha ao carregar visões', err),
        );
      });
    });

    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      clearTimeout(this.quickTimer);
      clearTimeout(this.copiedTimer);
    });

    afterNextRender(() => {
      const vp = this.viewport().nativeElement;
      const head = this.head().nativeElement;
      const ro = new ResizeObserver(() => {
        this.viewportHeight.set(vp.clientHeight);
        this.viewportWidth.set(vp.clientWidth);
        this.headHeight.set(head.offsetHeight);
        this.updateScrollShadow();
      });
      ro.observe(vp);
      this.viewportWidth.set(vp.clientWidth);
      ro.observe(head);
      destroyRef.onDestroy(() => ro.disconnect());
    });
  }

  // ---------- API pública ----------

  patchState(patch: Partial<GridState>): void {
    this.state.set({ ...this.state(), ...patch });
  }

  resetState(): void {
    this.state.set({});
  }

  toggleSort(field: string, multi = false): void {
    const current = this.s().sort;
    const existing = current.find((x) => x.field === field);
    const next: SortDir | null = !existing ? 'asc' : existing.dir === 'asc' ? 'desc' : null;
    let sort: SortItem[];
    if (multi) {
      if (!existing) sort = [...current, { field, dir: 'asc' }];
      else if (next) sort = current.map((x) => (x.field === field ? { field, dir: next } : x));
      else sort = current.filter((x) => x.field !== field);
    } else {
      sort = next ? [{ field, dir: next }] : [];
    }
    this.patchState({ sort });
  }

  /** Altera só a condição, mantendo a seleção de valores (usado pela linha de filtros). */
  setCondition(field: string, condition: FilterItem | null): void {
    const values = this.s().filters.find((f) => f.field === field)?.values;
    if (!values) return this.setFilter(field, condition);
    this.setFilter(field, { ...(condition ?? {}), field, values });
  }

  setFilter(field: string, item: FilterItem | null): void {
    const rest = this.s().filters.filter((f) => f.field !== field);
    this.patchState({ filters: item ? [...rest, item] : rest });
  }

  clearFilters(): void {
    this.patchState({ filters: [], quickFilter: '' });
  }

  addGroup(field: string, index = this.s().groupBy.length): void {
    const groupBy = [...this.s().groupBy];
    if (groupBy.includes(field)) return;
    groupBy.splice(index, 0, field);
    this.patchState({ groupBy });
  }

  removeGroup(field: string): void {
    this.patchState({ groupBy: this.s().groupBy.filter((f) => f !== field) });
  }

  toggleGroup(key: string): void {
    const set = new Set(this.s().toggledGroups);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    this.patchState({ toggledGroups: [...set] });
  }

  expandAll(expanded = true): void {
    this.patchState({ expandDefault: expanded, toggledGroups: [] });
  }

  setSort(field: string, dir: SortDir | null): void {
    this.patchState({ sort: dir ? [{ field, dir }] : this.s().sort.filter((x) => x.field !== field) });
  }

  /** Fixa a coluna à esquerda/direita, ou desafixa (null). */
  pinColumn(field: string, pin: ColumnPin | null): void {
    this.patchState({ pinned: { ...this.s().pinned, [field]: pin } });
  }

  // ---------- API de detalhe ----------

  /** Contexto estável por linha (o conteúdo do detalhe não é recriado ao rolar). */
  private readonly detailContexts = new WeakMap<object, DetailContext<T>>();
  private detailContext(row: T, index: number): DetailContext<T> {
    let ctx = this.detailContexts.get(row as object);
    if (!ctx) {
      ctx = { $implicit: row, index, close: () => this.collapseDetail(row) };
      this.detailContexts.set(row as object, ctx);
    }
    ctx.index = index;
    return ctx;
  }

  isDetailExpanded(row: T): boolean {
    return this.expandedDetails().has(this.idOf()(row));
  }

  expandDetail(row: T): void {
    this.setDetail(row, true);
  }

  collapseDetail(row: T): void {
    this.setDetail(row, false);
  }

  toggleDetail(row: T): void {
    this.setDetail(row, !this.isDetailExpanded(row));
  }

  collapseAllDetails(): void {
    this.expandedDetails.set(new Set());
  }

  private setDetail(row: T, expanded: boolean): void {
    const key = this.idOf()(row);
    if (this.expandedDetails().has(key) === expanded) return;
    const next = new Set(this.expandedDetails());
    if (expanded) next.add(key);
    else next.delete(key);
    this.expandedDetails.set(next);
    this.detailToggle.emit({ row, expanded });
  }

  // ---------- API de visões ----------

  get views(): readonly GridView[] {
    return this.viewsData().views;
  }

  /** Aplica uma visão salva (ou o padrão, com null). */
  applyView(id: string | null): void {
    const view = id ? this.viewsData().views.find((v) => v.id === id) : null;
    this.state.set(view ? structuredClone(view.state) : {});
    this.activeView.set(view?.id ?? null);
  }

  /** Salva o layout atual como uma nova visão e a ativa. */
  saveViewAs(name: string): GridView {
    const view: GridView = { id: newViewId(), name, state: toViewState(this.state()) };
    this.updateViews({ ...this.viewsData(), views: [...this.viewsData().views, view] });
    this.activeView.set(view.id);
    return view;
  }

  /** Grava o layout atual na visão ativa. */
  saveCurrentView(): void {
    const id = this.activeView();
    if (!id) return;
    const state = toViewState(this.state());
    this.updateViews({ ...this.viewsData(), views: this.viewsData().views.map((v) => (v.id === id ? { ...v, state } : v)) });
  }

  renameView(id: string, name: string): void {
    this.updateViews({ ...this.viewsData(), views: this.viewsData().views.map((v) => (v.id === id ? { ...v, name } : v)) });
  }

  /** Exclui a visão. Se era a ativa, o layout atual continua na tela (como "Padrão" alterado). */
  deleteView(id: string): void {
    const data = this.viewsData();
    this.updateViews({ views: data.views.filter((v) => v.id !== id), defaultId: data.defaultId === id ? null : data.defaultId });
    if (this.activeView() === id) this.activeView.set(null);
  }

  setDefaultView(id: string | null): void {
    this.updateViews({ ...this.viewsData(), defaultId: id });
  }

  private updateViews(data: GridViewsData): void {
    this.viewsData.set(data);
    this.viewsChange.emit(data);
    const key = this.viewsKey();
    if (!key) return;
    Promise.resolve(this.store().save(key, data)).catch((err) => console.error('[dg-grid] Falha ao salvar visões', err));
  }

  protected openViewMenu(event: MouseEvent): void {
    const pop = this.viewPop()?.nativeElement;
    if (!pop) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - 300 - 8));
    const top = rect.bottom + 4;
    this.viewMenu.set({ top, left, maxHeight: window.innerHeight - top - 8 });
  }

  protected onViewMenuToggle(event: ToggleEvent): void {
    if (event.newState === 'closed') this.viewMenu.set(null);
  }

  protected viewMenuAction(action: () => void, close = true): void {
    action();
    if (close) this.viewPop()?.nativeElement.hidePopover();
  }

  /** Volta ordem, larguras, visibilidade e fixação das colunas ao padrão. */
  resetColumns(): void {
    const { columnOrder: _o, widths: _w, hidden: _h, pinned: _p, ...rest } = this.state();
    this.state.set(rest);
  }

  /** Ajusta a largura da coluna ao conteúdo (cabeçalho + até 1000 linhas). */
  autoSizeColumn(field: string): void {
    const vc = this.viewColumns().find((c) => c.field === field);
    if (!vc) return;
    this.patchState({ widths: { ...this.s().widths, [field]: this.measureColumn(vc) } });
  }

  autoSizeAllColumns(): void {
    const widths = { ...this.s().widths };
    for (const vc of this.viewColumns()) widths[vc.field] = this.measureColumn(vc);
    this.patchState({ widths });
  }

  private measureCanvas?: CanvasRenderingContext2D | null;

  private measureColumn(vc: ViewColumn<T>): number {
    const vp = this.viewport().nativeElement;
    const ctx = (this.measureCanvas ??= document.createElement('canvas').getContext('2d'));
    const padding = 2 * (parseFloat(getComputedStyle(vp.closest('.dg-grid')!).getPropertyValue('--dg-cell-px')) || 10);
    const textWidth = (text: string, font: string) => {
      if (!ctx) return text.length * 8;
      ctx.font = font;
      return ctx.measureText(text).width;
    };

    // Cabeçalho: rótulo + ícones (ordenação, filtro, menu).
    const headCell = vp.querySelector<HTMLElement>('.dg-hcell:not(.dg-sel-cell)');
    const headFont = headCell ? getComputedStyle(headCell).font : '600 13px sans-serif';
    let max = textWidth(vc.label, headFont) + padding + 72;

    const index = this.viewColumns().indexOf(vc);
    const indent = index === 0 && this.s().groupBy.length ? 8 + this.s().groupBy.length * this.config.groupIndent : 0;

    if (vc.template) {
      // Template customizado: mede o que está renderizado na tela.
      const range = document.createRange();
      vp.querySelectorAll<HTMLElement>(`.dg-body .dg-cell[data-col="${index}"]`).forEach((cell) => {
        range.selectNodeContents(cell);
        max = Math.max(max, range.getBoundingClientRect().width + padding + indent);
      });
    } else {
      const bodyCell = vp.querySelector<HTMLElement>('.dg-body .dg-cell:not(.dg-sel-cell):not(.dg-group-cell)');
      const font = bodyCell ? getComputedStyle(bodyCell).font : getComputedStyle(vp).font;
      const format = this.format();
      const get = accessorOf(vc.col);
      const ds = this.ds();
      const n = Math.min(this.length(), 1000);
      for (let i = 0; i < n; i++) {
        const r = ds.rowAt(i);
        if (r?.kind !== 'data') continue;
        max = Math.max(max, textWidth(format(vc.col, get(r.data), r.data), font) + padding + indent);
      }
    }
    const min = vc.col.minWidth ?? this.config.minColumnWidth;
    return Math.round(Math.max(min, Math.min(600, max + 2)));
  }

  setColumnVisible(field: string, visible: boolean): void {
    const hidden = new Set(this.hiddenSet());
    if (visible) hidden.delete(field);
    else if (this.viewColumns().length > 1) hidden.add(field);
    this.patchState({ hidden: [...hidden] });
  }

  scrollToIndex(index: number): void {
    this.scrollToVirtual(this.offsetOf(index));
  }

  async exportCsv(filename = 'export.csv'): Promise<void> {
    const rows = await this.ds().exportRows?.();
    if (!rows) return;
    const cols = this.viewColumns();
    const format = this.format();
    const sep = this.config.csvSeparator;
    const esc = (v: string) => (/["\n\r]|[;,]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = [cols.map((c) => esc(c.label)).join(sep)];
    for (const row of rows) {
      lines.push(cols.map((c) => esc(format(c.col, accessorOf(c.col)(row), row))).join(sep));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ---------- Handlers do template ----------

  private scrollLeft = 0;

  /** Há conteúdo rolado por baixo das fixas? (liga a sombra na borda delas) */
  protected readonly scrollShadow = signal({ left: false, right: false });

  private updateScrollShadow(): void {
    const vp = this.viewport().nativeElement;
    const left = vp.scrollLeft > 0;
    const right = vp.scrollLeft + vp.clientWidth < vp.scrollWidth - 1;
    const cur = this.scrollShadow();
    if (cur.left !== left || cur.right !== right) this.scrollShadow.set({ left, right });
  }

  protected onScroll(): void {
    const vp = this.viewport().nativeElement;
    this.scrollTop.set(vp.scrollTop);
    this.updateScrollShadow();
    // Rolagem horizontal descola o menu de filtro da coluna: fecha.
    if (vp.scrollLeft !== this.scrollLeft) {
      this.scrollLeft = vp.scrollLeft;
      this.hScroll.set(vp.scrollLeft);
      if (this.filterMenu()) this.filterPop()?.nativeElement.hidePopover();
    }
  }

  protected onHeaderClick(vc: ViewColumn<T>, event: MouseEvent): void {
    if (!vc.sortable || Date.now() - this.lastDragEnd < 200) return;
    if ((event.target as HTMLElement).closest('.dg-resize')) return;
    this.toggleSort(vc.field, event.shiftKey || event.ctrlKey || event.metaKey);
  }

  protected onHeaderKey(vc: ViewColumn<T>, event: KeyboardEvent): void {
    if (!vc.sortable) return;
    event.preventDefault();
    this.toggleSort(vc.field, event.shiftKey);
  }

  protected onDragEnded(): void {
    this.lastDragEnd = Date.now();
  }

  protected onHeaderDrop(event: CdkDragDrop<unknown, unknown, string>): void {
    if (event.previousContainer !== event.container) {
      this.removeGroup(event.item.data); // chip arrastado de volta para o cabeçalho
      return;
    }
    if (event.previousIndex === event.currentIndex) return;
    const vc = this.viewColumns()[event.previousIndex];
    if (!vc?.reorderable) return;
    const cols = this.viewColumns();
    const visible = cols.map((c) => c.field);
    moveItemInArray(visible, event.previousIndex, event.currentIndex);
    // Mantém as colunas ocultas nas mesmas posições; só as visíveis trocam de lugar.
    const hidden = this.hiddenSet();
    let vi = 0;
    const columnOrder = this.orderedColumns().map((c) => (hidden.has(c.field) ? c.field : visible[vi++]));

    // Soltar dentro da área fixa (ou fora dela) adota a fixação daquela área.
    const others = cols.filter((c) => c.field !== vc.field);
    const nLeft = others.filter((c) => c.pin === 'left').length;
    const nCenter = others.filter((c) => !c.pin).length;
    const p = event.currentIndex;
    let pin: ColumnPin | null = vc.pin;
    if (p < nLeft) pin = 'left';
    else if (p > nLeft + nCenter) pin = 'right';
    else if (p > nLeft && p < nLeft + nCenter) pin = null;
    else if (p === nLeft && vc.pin === 'right') pin = null;
    else if (p === nLeft + nCenter && vc.pin === 'left') pin = null;

    this.patchState(pin === vc.pin ? { columnOrder } : { columnOrder, pinned: { ...this.s().pinned, [vc.field]: pin } });
  }

  protected onGroupDrop(event: CdkDragDrop<unknown, unknown, string>): void {
    if (event.previousContainer === event.container) {
      const groupBy = [...this.s().groupBy];
      moveItemInArray(groupBy, event.previousIndex, event.currentIndex);
      this.patchState({ groupBy });
    } else {
      // Coluna composta: agrupa pela próxima parte livre (Categoria, depois Subcategoria...).
      const col = this.colMap().get(event.item.data);
      const field = col ? nextGroupField(col, this.fieldMap(), this.s().groupBy) : event.item.data;
      if (field) this.addGroup(field, event.currentIndex);
    }
  }

  protected readonly canEnterGroupPanel = (drag: CdkDrag<string>): boolean => {
    const col = this.colMap().get(drag.data);
    return !!col && !!nextGroupField(col, this.fieldMap(), this.s().groupBy);
  };

  protected startResize(event: PointerEvent, vc: ViewColumn<T>): void {
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startWidth = vc.width;
    const min = vc.col.minWidth ?? this.config.minColumnWidth;
    const move = (e: PointerEvent) => {
      const width = Math.max(min, Math.round(startWidth + e.clientX - startX));
      this.patchState({ widths: { ...this.s().widths, [vc.field]: width } });
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      this.lastDragEnd = Date.now();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }

  protected openFilterMenu(vc: ViewColumn<T>, event: MouseEvent): void {
    event.stopPropagation();
    const pop = this.filterPop()?.nativeElement;
    if (!pop) return;
    // O clique no próprio botão já fechou o menu (light dismiss): não reabre.
    if (this.lastMenuClose.field === vc.field && Date.now() - this.lastMenuClose.at < 300) return;
    const cell = (event.currentTarget as HTMLElement).closest('.dg-hcell')!.getBoundingClientRect();
    const width = 300;
    const left = Math.max(8, Math.min(cell.left, window.innerWidth - width - 8));
    // Cabe abaixo da coluna? Se sobrar pouco espaço, sobe o popup (ele rola por dentro).
    let top = cell.bottom + 2;
    const minHeight = Math.min(360, window.innerHeight - 16);
    if (window.innerHeight - top - 8 < minHeight) top = Math.max(8, window.innerHeight - 8 - minHeight);
    this.filterTab.set(null);
    this.filterMenu.set({ field: vc.field, top, left, maxHeight: Math.min(560, window.innerHeight - top - 8) });
    if (!pop.matches(':popover-open')) pop.showPopover();
  }

  protected onFilterPopToggle(event: ToggleEvent): void {
    if (event.newState === 'closed') {
      this.lastMenuClose = { field: this.filterMenu()?.field ?? '', at: Date.now() };
      this.filterMenu.set(null);
    }
  }

  protected openColumnMenu(vc: ViewColumn<T>, event: MouseEvent, atPointer = false): void {
    event.preventDefault();
    event.stopPropagation();
    const pop = this.columnPop()?.nativeElement;
    if (!pop || !vc.menu) return;
    if (!atPointer && this.lastColumnMenuClose.field === vc.field && Date.now() - this.lastColumnMenuClose.at < 300) return;
    const width = 240;
    let left: number;
    let top: number;
    if (atPointer) {
      left = event.clientX;
      top = event.clientY;
    } else {
      const btn = (event.currentTarget as HTMLElement).getBoundingClientRect();
      left = btn.right - width;
      top = btn.bottom + 2;
    }
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    top = Math.max(8, Math.min(top, window.innerHeight - 420));
    this.filterPop()?.nativeElement.hidePopover?.();
    this.columnMenu.set({ field: vc.field, top, left, maxHeight: window.innerHeight - top - 8 });
    if (!pop.matches(':popover-open')) pop.showPopover();
    afterNextRender(() => pop.querySelector<HTMLElement>('.dg-menu-btn:not(:disabled)')?.focus(), { injector: this.injector });
  }

  protected onColumnMenuToggle(event: ToggleEvent): void {
    if (event.newState === 'closed') {
      this.lastColumnMenuClose = { field: this.columnMenu()?.field ?? '', at: Date.now() };
      this.columnMenu.set(null);
    }
  }

  /** Executa a ação do menu e o fecha. */
  protected menuAction(action: () => void): void {
    action();
    this.columnPop()?.nativeElement.hidePopover();
    this.focusGrid();
  }

  /** Setas ↑↓ navegam pelos itens do menu. */
  protected onMenuKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.dg-menu-btn:not(:disabled)')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  }

  protected applyFilterMenu(field: string, item: FilterItem | null): void {
    this.setFilter(field, item);
    this.filterPop()?.nativeElement.hidePopover();
  }

  /** Carrega os valores distintos da coluna e formata os rótulos. */
  protected valuesLoader(vc: Pick<ViewColumn<T>, 'field' | 'col'>): (() => Promise<FilterMenuValue[]>) | undefined {
    const ds = this.ds();
    if (!ds.distinctValues) return undefined;
    const format = this.format();
    const blank = this.t().blank;
    return async () => {
      const list = await ds.distinctValues!(vc.field);
      return list.map((v) => ({
        ...v,
        label: v.label ?? (v.key === '' ? blank : format(vc.col, v.value !== undefined ? v.value : v.key) || blank),
      }));
    };
  }

  protected onQuickFilter(value: string): void {
    clearTimeout(this.quickTimer);
    this.quickTimer = setTimeout(() => this.patchState({ quickFilter: value }), 200);
  }

  protected positionMenu(event: MouseEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.menuPos.set({ top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
  }

  protected groupLabel(group: GroupRow): string {
    const col = this.fieldMap().get(group.field);
    if (!col) return String(group.value ?? '');
    return this.format()(col, group.value) || this.t().blank;
  }

  protected groupHeader(group: GroupRow): string {
    return this.labelOf(group.field);
  }

  protected formatAggregate(vc: ViewColumn<T>, value: unknown): string {
    if (value === undefined || value === null) return '';
    if (vc.col.aggregate === 'count' || (typeof value === 'number' && vc.col.type !== 'number' && !vc.col.formatter)) {
      return typeof value === 'number' ? value.toLocaleString(this.config.locale) : String(value);
    }
    return this.format()(vc.col, value);
  }

  // ---------- Teclado e área de transferência ----------

  /** Move a célula ativa (e rola até ela). */
  setActiveCell(row: number, col: number): void {
    const len = this.length();
    const cols = this.viewColumns().length;
    if (!len || !cols) return;
    row = Math.max(0, Math.min(len - 1, row));
    col = Math.max(0, Math.min(cols - 1, col));
    this.activeCellRaw.set({ row, col });
    this.scrollCellIntoView(row, col);
  }

  focusGrid(): void {
    this.viewport().nativeElement.focus({ preventScroll: true });
  }

  private scrollCellIntoView(row: number, col: number): void {
    const vp = this.viewport().nativeElement;
    const rh = this.rowHeight();
    const top = this.offsetOf(row);
    const view = this.virtualTop();
    const visible = this.scrollGeometry().visible;
    if (top < view) this.scrollToVirtual(top);
    else if (top + rh > view + visible) this.scrollToVirtual(top + rh - visible, 'end');

    if (!this.cellMode() || this.ds().rowAt(row)?.kind === 'group') return;
    const cols = this.viewColumns();
    if (cols[col].pin) return; // fixas estão sempre visíveis
    let x = this.leadWidth();
    for (let i = 0; i < col; i++) x += cols[i].width;
    const w = cols[col].width;
    const pinned = this.pinnedWidths();
    // Área livre visível = entre as fixas da esquerda e as da direita.
    if (x - pinned.left < vp.scrollLeft) vp.scrollLeft = x - pinned.left;
    else if (x + w > vp.scrollLeft + vp.clientWidth - pinned.right) vp.scrollLeft = x + w - vp.clientWidth + pinned.right;
  }

  /** Momento do último clique no grid (o foco via mouse não deve "marcar" a 1ª linha antes do clique). */
  private lastPointerDown = -Infinity;

  protected onViewportPointerDown(event: PointerEvent): void {
    this.lastPointerDown = event.timeStamp;
  }

  protected onViewportFocus(event: FocusEvent): void {
    this.hasFocus.set(true);
    if (event.timeStamp - this.lastPointerDown < 100) return;
    if (!this.activeCellRaw() && this.length()) this.activeCellRaw.set({ row: 0, col: 0 });
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const vp = this.viewport().nativeElement;
    if (event.target !== vp) return; // teclas digitadas em inputs do cabeçalho, menus etc.
    const len = this.length();
    if (!len) return;

    const ctrl = event.ctrlKey || event.metaKey;
    const cellMode = this.cellMode();
    const current = this.activeCell() ?? { row: 0, col: 0 };
    const row = this.ds().rowAt(current.row);
    const group = row?.kind === 'group' ? row : null;
    const data = row?.kind === 'data' ? row.data : null;
    const page = Math.max(1, Math.floor((vp.clientHeight - this.headHeight()) / this.rowHeight()) - 1);
    const lastCol = this.viewColumns().length - 1;
    let next = { ...current };
    let vertical = false;

    const enterCellMode = (col: number) => {
      if (data === null) return false;
      this.cellMode.set(true);
      next.col = col;
      return true;
    };

    const printable = event.key.length === 1 && !ctrl && !event.altKey;
    // Edição aberta mas o campo ainda não recebeu o foco (digitação rápida): as teclas vão para ela.
    const session = this.editSession();
    if (session) {
      const field = this.viewColumns()[current.col]?.field;
      const cell = session.cells.get(field) ?? session.cells.values().next().value;
      if (cell && (event.key === 'Enter' || event.key === 'Tab' || event.key === 'Escape')) {
        this.onEditorKeydown(event, cell);
        return;
      }
      if (printable) {
        if (this.startEdit(current.row, current.col, event.key)) event.preventDefault();
        return;
      }
    }
    // Começar a digitar numa célula editável abre o editor com o caractere
    // (antes dos atalhos: "c", "a" e "z" sem Ctrl são só letras).
    if (printable && event.key !== ' ' && cellMode && data !== null && this.startEdit(current.row, current.col, event.key)) {
      event.preventDefault();
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        next.row++;
        vertical = true;
        break;
      case 'ArrowUp':
        next.row--;
        vertical = true;
        break;
      case 'PageDown':
        next.row += page;
        vertical = true;
        break;
      case 'PageUp':
        next.row -= page;
        vertical = true;
        break;
      case 'ArrowRight':
        if (group) {
          if (!group.expanded) this.toggleGroup(group.key);
          event.preventDefault();
          return;
        }
        // Modo linha: → abre o detalhe (se houver); depois entra no modo célula.
        if (!cellMode && data !== null && this.detailDef() && (this.hasDetail()?.(data) ?? true) && !this.isDetailExpanded(data)) {
          event.preventDefault();
          this.expandDetail(data);
          return;
        }
        if (!cellMode) enterCellMode(current.col);
        else next.col++;
        break;
      case 'ArrowLeft':
        if (group) {
          if (group.expanded) this.toggleGroup(group.key);
          event.preventDefault();
          return;
        }
        if (!cellMode) {
          // Modo linha: ← fecha o detalhe.
          if (data !== null && this.isDetailExpanded(data)) {
            event.preventDefault();
            this.collapseDetail(data);
          }
          return;
        }
        next.col--;
        break;
      case 'Home':
        if (ctrl) {
          next.row = 0;
          vertical = true;
        } else if (!enterCellMode(0)) return;
        break;
      case 'End':
        if (ctrl) {
          next.row = len - 1;
          vertical = true;
        } else if (!enterCellMode(lastCol)) return;
        break;
      case 'F2':
        if (data !== null && this.startEdit(current.row, current.col)) {
          event.preventDefault();
          return;
        }
        if (!cellMode && !enterCellMode(current.col)) return;
        break;
      case 'Delete':
      case 'Backspace':
        if (!cellMode || data === null) return;
        event.preventDefault();
        if (event.key === 'Backspace') this.startEdit(current.row, current.col, '');
        else this.clearCell(current.row, current.col);
        return;
      case 'z':
      case 'Z':
        if (!ctrl || event.shiftKey) return;
        event.preventDefault();
        this.undo();
        return;
      case ' ':
        event.preventDefault();
        // Coluna sim/não editável, no modo célula: Espaço alterna o valor.
        if (cellMode && data !== null && editorKindOf(this.viewColumns()[current.col].col) === 'checkbox') {
          if (this.startEdit(current.row, current.col)) return;
        }
        if (group) this.toggleGroup(group.key);
        else if (data !== null && this.selectionMode() !== 'none') {
          this.toggleSelected(data);
          this.selectionAnchor = current.row;
        }
        return;
      case 'Enter':
        event.preventDefault();
        if ((cellMode || this.editMode() === 'row') && data !== null && this.startEdit(current.row, current.col)) return;
        if (group) this.toggleGroup(group.key);
        else if (data !== null) this.rowActivate.emit({ row: data, index: current.row, event });
        return;
      case 'a':
      case 'A':
        if (ctrl && this.selectionMode() === 'multiple') {
          event.preventDefault();
          this.cellMode.set(false);
          this.selectAll();
        }
        return;
      case 'c':
      case 'C':
        if (ctrl) {
          // O evento 'copy' (onCopy) normalmente cuida disso; se o navegador não o disparar, usa a API.
          this.copyHandled = false;
          setTimeout(() => {
            if (!this.copyHandled) void this.copyToClipboard();
          });
        }
        return;
      case 'Escape':
        // 1º Esc: sai do modo célula. 2º Esc: limpa a seleção.
        if (cellMode) {
          event.preventDefault();
          this.cellMode.set(false);
        } else if (this.selection().length) {
          event.preventDefault();
          this.clearSelection();
        }
        return;
      default:
        return;
    }

    event.preventDefault();
    next = { row: Math.max(0, Math.min(len - 1, next.row)), col: Math.max(0, Math.min(lastCol, next.col)) };
    this.setActiveCell(next.row, next.col);

    // Modo célula: o cursor anda livre, sem mexer na seleção.
    if (!vertical || this.cellMode()) return;

    // Modo linha: a seleção acompanha o cursor (Shift estende, Ctrl só move).
    const mode = this.selectionMode();
    if (event.shiftKey && mode === 'multiple') {
      this.selectionAnchor ??= current.row;
      this.selectRange(next.row, false);
      return;
    }
    this.selectionAnchor = next.row;
    const target = this.ds().rowAt(next.row);
    if (!ctrl && mode !== 'none' && this.selectOnRowClick() && target?.kind === 'data') {
      this.selection.set([target.data]);
    }
  }

  protected onCopy(event: ClipboardEvent): void {
    // Cópia dentro do editor, ou já tratada por um grid aninhado (no painel de detalhe).
    if (this.editSession() || event.defaultPrevented || this.fromNestedGrid(event)) return;
    // Texto selecionado com o mouse dentro de uma célula: deixa a cópia nativa.
    const sel = document.getSelection();
    if (sel && !sel.isCollapsed && sel.toString()) return;
    const result = this.buildCopyText();
    if (!result || !event.clipboardData) return;
    event.clipboardData.setData('text/plain', result.text);
    event.preventDefault();
    this.copyHandled = true;
    this.afterCopy(result);
  }

  /** Copia a seleção (ou a célula ativa) como texto separado por tabulações, pronto para colar no Excel. */
  async copyToClipboard(withHeaders = this.copyWithHeaders()): Promise<boolean> {
    const result = this.buildCopyText(withHeaders);
    if (!result) return false;
    try {
      await navigator.clipboard.writeText(result.text);
      this.afterCopy(result);
      return true;
    } catch {
      return false;
    }
  }

  private afterCopy(result: CopyResult): void {
    this.copied.emit(result);
    this.flash(result.kind === 'cell' ? this.t().cellCopied : this.t().copied(result.rows));
  }

  /** Mensagem passageira no rodapé. */
  private flash(message: string): void {
    this.copiedMessage.set(message);
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copiedMessage.set(''), 2500);
  }

  // ---------- Edição ----------

  /**
   * A coluna pode ser editada nesta linha? Sem `editable` na coluna, vale o `editable` do grid
   * (colunas calculadas por `valueGetter`, sem `valueSetter`, ficam de fora). No modo grid, só
   * enquanto o grid estiver em edição.
   */
  canEdit(column: ColumnDef<T>, row: T): boolean {
    if (this.editMode() === 'grid' && !this.editing()) return false;
    const e = column.editable ?? (this.editable() && !(column.valueGetter && !column.valueSetter));
    return typeof e === 'function' ? e(row) : !!e;
  }

  /** Valor exibido: no modo grid, com as alterações pendentes aplicadas. */
  private currentValue(column: ColumnDef<T>, row: T): unknown {
    const p = this.pending().get(row)?.get(column.field);
    return p ? p.newValue : accessorOf(column)(row);
  }

  private buildEditCell(vc: ViewColumn<T>, col: number, data: T): EditCell<T> {
    const column = vc.col;
    const kind = editorKindOf(column);
    const value = this.currentValue(column, data);
    const options = kind === 'select' ? optionsOf(column, data) : [];
    const initial = kind === 'checkbox' ? String(!!value) : toEditText(kind, value, this.config.locale, options);
    const cell: EditCell<T> = {
      col,
      field: vc.field,
      column,
      kind,
      options,
      initial,
      value,
      custom: vc.editorTemplate,
      ctx: null,
      draft: vc.editorTemplate ? value : initial,
    };
    if (vc.editorTemplate) {
      cell.ctx = {
        $implicit: value,
        row: data,
        column,
        setValue: (v) => (cell.draft = v),
        commit: () => this.commitEdit(null),
        cancel: () => this.cancelEdit(),
      };
    }
    return cell;
  }

  /**
   * Abre a edição na célula (linha/coluna visíveis). No modo `row`, abre a linha inteira.
   * `typed` substitui o valor pelo que foi digitado. No modo célula, sim/não alterna direto.
   * Retorna false se não há o que editar.
   */
  startEdit(row: number, col: number, typed?: string): boolean {
    const cols = this.viewColumns();
    const vc = cols[col];
    const r = this.ds().rowAt(row);
    if (!vc || r?.kind !== 'data') return false;
    const data = r.data;
    const rowMode = this.editMode() === 'row';
    const rowCols = rowMode ? cols.map((c, i) => ({ c, i })).filter(({ c }) => this.canEdit(c.col, data)) : [];
    if (rowMode ? !rowCols.length : !this.canEdit(vc.col, data)) return false;

    const current = this.editSession();
    if (current) {
      if (current.row === row && current.cells.has(vc.field)) {
        // Teclas que chegaram antes do campo receber o foco (digitação rápida): não se perdem.
        const cell = current.cells.get(vc.field)!;
        const appendable = typed !== undefined && !cell.custom && (cell.kind === 'text' || cell.kind === 'number');
        if (appendable) {
          cell.draft = cell.initial = String(cell.draft ?? '') + typed;
          const wrap = [...this.viewport().nativeElement.querySelectorAll<HTMLElement>('.dg-editor-wrap')].find((w) => w.dataset['field'] === vc.field);
          const input = wrap?.querySelector('input');
          if (input) input.value = cell.draft as string;
        }
        this.focusEditor(vc.field, appendable);
        return true;
      }
      // A edição atual tem erro: continua nela.
      if (!this.commitEdit(null, false)) return true;
    }
    this.cellMode.set(true);
    this.setActiveCell(row, col);

    if (!rowMode && editorKindOf(vc.col) === 'checkbox' && !vc.editorTemplate) {
      const oldValue = this.currentValue(vc.col, data);
      const newValue = !oldValue;
      const error = validateValue(vc.col, newValue, data);
      if (error) this.flash(this.errorText(error));
      else this.commitChanges([{ row: data, column: vc.col, oldValue, newValue }], 'edit');
      return true;
    }

    const cells = new Map<string, EditCell<T>>();
    if (rowMode) for (const { c, i } of rowCols) cells.set(c.field, this.buildEditCell(c, i, data));
    else cells.set(vc.field, this.buildEditCell(vc, col, data));
    const focusField = cells.has(vc.field) ? vc.field : rowCols[0].c.field;
    const focusCell = cells.get(focusField)!;
    const replace =
      typed !== undefined && focusField === vc.field && !focusCell.custom && (focusCell.kind === 'text' || focusCell.kind === 'number');
    if (replace) focusCell.initial = focusCell.draft = typed;
    this.editErrors.set({});
    this.editSession.set({ row, data, mode: rowMode ? 'row' : 'cell', cells });
    this.focusEditor(focusField, replace);
    return true;
  }

  private focusEditor(field: string, caretAtEnd = false): void {
    afterNextRender(
      () => {
        const vp = this.viewport().nativeElement;
        const wrap = [...vp.querySelectorAll<HTMLElement>('.dg-editor-wrap')].find((w) => w.dataset['field'] === field);
        const el = wrap?.querySelector<HTMLElement>('input, select, textarea, button, [tabindex]');
        el?.focus();
        if (el instanceof HTMLInputElement && el.type === 'text') {
          if (caretAtEnd) el.setSelectionRange(el.value.length, el.value.length);
          else el.select();
        }
      },
      { injector: this.injector },
    );
  }

  /**
   * Valida e grava a edição em andamento (célula ou linha). Com erro, mostra as mensagens e mantém
   * a edição aberta (retorna false). `move`: para onde o cursor vai depois.
   */
  commitEdit(move: 'down' | 'up' | 'next' | 'prev' | null = null, refocus = true): boolean {
    const s = this.editSession();
    if (!s) return true;
    const values: Record<string, unknown> = {};
    const errors: Record<string, string> = {};
    for (const cell of s.cells.values()) {
      let value: unknown;
      if (cell.custom) value = cell.draft;
      else if (cell.kind === 'checkbox') value = cell.draft === true || cell.draft === 'true';
      else {
        const parsed = parseEditText(cell.kind, String(cell.draft ?? ''), this.config.locale, cell.options, cell.value, true);
        if (!parsed.ok) {
          errors[cell.field] = this.errorText(parsed.error);
          continue;
        }
        value = parsed.value;
      }
      const error = validateValue(cell.column, value, s.data);
      if (error) errors[cell.field] = this.errorText(error);
      else values[cell.field] = value;
    }
    if (!Object.keys(errors).length && s.mode === 'row') {
      const rowError = this.validateRow()?.(values, s.data);
      if (typeof rowError === 'string' && rowError) errors[ROW_ERROR] = rowError;
      else if (rowError && typeof rowError === 'object') Object.assign(errors, rowError);
    }
    if (Object.keys(errors).length) {
      this.editErrors.set(errors);
      const firstInvalid = [...s.cells.keys()].find((f) => errors[f]);
      if (firstInvalid && refocus) this.focusEditor(firstInvalid);
      return false;
    }

    const changes: CellChange<T>[] = [...s.cells.values()]
      .filter((c) => !sameValue(values[c.field], c.value))
      .map((c) => ({ row: s.data, column: c.column, oldValue: c.value, newValue: values[c.field] }));
    this.editSession.set(null);
    this.editErrors.set({});
    if (changes.length) {
      const events = this.commitChanges(changes, 'edit');
      if (s.mode === 'row' && events) this.rowEdit.emit({ row: s.data, changes: events });
    }
    if (refocus) this.focusGrid();
    const col = s.mode === 'cell' ? [...s.cells.values()][0].col : (this.activeCell()?.col ?? 0);
    if (move) this.moveAfterEdit(s.row, col, s.mode === 'row' && (move === 'next' || move === 'prev') ? 'down' : move);
    return true;
  }

  cancelEdit(refocus = true): void {
    if (!this.editSession()) return;
    this.editSession.set(null);
    this.editErrors.set({});
    if (refocus) this.focusGrid();
  }

  /** Desfaz a última alteração (uma colagem ou linha inteira volta de uma vez). */
  undo(): boolean {
    if (this.editMode() === 'grid') return this.editing() ? this.undoPending() : false;
    const changes = this.undoStack.pop();
    if (!changes) return false;
    const reverted = changes.map((c) => ({ ...c, oldValue: c.newValue, newValue: c.oldValue })).reverse();
    this.applyChanges(reverted, 'undo');
    this.flash(this.t().undone(changes.length));
    return true;
  }

  // ---------- Modo grid: alterações pendentes ----------

  /** Entra no modo de edição do grid inteiro (modo `grid`). */
  startEditing(): void {
    this.editing.set(true);
    this.focusGrid();
  }

  /** Grava todas as alterações pendentes nas linhas e emite `(editsSave)`. */
  saveEdits(): boolean {
    if (this.editSession() && !this.commitEdit(null)) return false;
    const changes = [...this.pending().values()].flatMap((fields) => [...fields.values()]);
    const events = changes.length ? this.applyChanges(changes, 'edit') : [];
    this.clearPending();
    this.editing.set(false);
    if (events.length) {
      this.editsSave.emit(events);
      this.flash(this.t().editsSaved(events.length));
    }
    return true;
  }

  /** Descarta as alterações pendentes e sai do modo de edição. */
  discardEdits(): void {
    this.cancelEdit();
    this.clearPending();
    this.editing.set(false);
  }

  private clearPending(): void {
    if (this.pending().size) this.pending.set(new Map());
    this.pendingUndo = [];
  }

  private addPending(changes: CellChange<T>[]): void {
    const next = new Map(this.pending());
    const undo: PendingUndo<T>[] = [];
    for (const c of changes) {
      const fields = new Map(next.get(c.row) ?? []);
      const prev = fields.get(c.column.field);
      undo.push({ row: c.row, field: c.column.field, prev });
      const original = prev ? prev.oldValue : c.oldValue;
      if (sameValue(original, c.newValue)) fields.delete(c.column.field);
      else fields.set(c.column.field, { row: c.row, column: c.column, oldValue: original, newValue: c.newValue });
      if (fields.size) next.set(c.row, fields);
      else next.delete(c.row);
    }
    this.pending.set(next);
    this.pendingUndo.push(undo);
    if (this.pendingUndo.length > 100) this.pendingUndo.shift();
  }

  private undoPending(): boolean {
    const undo = this.pendingUndo.pop();
    if (!undo) return false;
    const next = new Map(this.pending());
    for (const u of [...undo].reverse()) {
      const fields = new Map(next.get(u.row) ?? []);
      if (u.prev) fields.set(u.field, u.prev);
      else fields.delete(u.field);
      if (fields.size) next.set(u.row, fields);
      else next.delete(u.row);
    }
    this.pending.set(next);
    this.flash(this.t().undone(undo.length));
    return true;
  }

  /** Modo grid: vira pendência. Demais modos: grava na linha. */
  private commitChanges(changes: CellChange<T>[], source: CellEditEvent['source']): CellEditEvent<T>[] | null {
    if (!changes.length) return null;
    if (this.editMode() === 'grid') {
      this.addPending(changes);
      return null;
    }
    return this.applyChanges(changes, source);
  }

  private errorText(error: EditError): string {
    return typeof error === 'object' ? error.message : this.t()[error];
  }

  private clearCell(row: number, col: number): void {
    const vc = this.viewColumns()[col];
    const r = this.ds().rowAt(row);
    if (!vc || r?.kind !== 'data' || !this.canEdit(vc.col, r.data)) return;
    const kind = editorKindOf(vc.col);
    if (kind === 'checkbox') return;
    const oldValue = this.currentValue(vc.col, r.data);
    const newValue = kind === 'text' ? '' : null;
    const error = validateValue(vc.col, newValue, r.data);
    if (error) {
      this.flash(this.errorText(error));
      return;
    }
    if (!sameValue(oldValue, newValue)) this.commitChanges([{ row: r.data, column: vc.col, oldValue, newValue }], 'clear');
  }

  private moveAfterEdit(row: number, col: number, move: 'down' | 'up' | 'next' | 'prev'): void {
    if (move === 'down' || move === 'up') {
      this.setActiveCell(row + (move === 'down' ? 1 : -1), col);
      return;
    }
    // Tab: próxima célula editável (na linha, depois nas seguintes), já abrindo o editor.
    const cols = this.viewColumns();
    const step = move === 'next' ? 1 : -1;
    const len = this.length();
    let r = row;
    let c = col + step;
    for (let guard = 0; guard < 200 && r >= 0 && r < len; guard++) {
      const rowData = this.ds().rowAt(r);
      if (rowData?.kind === 'data') {
        for (; c >= 0 && c < cols.length; c += step) {
          if (this.canEdit(cols[c].col, rowData.data) && editorKindOf(cols[c].col) !== 'checkbox') {
            this.startEdit(r, c);
            return;
          }
        }
      }
      r += step;
      c = step > 0 ? 0 : cols.length - 1;
    }
    this.setActiveCell(row, col);
  }

  private applyChanges(changes: CellChange<T>[], source: CellEditEvent['source']): CellEditEvent<T>[] {
    if (!changes.length) return [];
    if (this.applyEdits()) for (const c of changes) setterOf(c.column)(c.row, c.newValue);
    this.refreshRows();
    if (source !== 'undo') {
      this.undoStack.push(changes);
      if (this.undoStack.length > 100) this.undoStack.shift();
    }
    const events = changes.map(
      (c): CellEditEvent<T> => ({
        row: c.row,
        field: c.column.field,
        column: c.column,
        oldValue: c.oldValue,
        newValue: c.newValue,
        source,
        revert: () => {
          setterOf(c.column)(c.row, c.oldValue);
          this.refreshRows();
        },
      }),
    );
    for (const e of events) this.cellEdit.emit(e);
    return events;
  }

  /** Avisa o grid de que linhas foram alteradas no lugar (fora do editor, por exemplo). */
  refreshRows(): void {
    this.ds().invalidate?.();
    this.dataVersion.update((v) => v + 1);
  }

  protected setDraft(cell: EditCell<T>, value: unknown): void {
    cell.draft = value;
    const errors = this.editErrors();
    if (errors[cell.field] || errors[ROW_ERROR]) {
      const { [cell.field]: _f, [ROW_ERROR]: _r, ...rest } = errors;
      this.editErrors.set(rest);
    }
  }

  protected onEditorKeydown(event: KeyboardEvent, cell: EditCell<T>): void {
    if (event.isComposing) return;
    const s = this.editSession();
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        this.cancelEdit();
        break;
      case 'Enter':
        event.preventDefault();
        this.commitEdit(event.shiftKey ? 'up' : 'down');
        break;
      case 'Tab': {
        event.preventDefault();
        if (s?.mode === 'row') {
          // Modo linha: Tab circula entre os campos da linha.
          const fields = [...s.cells.keys()];
          const i = fields.indexOf(cell.field);
          const next = fields[(i + (event.shiftKey ? -1 : 1) + fields.length) % fields.length];
          this.focusEditor(next);
        } else this.commitEdit(event.shiftKey ? 'prev' : 'next');
        break;
      }
    }
  }

  /**
   * Foco saiu da edição. Célula: grava (inválido é descartado). Linha: tenta gravar; com erro,
   * a linha continua aberta mostrando as mensagens.
   */
  protected onEditorFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
    if (next && this.viewport().nativeElement.contains(next) && next.closest('.dg-editor-wrap, .dg-row-actions')) return;
    const s = this.editSession();
    if (!s) return;
    if (!this.commitEdit(null, false) && s.mode === 'cell') this.cancelEdit(false);
  }

  /** O evento veio de dentro de outro grid (painel de detalhe)? */
  private fromNestedGrid(event: Event): boolean {
    const target = event.target instanceof Element ? event.target : null;
    const owner = target?.closest('.dg-viewport');
    return !!owner && owner !== this.viewport().nativeElement;
  }

  /** Ctrl+V: cola texto do Excel/Sheets (TSV) a partir da célula ativa. */
  protected onPaste(event: ClipboardEvent): void {
    if (this.editSession() || event.target !== this.viewport().nativeElement) return;
    const text = event.clipboardData?.getData('text/plain');
    const a = this.activeCell();
    if (!text || !a) return;
    const lines = parseTsv(text);
    const cols = this.viewColumns();
    if (!lines.length || !cols.some((c) => c.editable)) return;
    if (this.editMode() === 'grid' && !this.editing()) return;
    event.preventDefault();

    const startCol = this.cellMode() ? a.col : 0;
    const format = this.format();
    const locale = this.config.locale;
    const changes: CellChange<T>[] = [];
    let skipped = 0;
    let r = a.row;
    for (const line of lines) {
      let row = this.ds().rowAt(r);
      while (row && row.kind !== 'data') row = this.ds().rowAt(++r);
      if (!row || row.kind !== 'data') break;
      const data = row.data;
      line.forEach((txt, j) => {
        const vc = cols[startCol + j];
        if (!vc) return;
        const oldValue = this.currentValue(vc.col, data);
        if (!this.canEdit(vc.col, data)) {
          // Colar a própria linha copiada não conta células iguais como "ignoradas".
          if (txt !== format(vc.col, oldValue, data)) skipped++;
          return;
        }
        const kind = editorKindOf(vc.col);
        const parsed = parseEditText(kind, txt, locale, kind === 'select' ? optionsOf(vc.col, data) : [], oldValue);
        if (!parsed.ok || validateValue(vc.col, parsed.value, data)) {
          skipped++;
          return;
        }
        if (!sameValue(oldValue, parsed.value)) changes.push({ row: data, column: vc.col, oldValue, newValue: parsed.value });
      });
      r++;
    }
    this.commitChanges(changes, 'paste');
    this.flash(this.t().cellsPasted(changes.length, skipped));
  }

  /**
   * Modo célula: o texto da célula ativa.
   * Modo linha: as linhas selecionadas (ou a linha ativa, se não houver seleção).
   */
  private buildCopyText(withHeaders = this.copyWithHeaders()): CopyResult | null {
    const cols = this.viewColumns();
    const format = this.format();
    const clean = (v: string) => v.replace(/[\t\r\n]+/g, ' ');
    const cellText = (vc: ViewColumn<T>, row: T) => clean(format(vc.col, this.currentValue(vc.col, row), row));

    const a = this.activeCell();
    const activeRow = a ? this.ds().rowAt(a.row) : undefined;
    const activeData = activeRow?.kind === 'data' ? activeRow.data : null;

    if (this.cellMode()) {
      if (!a || activeData === null) return null;
      return { kind: 'cell', text: cellText(cols[a.col], activeData), rows: 1 };
    }

    const selected = this.selection();
    let rows: readonly T[];
    if (selected.length) {
      // Mantém a ordem em que as linhas aparecem no grid (não a ordem dos cliques).
      const idOf = this.idOf();
      const all = this.ds().exportRows?.();
      rows = selected;
      if (Array.isArray(all)) {
        const keys = this.selectedKeys();
        const inView = (all as readonly T[]).filter((r) => keys.has(idOf(r)));
        const seen = new Set(inView.map(idOf));
        rows = [...inView, ...selected.filter((r) => !seen.has(idOf(r)))];
      }
    } else if (activeData !== null) {
      rows = [activeData];
    } else {
      return null;
    }
    const lines = rows.map((row) => cols.map((vc) => cellText(vc, row)).join('\t'));
    if (withHeaders) lines.unshift(cols.map((c) => clean(c.label)).join('\t'));
    return { kind: 'rows', text: lines.join('\r\n'), rows: rows.length };
  }

  protected onGroupClick(row: VisibleRow<T>, key: string): void {
    this.cellMode.set(false);
    this.activeCellRaw.set({ row: row.index, col: this.activeCell()?.col ?? 0 });
    this.toggleGroup(key);
    this.focusGrid();
  }

  protected onRowDblClick(row: VisibleRow<T>, event: MouseEvent): void {
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-col]');
    if (row.data !== null && cell && this.startEdit(row.index, Number(cell.dataset['col']))) return;
    if (row.data !== null) this.rowActivate.emit({ row: row.data, index: row.index, event });
  }

  // ---------- API de seleção ----------

  isSelected(row: T): boolean {
    return this.selectedKeys().has(this.idOf()(row));
  }

  setSelected(row: T, selected: boolean): void {
    if (this.selectionMode() === 'none' || this.isSelected(row) === selected) return;
    if (this.selectionMode() === 'single') {
      this.selection.set(selected ? [row] : []);
      return;
    }
    const idOf = this.idOf();
    const key = idOf(row);
    this.selection.set(selected ? [...this.selection(), row] : this.selection().filter((r) => idOf(r) !== key));
  }

  toggleSelected(row: T): void {
    this.setSelected(row, !this.isSelected(row));
  }

  /** Seleciona todas as linhas filtradas (modo cliente). */
  selectAll(): void {
    if (this.selectionMode() !== 'multiple') return;
    const rows = this.ds().exportRows?.();
    if (!Array.isArray(rows)) return;
    const keys = this.selectedKeys();
    const idOf = this.idOf();
    this.selection.set([...this.selection(), ...(rows as readonly T[]).filter((r) => !keys.has(idOf(r)))]);
  }

  clearSelection(): void {
    this.selection.set([]);
    this.selectionAnchor = null;
    this.cellMode.set(false);
  }

  /** Linhas de dados entre dois índices planos (ignora grupos e linhas ainda não carregadas). */
  private rowsBetween(a: number, b: number): T[] {
    const ds = this.ds();
    const out: T[] = [];
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
      const r = ds.rowAt(i);
      if (r?.kind === 'data') out.push(r.data);
    }
    return out;
  }

  private selectRange(to: number, additive: boolean): void {
    const range = this.rowsBetween(this.selectionAnchor ?? to, to);
    if (!additive) {
      this.selection.set(range);
      return;
    }
    const keys = this.selectedKeys();
    const idOf = this.idOf();
    this.selection.set([...this.selection(), ...range.filter((r) => !keys.has(idOf(r)))]);
  }

  // ---------- Handlers de seleção ----------

  protected onRowClick(row: VisibleRow<T>, event: MouseEvent): void {
    if (row.data === null || (event.target as HTMLElement).closest('.dg-editor-wrap')) return;
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-col]');
    const col = cell ? Number(cell.dataset['col']) : (this.activeCell()?.col ?? 0);
    const modifier = event.ctrlKey || event.metaKey || event.shiftKey;
    // Linha "marcada" = já é a linha ativa ou está selecionada.
    const marked = this.activeCell()?.row === row.index || this.isSelected(row.data);

    // 2º clique numa linha marcada (ou qualquer clique com o grid em edição): modo célula.
    const gridEditing = this.editMode() === 'grid' && this.editing();
    if (!modifier && (marked || gridEditing) && cell) {
      this.cellMode.set(true);
      this.activeCellRaw.set({ row: row.index, col });
      this.rowClick.emit({ row: row.data, index: row.index, event });
      return;
    }

    // 1º clique (ou com Ctrl/Shift): modo linha.
    this.cellMode.set(false);
    this.activeCellRaw.set({ row: row.index, col });
    const mode = this.selectionMode();
    if (mode !== 'none' && this.selectOnRowClick()) {
      const toggle = event.ctrlKey || event.metaKey;
      if (mode === 'multiple' && event.shiftKey && this.selectionAnchor !== null) {
        this.selectRange(row.index, toggle);
      } else if (toggle) {
        this.toggleSelected(row.data);
        this.selectionAnchor = row.index;
      } else {
        this.selection.set([row.data]);
        this.selectionAnchor = row.index;
      }
    }
    this.rowClick.emit({ row: row.data, index: row.index, event });
  }

  /** Evita que Shift+clique selecione o texto da página. */
  protected onRowMouseDown(event: MouseEvent): void {
    if (event.shiftKey && this.selectionMode() === 'multiple') event.preventDefault();
  }

  protected onCheckboxClick(row: VisibleRow<T>, event: MouseEvent): void {
    event.stopPropagation(); // não dispara o clique da linha
    if (row.data === null) return;
    this.cellMode.set(false);
    this.activeCellRaw.set({ row: row.index, col: this.activeCell()?.col ?? 0 });
    this.focusGrid();
    if (event.shiftKey && this.selectionAnchor !== null) this.selectRange(row.index, true);
    else this.toggleSelected(row.data);
    this.selectionAnchor = row.index;
  }

  protected onHeaderCheckbox(): void {
    const state = this.headerCheckbox();
    if (!state) return;
    if (state.all) {
      // Desmarca só as filtradas: o que estava selecionado fora do filtro continua.
      const rows = this.ds().exportRows?.() as readonly T[];
      const idOf = this.idOf();
      const filtered = new Set(rows.map(idOf));
      this.selection.set(this.selection().filter((r) => !filtered.has(idOf(r))));
    } else {
      this.selectAll();
    }
  }
}
