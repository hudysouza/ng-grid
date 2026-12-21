import { describe, expect, it } from 'vitest';
import { childGroupKey, distinctValues, filterRows, flattenGroups, groupRows, sortRows } from './pipeline';
import { ColumnDef } from './types';

interface Row {
  name: string;
  city: string | null;
  qty: number;
  date: Date;
  paid: boolean;
  meta?: { tag: string };
}

const rows: Row[] = [
  { name: 'Ana', city: 'São Paulo', qty: 10, date: new Date(2026, 0, 5), paid: true, meta: { tag: 'x' } },
  { name: 'bruno', city: 'Rio', qty: 2, date: new Date(2026, 1, 1), paid: false, meta: { tag: 'y' } },
  { name: 'Carla', city: 'São Paulo', qty: 7, date: new Date(2026, 2, 9), paid: false },
  { name: 'Davi', city: null, qty: 2, date: new Date(2026, 0, 20), paid: true },
  { name: 'Item 10', city: 'Rio', qty: 1, date: new Date(2025, 11, 31), paid: true },
  { name: 'Item 9', city: 'Rio', qty: 1, date: new Date(2025, 11, 30), paid: true },
];

const columns: ColumnDef<Row>[] = [
  { field: 'name' },
  { field: 'city' },
  { field: 'qty', type: 'number', aggregate: 'sum' },
  { field: 'date', type: 'date' },
  { field: 'paid', type: 'boolean' },
  { field: 'meta.tag' },
];

describe('filterRows', () => {
  it('text contains ignores case and accents', () => {
    const r = filterRows(rows, [{ field: 'city', op: 'contains', value: 'sao' }], columns);
    expect(r.map((x) => x.name)).toEqual(['Ana', 'Carla']);
  });

  it('number between and blank operators', () => {
    expect(filterRows(rows, [{ field: 'qty', op: 'between', value: '2', value2: '7' }], columns)).toHaveLength(3);
    expect(filterRows(rows, [{ field: 'city', op: 'blank' }], columns).map((x) => x.name)).toEqual(['Davi']);
  });

  it('date before compares by day', () => {
    const r = filterRows(rows, [{ field: 'date', op: 'before', value: '2026-01-01' }], columns);
    expect(r.map((x) => x.name)).toEqual(['Item 10', 'Item 9']);
  });

  it('boolean, nested path and quick filter', () => {
    expect(filterRows(rows, [{ field: 'paid', op: 'eq', value: 'false' }], columns)).toHaveLength(2);
    expect(filterRows(rows, [{ field: 'meta.tag', op: 'equals', value: 'y' }], columns)[0].name).toBe('bruno');
    expect(filterRows(rows, [], columns, { quickFilter: 'CARLA' })).toHaveLength(1);
  });

  it('ignores filters with empty value', () => {
    expect(filterRows(rows, [{ field: 'name', op: 'contains', value: '' }], columns)).toBe(rows);
  });
});

describe('sortRows', () => {
  it('sorts naturally and keeps blanks last', () => {
    const byName = sortRows(rows, [{ field: 'name', dir: 'asc' }], columns).map((x) => x.name);
    expect(byName).toEqual(['Ana', 'bruno', 'Carla', 'Davi', 'Item 9', 'Item 10']);
    const byCityDesc = sortRows(rows, [{ field: 'city', dir: 'desc' }], columns).map((x) => x.city);
    expect(byCityDesc.at(-1)).toBeNull();
  });

  it('multi-sort is stable', () => {
    const r = sortRows(
      rows,
      [
        { field: 'qty', dir: 'asc' },
        { field: 'name', dir: 'desc' },
      ],
      columns,
    );
    expect(r.map((x) => x.name)).toEqual(['Item 10', 'Item 9', 'Davi', 'bruno', 'Carla', 'Ana']);
  });
});

describe('groupRows + flattenGroups', () => {
  it('builds nested groups with aggregates', () => {
    const tree = groupRows(rows, ['city', 'paid'], columns);
    expect(tree.map((n) => [n.group.value, n.group.count, n.group.aggregates['qty']])).toEqual([
      ['Rio', 3, 4],
      ['São Paulo', 2, 17],
      [null, 1, 2],
    ]);
    expect(tree[0].children!.map((c) => c.group.key)).toEqual(['city=Rio|paid=false', 'city=Rio|paid=true']);
  });

  it('respects expand state', () => {
    const tree = groupRows(rows, ['city'], columns);
    expect(flattenGroups(tree, true, new Set())).toHaveLength(3 + rows.length);
    expect(flattenGroups(tree, false, new Set())).toHaveLength(3);
    const opened = flattenGroups(tree, false, new Set([childGroupKey('', 'city', 'Rio')]));
    expect(opened.map((r) => r.kind)).toEqual(['group', 'data', 'data', 'data', 'group', 'group']);
  });
});

describe('filtro por valores', () => {
  it('distinctValues conta, ordena e põe vazio no fim', () => {
    const d = distinctValues(rows, columns[1]);
    expect(d.map((v) => [v.key, v.count])).toEqual([
      ['Rio', 3],
      ['São Paulo', 2],
      ['', 1],
    ]);
  });

  it('datas do mesmo dia viram a mesma chave', () => {
    const d = distinctValues(
      [{ date: new Date(2026, 0, 5, 8) }, { date: new Date(2026, 0, 5, 20) }] as Row[],
      columns[3],
    );
    expect(d).toEqual([expect.objectContaining({ key: '2026-01-05', count: 2 })]);
  });

  it('filtra por lista de valores e combina com a condição', () => {
    const byValues = filterRows(rows, [{ field: 'city', values: ['Rio', ''] }], columns);
    expect(byValues.map((x) => x.name)).toEqual(['bruno', 'Davi', 'Item 10', 'Item 9']);
    const both = filterRows(rows, [{ field: 'city', values: ['Rio'], op: 'startsWith', value: 'item' }], columns);
    expect(both).toHaveLength(0); // condição é sobre a própria coluna (cidade)
    const both2 = filterRows(rows, [{ field: 'name', values: ['Item 9', 'Item 10', 'Ana'], op: 'startsWith', value: 'item' }], columns);
    expect(both2.map((x) => x.name)).toEqual(['Item 10', 'Item 9']);
  });

  it('lista vazia não deixa passar nada; booleano usa "true"/"false"', () => {
    expect(filterRows(rows, [{ field: 'city', values: [] }], columns)).toHaveLength(0);
    expect(filterRows(rows, [{ field: 'paid', values: ['false'] }], columns)).toHaveLength(2);
  });
});
