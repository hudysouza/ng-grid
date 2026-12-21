import { computed, signal } from '@angular/core';
import { distinctValues, filterRows, flattenGroups, groupRows, sortRows } from '../core/pipeline';
import { DistinctValue, GridRow } from '../core/types';
import { GridDataContext, GridDataSource } from './data-source';

/**
 * Dados em memória. Cada etapa do pipeline é um `computed` separado e memoizado:
 * expandir um grupo não refiltra nada, mudar a ordenação não refiltra, etc.
 */
export class ClientDataSource<T> implements GridDataSource<T> {
  private readonly data = signal<readonly T[]>([]);
  private readonly ctx = signal<GridDataContext<T> | null>(null);
  /** Muda quando as linhas são alteradas no lugar (edição). */
  private readonly version = signal(0);

  // Cada pedaço só notifica quando a referência muda (o grid preserva referências).
  private readonly columns = computed(() => this.ctx()?.columns ?? []);
  private readonly filters = computed(() => this.ctx()?.query.filters ?? []);
  private readonly quick = computed(() => this.ctx()?.query.quickFilter ?? '');
  private readonly sort = computed(() => this.ctx()?.query.sort ?? []);
  private readonly groupBy = computed(() => this.ctx()?.query.groupBy ?? []);
  private readonly expandDefault = computed(() => this.ctx()?.query.expandDefault ?? true);
  private readonly toggled = computed(() => new Set(this.ctx()?.query.toggledGroups ?? []));

  readonly filtered = computed(() => {
    const ctx = this.ctx();
    this.version();
    return filterRows(this.data(), this.filters(), this.columns(), {
      quickFilter: this.quick(),
      filterTypes: ctx?.filterTypes,
      format: ctx?.format,
    });
  });

  readonly sorted = computed(() => sortRows(this.filtered(), this.sort(), this.columns()));

  private readonly tree = computed(() => groupRows(this.sorted(), this.groupBy(), this.columns(), this.sort()));

  private readonly flat = computed<readonly GridRow<T>[]>(() => {
    if (this.groupBy().length) return flattenGroups(this.tree(), this.expandDefault(), this.toggled());
    return this.sorted().map((data) => ({ kind: 'data', data, level: 0 }));
  });

  readonly length = computed(() => this.flat().length);
  readonly loading = signal(false).asReadonly();
  readonly filteredCount = computed(() => this.filtered().length);
  readonly totalCount = computed(() => this.data().length);

  constructor(data: readonly T[] = []) {
    this.data.set(data);
  }

  setData(data: readonly T[]): void {
    this.data.set(data);
  }

  forEachLoaded(visit: (index: number, row: GridRow<T>) => void): void {
    this.flat().forEach((row, i) => visit(i, row));
  }

  invalidate(): void {
    this.version.update((v) => v + 1);
  }

  rowAt(index: number): GridRow<T> | undefined {
    return this.flat()[index];
  }

  update(context: GridDataContext<T>): void {
    this.ctx.set(context);
  }

  distinctValues(field: string): readonly DistinctValue[] {
    const ctx = this.ctx();
    const col = this.columns().find((c) => c.field === field);
    if (!col) return [];
    this.version();
    const others = this.filters().filter((f) => f.field !== field);
    const rows = filterRows(this.data(), others, this.columns(), {
      quickFilter: this.quick(),
      filterTypes: ctx?.filterTypes,
      format: ctx?.format,
    });
    return distinctValues(rows, col);
  }

  exportRows(): readonly T[] {
    return this.sorted();
  }
}
