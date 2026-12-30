import { ColumnDef } from './types';

/**
 * Colunas virtuais das partes (`ColumnDef.parts`) que não são colunas de verdade: entram no pipeline
 * (agrupar, filtrar, ordenar, busca rápida) mas não na tela nem na lista de colunas.
 * A primeira definição de um campo vence (uma coluna de verdade, depois a primeira parte).
 */
export function partColumns<T>(columns: readonly ColumnDef<T>[]): ColumnDef<T>[] {
  const seen = new Set(columns.map((c) => c.field));
  const out: ColumnDef<T>[] = [];
  for (const col of columns) {
    for (const p of col.parts ?? []) {
      if (seen.has(p.field)) continue;
      seen.add(p.field);
      out.push({
        field: p.field,
        header: p.header,
        type: p.type,
        valueGetter: p.valueGetter,
        formatter: p.formatter,
        comparator: p.comparator,
        filter: p.filter,
        filterValues: p.filterValues,
        groupable: p.groupable,
        filterable: p.filterable,
        skipBlankGroup: p.skipBlankGroup,
        hidden: true,
      });
    }
  }
  return out;
}

/** Todas as colunas que o pipeline conhece: as de verdade e as virtuais das partes. */
export function queryColumns<T>(columns: readonly ColumnDef<T>[]): ColumnDef<T>[] {
  return [...columns, ...partColumns(columns)];
}

/**
 * Campos pelos quais a coluna agrupa, em ordem. Coluna composta: as partes agrupáveis (vale o
 * `groupable` da parte e, se a parte é outra coluna, o dela também). Coluna simples: ela mesma.
 */
export function groupFieldsOf<T>(col: ColumnDef<T>, byField: ReadonlyMap<string, ColumnDef<T>>): string[] {
  if (col.groupable === false) return [];
  if (!col.parts?.length) return [col.field];
  return col.parts
    .filter((p) => p.groupable !== false && byField.get(p.field)?.groupable !== false)
    .map((p) => p.field);
}

/** Campos filtráveis da coluna (uma aba por campo no menu de filtro). */
export function filterFieldsOf<T>(col: ColumnDef<T>, byField: ReadonlyMap<string, ColumnDef<T>>): string[] {
  if (col.filterable === false) return [];
  if (!col.parts?.length) return [col.field];
  return col.parts
    .filter((p) => p.filterable !== false && byField.get(p.field)?.filterable !== false)
    .map((p) => p.field);
}

/** Próximo campo a agrupar ao soltar a coluna no painel (o primeiro que ainda não está agrupado). */
export function nextGroupField<T>(
  col: ColumnDef<T>,
  byField: ReadonlyMap<string, ColumnDef<T>>,
  groupBy: readonly string[],
): string | undefined {
  return groupFieldsOf(col, byField).find((f) => !groupBy.includes(f));
}
