/**
 * Pipeline puro (sem Angular): filtrar → ordenar → agrupar → achatar.
 * Pode ser reaproveitado em testes, Web Workers ou no backend (Node).
 */
import { DEFAULT_FILTER_TYPES, isBlank, normalizeText, toDayKey } from './filter-types';
import {
  AggregateFn,
  AggregateName,
  CellFormatter,
  ColumnDef,
  DistinctValue,
  FilterItem,
  FilterType,
  GridRow,
  GroupRow,
  SortItem,
} from './types';

export type Accessor<T> = (row: T) => unknown;

const accessorCache = new WeakMap<ColumnDef, Accessor<any>>();

export function accessorOf<T>(col: ColumnDef<T>): Accessor<T> {
  let fn = accessorCache.get(col);
  if (!fn) {
    if (col.valueGetter) fn = col.valueGetter;
    else if (col.field.includes('.')) {
      const path = col.field.split('.');
      fn = (row: any) => path.reduce((o, k) => (o == null ? undefined : o[k]), row);
    } else {
      const f = col.field;
      fn = (row: any) => row?.[f];
    }
    accessorCache.set(col, fn);
  }
  return fn;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Comparação padrão: números, datas, booleanos e texto (com acentos e números naturais). */
export function defaultCompare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return collator.compare(String(a), String(b));
}

/** Compara com vazios sempre no fim, independente da direção. */
function compareWithBlanks(a: unknown, b: unknown, dir: number, cmp: (a: unknown, b: unknown) => number): number {
  const ba = isBlank(a);
  const bb = isBlank(b);
  if (ba || bb) return ba === bb ? 0 : ba ? 1 : -1;
  return cmp(a, b) * dir;
}

function columnMap<T>(columns: readonly ColumnDef<T>[]): Map<string, ColumnDef<T>> {
  return new Map(columns.map((c) => [c.field, c]));
}

export interface FilterOptions {
  filterTypes?: Readonly<Record<string, FilterType>>;
  quickFilter?: string;
  /** Usado pela busca rápida para comparar com o texto exibido. */
  format?: CellFormatter;
}

export function filterRows<T>(
  rows: readonly T[],
  filters: readonly FilterItem[],
  columns: readonly ColumnDef<T>[],
  options: FilterOptions = {},
): readonly T[] {
  const types = options.filterTypes ?? DEFAULT_FILTER_TYPES;
  const cols = columnMap(columns);
  const predicates: ((row: T) => boolean)[] = [];

  for (const f of filters) {
    const col = cols.get(f.field);
    if (!col || col.filterable === false) continue;
    const get = accessorOf(col);

    // Filtro por valores (lista de checkboxes).
    if (f.values) {
      const allowed = new Set(f.values);
      predicates.push((row) => allowed.has(filterValueKey(col, get(row))));
    }

    // Filtro por condição (contém, igual, maior que...).
    const type = types[col.filter ?? col.type ?? 'text'] ?? types['text'];
    const op = f.op ? type?.operators.find((o) => o.key === f.op) : undefined;
    if (!op) continue;
    if (op.arity === 1 && isBlank(f.value)) continue;
    if (op.arity === 2 && isBlank(f.value) && isBlank(f.value2)) continue;
    const test = op.compile(f.value, f.value2);
    predicates.push((row) => test(get(row)));
  }

  const needle = normalizeText(options.quickFilter?.trim());
  if (needle) {
    const format = options.format;
    const searchable = columns.map((c) => ({ col: c, get: accessorOf(c) }));
    predicates.push((row) =>
      searchable.some(({ col, get }) => {
        const v = get(row);
        const text = format ? format(col, v, row) : v;
        return normalizeText(text).includes(needle);
      }),
    );
  }

  if (!predicates.length) return rows;
  return rows.filter((row) => predicates.every((p) => p(row)));
}

/**
 * Chave usada pelo filtro por valores. Vazios viram '' e datas viram "AAAA-MM-DD"
 * (dois horários do mesmo dia contam como o mesmo valor).
 */
export function filterValueKey(col: ColumnDef, value: unknown): string {
  if (isBlank(value)) return '';
  if (col.type === 'date' || value instanceof Date) return toDayKey(value) ?? String(value);
  return String(value);
}

/** Valores distintos de uma coluna, ordenados, com contagem. Vazio fica por último. */
export function distinctValues<T>(rows: readonly T[], col: ColumnDef<T>): DistinctValue[] {
  const get = accessorOf(col);
  const map = new Map<string, DistinctValue>();
  for (const row of rows) {
    const value = get(row);
    const key = filterValueKey(col, value);
    const entry = map.get(key);
    if (entry) entry.count!++;
    else map.set(key, { key, value, count: 1 });
  }
  const cmp = col.comparator ?? defaultCompare;
  return [...map.values()].sort((a, b) => compareWithBlanks(a.value, b.value, 1, cmp));
}

export function sortRows<T>(rows: readonly T[], sort: readonly SortItem[], columns: readonly ColumnDef<T>[]): readonly T[] {
  const cols = columnMap(columns);
  const specs = sort
    .map((s) => {
      const col = cols.get(s.field);
      if (!col || col.sortable === false) return null;
      return { get: accessorOf(col), dir: s.dir === 'desc' ? -1 : 1, cmp: col.comparator ?? defaultCompare };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  if (!specs.length) return rows;

  // Extrai as chaves uma vez só (decorate-sort-undecorate): bem mais rápido em listas grandes.
  const decorated = rows.map((row, i) => ({ row, i, keys: specs.map((s) => s.get(row)) }));
  decorated.sort((a, b) => {
    for (let k = 0; k < specs.length; k++) {
      const r = compareWithBlanks(a.keys[k], b.keys[k], specs[k].dir, specs[k].cmp);
      if (r !== 0) return r;
    }
    return a.i - b.i; // estável
  });
  return decorated.map((d) => d.row);
}

/** Valor usado para agrupar: datas viram timestamp e vazios viram null. */
function groupValueKey(value: unknown): unknown {
  if (isBlank(value)) return null;
  if (value instanceof Date) return value.getTime();
  return value;
}

export function childGroupKey(parentKey: string, field: string, value: unknown): string {
  const part = `${field}=${String(groupValueKey(value))}`;
  return parentKey ? `${parentKey}|${part}` : part;
}

const AGGREGATES: Record<AggregateName, AggregateFn> = {
  count: (_v, rows) => rows.length,
  sum: (values) => values.reduce<number>((acc, v) => (typeof v === 'number' ? acc + v : acc), 0),
  avg: (values) => {
    const nums = values.filter((v): v is number => typeof v === 'number');
    return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  },
  min: (values) => values.filter((v) => !isBlank(v)).reduce<unknown>((m, v) => (m === undefined || defaultCompare(v, m) < 0 ? v : m), undefined),
  max: (values) => values.filter((v) => !isBlank(v)).reduce<unknown>((m, v) => (m === undefined || defaultCompare(v, m) > 0 ? v : m), undefined),
};

export function computeAggregates<T>(rows: readonly T[], columns: readonly ColumnDef<T>[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const col of columns) {
    if (!col.aggregate) continue;
    const fn = typeof col.aggregate === 'function' ? col.aggregate : AGGREGATES[col.aggregate];
    const get = accessorOf(col);
    result[col.field] = fn(rows.map(get), rows);
  }
  return result;
}

export interface GroupNode<T> {
  group: Omit<GroupRow, 'expanded'>;
  children: GroupNode<T>[] | null;
  /**
   * Linhas que ficam direto neste grupo, sem subgrupo: as de valor vazio no nível seguinte quando a
   * coluna desse nível tem `skipBlankGroup`. Vêm depois dos subgrupos.
   */
  loose?: T[];
  rows: readonly T[];
}

/**
 * Monta a árvore de grupos. `rows` já deve vir ordenado: a ordem dentro de cada grupo é preservada.
 * A ordem dos grupos segue a ordenação da própria coluna (se houver) ou é ascendente.
 */
export function groupRows<T>(
  rows: readonly T[],
  groupBy: readonly string[],
  columns: readonly ColumnDef<T>[],
  sort: readonly SortItem[] = [],
): GroupNode<T>[] {
  const cols = columnMap(columns);
  const fields = groupBy.filter((f) => cols.has(f));
  const aggColumns = columns.filter((c) => c.aggregate);

  const build = (subset: readonly T[], depth: number, parentKey: string): GroupNode<T>[] => {
    const field = fields[depth];
    const col = cols.get(field)!;
    const get = accessorOf(col);
    const buckets = new Map<unknown, { value: unknown; rows: T[] }>();
    for (const row of subset) {
      const value = get(row);
      const k = groupValueKey(value);
      let b = buckets.get(k);
      if (!b) buckets.set(k, (b = { value, rows: [] }));
      b.rows.push(row);
    }

    const s = sort.find((x) => x.field === field);
    const dir = s?.dir === 'desc' ? -1 : 1;
    const cmp = col.comparator ?? defaultCompare;
    const ordered = [...buckets.values()].sort((a, b) => compareWithBlanks(a.value, b.value, dir, cmp));

    return ordered.map(({ value, rows: groupRowsList }) => {
      const key = childGroupKey(parentKey, field, value);
      const isLeafLevel = depth === fields.length - 1;
      // Próximo nível sem subgrupo "(vazio)": quem não tem valor fica solto neste grupo.
      let childRows: readonly T[] = groupRowsList;
      let loose: T[] | undefined;
      if (!isLeafLevel) {
        const next = cols.get(fields[depth + 1])!;
        if (next.skipBlankGroup) {
          const getNext = accessorOf(next);
          loose = groupRowsList.filter((r) => isBlank(getNext(r)));
          if (loose.length) childRows = groupRowsList.filter((r) => !isBlank(getNext(r)));
          else loose = undefined;
        }
      }
      return {
        group: {
          kind: 'group',
          key,
          field,
          value,
          level: depth,
          count: groupRowsList.length,
          aggregates: computeAggregates(groupRowsList, aggColumns),
        },
        rows: groupRowsList,
        children: isLeafLevel ? null : build(childRows, depth + 1, key),
        ...(loose ? { loose } : {}),
      };
    });
  };

  return fields.length ? build(rows, 0, '') : [];
}

/** Transforma a árvore em lista plana respeitando o que está expandido. */
export function flattenGroups<T>(
  nodes: readonly GroupNode<T>[],
  expandDefault: boolean,
  toggled: ReadonlySet<string>,
): GridRow<T>[] {
  const out: GridRow<T>[] = [];
  const walk = (list: readonly GroupNode<T>[]) => {
    for (const node of list) {
      const expanded = expandDefault !== toggled.has(node.group.key);
      out.push({ ...node.group, expanded });
      if (!expanded) continue;
      const level = node.group.level + 1;
      if (node.children) {
        walk(node.children);
        for (const data of node.loose ?? []) out.push({ kind: 'data', data, level });
      } else {
        for (const data of node.rows) out.push({ kind: 'data', data, level });
      }
    }
  };
  walk(nodes);
  return out;
}
