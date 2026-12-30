import { InjectionToken, makeEnvironmentProviders, EnvironmentProviders } from '@angular/core';
import { DEFAULT_FILTER_TYPES } from './filter-types';
import { isBlank } from './filter-types';
import { CellFormatter, ColumnDef, FilterType, GridClasses } from './types';

export interface GridTexts {
  groupPanelHint: string;
  noRows: string;
  loading: string;
  quickFilterPlaceholder: string;
  columns: string;
  clearFilters: string;
  expandAll: string;
  collapseAll: string;
  exportCsv: string;
  removeGroup: string;
  filter: string;
  filterByCondition: string;
  filterByValues: string;
  searchValues: string;
  selectAll: string;
  clearSelection: string;
  apply: string;
  clear: string;
  valuePlaceholder: string;
  valueTo: string;
  selectedCount: (selected: number, total: number) => string;
  tooManyValues: (shown: number, total: number) => string;
  sortAsc: string;
  sortDesc: string;
  clearSort: string;
  pinLeft: string;
  pinRight: string;
  unpin: string;
  groupByColumn: string;
  ungroupColumn: string;
  /** Item do menu de uma coluna composta, por parte. */
  groupByPart: (part: string) => string;
  ungroupPart: (part: string) => string;
  autoSize: string;
  autoSizeAll: string;
  hideColumn: string;
  resetColumns: string;
  columnMenu: string;
  views: string;
  showDetails: string;
  hideDetails: string;
  required: string;
  invalidNumber: string;
  invalidDate: string;
  invalidOption: string;
  cellsPasted: (n: number, skipped: number) => string;
  undone: (n: number) => string;
  editHint: string;
  editGrid: string;
  saveEdits: string;
  discardEdits: string;
  pendingEdits: (n: number) => string;
  editsSaved: (n: number) => string;
  saveRow: string;
  view: string;
  defaultView: string;
  defaultBadge: string;
  saveAsNewView: string;
  saveChangesTo: (name: string) => string;
  setDefaultView: string;
  unsetDefaultView: string;
  viewName: string;
  viewNameRequired: string;
  viewNameExists: string;
  confirmDeleteView: (name: string) => string;
  viewModified: string;
  rename: string;
  delete: string;
  cancel: string;
  save: string;
  ok: string;
  selectAllRows: string;
  selectRow: string;
  selectedRows: (count: number) => string;
  copied: (rows: number) => string;
  cellCopied: string;
  blank: string;
  yes: string;
  no: string;
  all: string;
  rowCount: (shown: number, total: number | null) => string;
}

export const PT_BR_TEXTS: GridTexts = {
  groupPanelHint: 'Arraste uma coluna aqui para agrupar',
  noRows: 'Nenhum registro encontrado',
  loading: 'Carregando…',
  quickFilterPlaceholder: 'Buscar…',
  columns: 'Colunas',
  clearFilters: 'Limpar filtros',
  expandAll: 'Expandir tudo',
  collapseAll: 'Recolher tudo',
  exportCsv: 'Exportar CSV',
  removeGroup: 'Remover agrupamento',
  filter: 'Filtrar',
  filterByCondition: 'Filtrar por condição',
  filterByValues: 'Filtrar por valores',
  searchValues: 'Buscar valores…',
  selectAll: 'Selecionar tudo',
  clearSelection: 'Limpar seleção',
  apply: 'Aplicar',
  clear: 'Limpar',
  valuePlaceholder: 'Valor',
  valueTo: 'até',
  selectedCount: (selected, total) => `${selected.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} selecionados`,
  tooManyValues: (shown, total) =>
    `Mostrando ${shown.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}. Use a busca para refinar.`,
  sortAsc: 'Ordenar crescente',
  sortDesc: 'Ordenar decrescente',
  clearSort: 'Remover ordenação',
  pinLeft: 'Fixar à esquerda',
  pinRight: 'Fixar à direita',
  unpin: 'Desafixar',
  groupByColumn: 'Agrupar por esta coluna',
  ungroupColumn: 'Desagrupar',
  groupByPart: (part) => `Agrupar por ${part}`,
  ungroupPart: (part) => `Desagrupar ${part}`,
  autoSize: 'Ajustar largura ao conteúdo',
  autoSizeAll: 'Ajustar todas as colunas',
  hideColumn: 'Ocultar coluna',
  resetColumns: 'Redefinir colunas',
  columnMenu: 'Menu da coluna',
  views: 'Visões salvas',
  showDetails: 'Mostrar detalhes',
  hideDetails: 'Ocultar detalhes',
  required: 'Campo obrigatório.',
  invalidNumber: 'Número inválido.',
  invalidDate: 'Data inválida.',
  invalidOption: 'Valor fora da lista.',
  cellsPasted: (n, skipped) =>
    `${n === 1 ? '1 célula colada' : `${n.toLocaleString('pt-BR')} células coladas`}` +
    (skipped ? ` (${skipped} ignorada${skipped > 1 ? 's' : ''})` : ''),
  undone: (n) => (n === 1 ? 'Alteração desfeita' : `${n} alterações desfeitas`),
  editHint: 'Enter salva · Tab próxima · Esc cancela',
  editGrid: 'Editar',
  saveEdits: 'Salvar',
  discardEdits: 'Descartar',
  pendingEdits: (n) => (n === 0 ? 'Nenhuma alteração' : n === 1 ? '1 alteração' : `${n} alterações`),
  editsSaved: (n) => (n === 1 ? '1 alteração salva' : `${n} alterações salvas`),
  saveRow: 'Salvar',
  view: 'Visão',
  defaultView: 'Padrão (sem personalização)',
  defaultBadge: 'ao abrir',
  saveAsNewView: 'Salvar como nova visão…',
  saveChangesTo: (name) => `Salvar alterações em "${name}"`,
  setDefaultView: 'Usar esta visão ao abrir',
  unsetDefaultView: 'Não usar mais ao abrir',
  viewName: 'Nome da visão',
  viewNameRequired: 'Informe um nome.',
  viewNameExists: 'Já existe uma visão com esse nome.',
  confirmDeleteView: (name) => `Excluir "${name}"?`,
  viewModified: 'alterada',
  rename: 'Renomear',
  delete: 'Excluir',
  cancel: 'Cancelar',
  save: 'Salvar',
  ok: 'OK',
  selectAllRows: 'Selecionar todas as linhas filtradas',
  copied: (rows) => (rows === 1 ? '1 linha copiada' : `${rows.toLocaleString('pt-BR')} linhas copiadas`),
  cellCopied: 'Célula copiada',
  selectRow: 'Selecionar linha',
  selectedRows: (count) => (count === 1 ? '1 selecionado' : `${count.toLocaleString('pt-BR')} selecionados`),
  blank: '(vazio)',
  yes: 'Sim',
  no: 'Não',
  all: 'Todos',
  rowCount: (shown, total) =>
    total === null || total === shown
      ? `${shown.toLocaleString('pt-BR')} registros`
      : `${shown.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} registros`,
};

/**
 * Aparência:
 * - `default`: planilha (divisórias entre colunas, cabeçalho e grupos com fundo);
 * - `soft`: sem divisórias verticais, cabeçalho leve, hover arredondado, grupos como títulos de
 *   seção; os botões do cabeçalho flutuam sobre a ponta da célula (o rótulo nunca é espremido).
 */
export type GridAppearance = 'default' | 'soft';

export interface GridConfig {
  locale: string;
  rowHeight: number;
  appearance: GridAppearance;
  defaultColumnWidth: number;
  minColumnWidth: number;
  /** Linhas extras renderizadas acima/abaixo da área visível. */
  overscan: number;
  /** Recuo por nível de agrupamento, em px. */
  groupIndent: number;
  csvSeparator: string;
  /**
   * Altura máxima (px) do corpo rolável. Acima disso a rolagem é "esticada" (proporcional).
   * Fica abaixo do limite do Firefox (~17,8 mi px) com folga.
   */
  maxScrollHeight: number;
  texts: GridTexts;
  filterTypes: Record<string, FilterType>;
  /** Classes por região aplicadas a todos os grids (o `[classes]` do grid complementa/substitui por região). */
  classes: GridClasses;
}

export const DEFAULT_GRID_CONFIG: GridConfig = {
  locale: 'pt-BR',
  rowHeight: 36,
  appearance: 'default',
  defaultColumnWidth: 150,
  minColumnWidth: 48,
  overscan: 8,
  groupIndent: 20,
  csvSeparator: ';',
  maxScrollHeight: 10_000_000,
  texts: PT_BR_TEXTS,
  filterTypes: { ...DEFAULT_FILTER_TYPES },
  classes: {},
};

export interface GridConfigOverrides extends Partial<Omit<GridConfig, 'texts' | 'filterTypes'>> {
  texts?: Partial<GridTexts>;
  /** Mesclado com os tipos padrão: dá para adicionar tipos novos ou substituir os existentes. */
  filterTypes?: Record<string, FilterType>;
}

export const DG_GRID_CONFIG = new InjectionToken<GridConfig>('DG_GRID_CONFIG', {
  providedIn: 'root',
  factory: () => DEFAULT_GRID_CONFIG,
});

export function mergeGridConfig(overrides: GridConfigOverrides = {}): GridConfig {
  return {
    ...DEFAULT_GRID_CONFIG,
    ...overrides,
    texts: { ...DEFAULT_GRID_CONFIG.texts, ...overrides.texts },
    filterTypes: { ...DEFAULT_GRID_CONFIG.filterTypes, ...overrides.filterTypes },
  };
}

/** Configuração global: `providers: [provideDataGrid({ rowHeight: 32, locale: 'en-US' })]`. */
export function provideDataGrid(overrides: GridConfigOverrides = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: DG_GRID_CONFIG, useValue: mergeGridConfig(overrides) }]);
}

/** Formatador padrão baseado no locale. Usado pelas células, busca rápida e CSV. */
export function createFormatter(locale: string, texts: GridTexts): CellFormatter {
  const numberFormats = new WeakMap<ColumnDef, Intl.NumberFormat>();
  const dateFormats = new WeakMap<ColumnDef, Intl.DateTimeFormat>();
  const numberFmt = (col: ColumnDef) => {
    let f = numberFormats.get(col);
    if (!f) numberFormats.set(col, (f = new Intl.NumberFormat(locale, col.numberFormat)));
    return f;
  };
  const dateFmt = (col: ColumnDef) => {
    let f = dateFormats.get(col);
    if (!f) dateFormats.set(col, (f = new Intl.DateTimeFormat(locale, col.dateFormat)));
    return f;
  };

  return (col, value, row) => {
    if (col.formatter) return col.formatter(value, row);
    if (isBlank(value)) return '';
    switch (col.type) {
      case 'number':
        return typeof value === 'number' ? numberFmt(col).format(value) : String(value);
      case 'date': {
        // "AAAA-MM-DD" é tratado como data local (new Date() o leria como UTC e mudaria o dia).
        const ymd = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
        const d = ymd
          ? new Date(+ymd[1], +ymd[2] - 1, +ymd[3])
          : value instanceof Date
            ? value
            : new Date(value as string | number);
        return Number.isNaN(d.getTime()) ? String(value) : dateFmt(col).format(d);
      }
      case 'boolean':
        return value ? texts.yes : texts.no;
      default:
        return String(value);
    }
  };
}
