import { Signal } from '@angular/core';
import { CellFormatter, ColumnDef, DistinctValue, FilterType, GridQuery, GridRow } from '../core/types';

export interface GridDataContext<T> {
  query: GridQuery;
  columns: readonly ColumnDef<T>[];
  filterTypes: Readonly<Record<string, FilterType>>;
  format: CellFormatter;
}

/**
 * Contrato entre o grid e a origem dos dados.
 * O grid só pede "a linha i" e "quantas linhas existem" — por isso funciona igual
 * com 100 linhas em memória ou 10 milhões no servidor.
 */
export interface GridDataSource<T> {
  /** Linhas foram alteradas no lugar (edição): recalcula filtros, ordenação e totais. */
  invalidate?(): void;
  /** Percorre só as linhas já disponíveis (sem buscar nada). Usado para achar linhas expandidas. */
  forEachLoaded?(visit: (index: number, row: GridRow<T>) => void): void;
  /** Total de linhas planas (grupos + dados visíveis). */
  readonly length: Signal<number>;
  readonly loading: Signal<boolean>;
  /** Linhas de dados após o filtro (null = desconhecido). */
  readonly filteredCount: Signal<number | null>;
  /** Linhas de dados sem filtro (null = desconhecido). */
  readonly totalCount: Signal<number | null>;

  /** Deve ler signals internos, para o grid reagir quando a linha chegar. */
  rowAt(index: number): GridRow<T> | undefined;

  /** Chamado pelo grid sempre que filtros/ordenação/agrupamento/colunas mudam. */
  update(context: GridDataContext<T>): void;

  /** Faixa visível [start, end). Útil para carregamento sob demanda. */
  setViewport?(start: number, end: number): void;

  /**
   * Valores distintos de uma coluna para o filtro por valores.
   * Deve considerar os filtros das *outras* colunas (filtro em cascata), não o da própria.
   * Sem este método, o menu de filtro mostra só a condição.
   */
  distinctValues?(field: string): readonly DistinctValue[] | Promise<readonly DistinctValue[]>;

  /** Linhas de dados (filtradas e ordenadas) para exportação. */
  exportRows?(): readonly T[] | Promise<readonly T[]>;
}
