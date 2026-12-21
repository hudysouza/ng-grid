import { signal } from '@angular/core';
import { firstValueFrom, isObservable, Observable } from 'rxjs';
import { DistinctValue, GridQuery, GridRow } from '../core/types';
import { GridDataContext, GridDataSource } from './data-source';

export interface ServerRequest extends GridQuery {
  /** Índice inicial da linha plana (inclusive). */
  start: number;
  /** Índice final (exclusivo). */
  end: number;
}

export interface ServerResponse<T> {
  /**
   * Sem agrupamento: as linhas de dados da faixa pedida.
   * Com agrupamento: use `rows` com linhas já achatadas (GroupRow/DataRow);
   * as chaves dos grupos devem vir de `childGroupKey()` para o expandir/recolher funcionar.
   */
  data?: readonly T[];
  rows?: readonly GridRow<T>[];
  /** Total de linhas planas para a query atual. */
  total: number;
  filteredCount?: number;
  totalCount?: number;
}

export type ServerFetcher<T> = (
  request: ServerRequest,
) => Promise<ServerResponse<T>> | Observable<ServerResponse<T>>;

/** Busca os valores distintos de `field`. A query já vem sem o filtro da própria coluna. */
export type ServerDistinctFetcher = (
  field: string,
  query: GridQuery,
) => Promise<readonly DistinctValue[]> | Observable<readonly DistinctValue[]>;

export interface ServerDataSourceOptions {
  /** Habilita o filtro por valores (lista de checkboxes). */
  distinct?: ServerDistinctFetcher;
  /** Linhas por requisição. */
  blockSize?: number;
  /** Máximo de blocos guardados em cache (LRU). */
  maxBlocks?: number;
  /** Espera (ms) antes de buscar ao rolar, para não disparar requisições a cada pixel. */
  debounce?: number;
}

/**
 * Dados no servidor, carregados em blocos sob demanda conforme o usuário rola.
 * Filtro, ordenação e agrupamento são feitos pelo backend a partir do `ServerRequest`.
 */
export class ServerDataSource<T> implements GridDataSource<T> {
  private readonly blockSize: number;
  private readonly maxBlocks: number;
  private readonly debounceMs: number;

  private readonly cache = new Map<number, readonly GridRow<T>[]>();
  private readonly pending = new Set<number>();
  private readonly version = signal(0);
  private query: GridQuery | null = null;
  private queryKey = '';
  private generation = 0;
  private range = { start: 0, end: 0 };
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly length = signal(0);
  readonly loading = signal(false);
  readonly filteredCount = signal<number | null>(null);
  readonly totalCount = signal<number | null>(null);
  readonly error = signal<unknown>(null);
  readonly distinctValues?: (field: string) => Promise<readonly DistinctValue[]>;

  constructor(
    private readonly fetcher: ServerFetcher<T>,
    options: ServerDataSourceOptions = {},
  ) {
    this.blockSize = options.blockSize ?? 100;
    this.maxBlocks = options.maxBlocks ?? 50;
    this.debounceMs = options.debounce ?? 60;
    const distinct = options.distinct;
    if (distinct) {
      this.distinctValues = async (field) => {
        const base = this.query ?? { sort: [], filters: [], groupBy: [], quickFilter: '', expandDefault: true, toggledGroups: [] };
        const query = { ...base, filters: base.filters.filter((f) => f.field !== field) };
        const result = distinct(field, query);
        return isObservable(result) ? firstValueFrom(result) : result;
      };
    }
  }

  forEachLoaded(visit: (index: number, row: GridRow<T>) => void): void {
    this.version();
    for (const [block, rows] of this.cache) rows.forEach((row, i) => visit(block * this.blockSize + i, row));
  }

  rowAt(index: number): GridRow<T> | undefined {
    this.version();
    const block = Math.floor(index / this.blockSize);
    return this.cache.get(block)?.[index - block * this.blockSize];
  }

  update(context: GridDataContext<T>): void {
    const key = JSON.stringify(context.query);
    if (key === this.queryKey) return;
    this.queryKey = key;
    this.query = context.query;
    this.reset();
  }

  setViewport(start: number, end: number): void {
    this.range = { start, end };
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.loadRange(), this.debounceMs);
  }

  /** Descarta o cache e busca de novo (ex.: depois de salvar um registro). */
  refresh(): void {
    this.reset();
  }

  private reset(): void {
    this.generation++;
    this.cache.clear();
    this.pending.clear();
    this.loading.set(false);
    this.version.update((v) => v + 1);
    this.loadRange();
  }

  private loadRange(): void {
    if (!this.query) return;
    const { start } = this.range;
    const end = Math.max(this.range.end, start + 1);
    const first = Math.floor(start / this.blockSize);
    const last = Math.floor((end - 1) / this.blockSize);
    for (let b = first; b <= last; b++) {
      if (this.cache.has(b)) {
        // Marca como usado recentemente (LRU).
        const rows = this.cache.get(b)!;
        this.cache.delete(b);
        this.cache.set(b, rows);
      } else if (!this.pending.has(b)) {
        void this.fetchBlock(b);
      }
    }
  }

  private async fetchBlock(block: number): Promise<void> {
    const generation = this.generation;
    this.pending.add(block);
    this.loading.set(true);
    try {
      const start = block * this.blockSize;
      const result = this.fetcher({ ...this.query!, start, end: start + this.blockSize });
      const res = isObservable(result) ? await firstValueFrom(result) : await result;
      if (generation !== this.generation) return; // resposta de uma query antiga

      const rows: readonly GridRow<T>[] =
        res.rows ?? (res.data ?? []).map((data) => ({ kind: 'data' as const, data, level: 0 }));
      this.cache.set(block, rows);
      while (this.cache.size > this.maxBlocks) {
        this.cache.delete(this.cache.keys().next().value!);
      }
      this.length.set(res.total);
      this.filteredCount.set(res.filteredCount ?? null);
      this.totalCount.set(res.totalCount ?? null);
      this.error.set(null);
      this.version.update((v) => v + 1);
    } catch (err) {
      if (generation === this.generation) this.error.set(err);
    } finally {
      if (generation === this.generation) {
        this.pending.delete(block);
        this.loading.set(this.pending.size > 0);
      }
    }
  }
}
