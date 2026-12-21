import { delay, of } from 'rxjs';
import {
  ColumnDef,
  DistinctValue,
  distinctValues,
  filterRows,
  GridQuery,
  flattenGroups,
  GridRow,
  groupRows,
  GroupNode,
  ServerDistinctFetcher,
  ServerFetcher,
  sortRows,
} from '@hudysouza/ng-grid';

/**
 * Simula um backend. Num backend real (Node), dá para usar estas mesmas funções do pipeline,
 * ou traduzir o ServerRequest para SQL (WHERE / ORDER BY / GROUP BY + LIMIT/OFFSET).
 */
export function createFakeServer<T>(rows: readonly T[], columns: readonly ColumnDef<T>[], latencyMs = 250): ServerFetcher<T> {
  let sortedKey = '';
  let sorted: readonly T[] = [];
  let treeKey = '';
  let tree: GroupNode<T>[] = [];
  let flatKey = '';
  let flat: readonly GridRow<T>[] = [];

  return (req) => {
    const { start, end, sort, filters, quickFilter, groupBy, expandDefault, toggledGroups } = req;

    const k1 = JSON.stringify([sort, filters, quickFilter]);
    if (k1 !== sortedKey) {
      sortedKey = k1;
      sorted = sortRows(filterRows(rows, filters, columns, { quickFilter }), sort, columns);
      treeKey = flatKey = '';
    }
    const k2 = JSON.stringify(groupBy);
    if (k2 !== treeKey) {
      treeKey = k2;
      tree = groupRows(sorted, groupBy, columns, sort);
      flatKey = '';
    }
    const k3 = JSON.stringify([expandDefault, toggledGroups]);
    if (k3 !== flatKey) {
      flatKey = k3;
      flat = groupBy.length
        ? flattenGroups(tree, expandDefault, new Set(toggledGroups))
        : sorted.map((data) => ({ kind: 'data' as const, data, level: 0 }));
    }

    return of({
      rows: flat.slice(start, end),
      total: flat.length,
      filteredCount: sorted.length,
      totalCount: rows.length,
    }).pipe(delay(latencyMs));
  };
}

/** Valores distintos de uma coluna (num backend SQL: SELECT col, COUNT(*) ... GROUP BY col). */
export function createFakeDistinct<T>(rows: readonly T[], columns: readonly ColumnDef<T>[], latencyMs = 150): ServerDistinctFetcher {
  return (field: string, query: GridQuery) => {
    const col = columns.find((c) => c.field === field);
    const filtered = filterRows(rows, query.filters, columns, { quickFilter: query.quickFilter });
    const result: readonly DistinctValue[] = col ? distinctValues(filtered, col) : [];
    return of(result).pipe(delay(latencyMs));
  };
}
