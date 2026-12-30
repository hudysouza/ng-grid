import { describe, expect, it } from 'vitest';
import { filterFieldsOf, groupFieldsOf, nextGroupField, partColumns, queryColumns } from './columns';
import { flattenGroups, groupRows } from './pipeline';
import { ColumnDef } from './types';

interface Row {
  desc: string;
  cat: string;
  sub: string;
  valor: number;
}

const lancamento: ColumnDef<Row> = {
  field: 'desc',
  header: 'Lançamento',
  parts: [
    { field: 'cat', header: 'Categoria' },
    { field: 'sub', header: 'Subcategoria' },
    { field: 'desc', header: 'Descrição', groupable: false },
  ],
};
const valor: ColumnDef<Row> = { field: 'valor', type: 'number', aggregate: 'sum' };
const columns = [lancamento, valor];
const byField = new Map(queryColumns(columns).map((c) => [c.field, c]));

describe('colunas compostas', () => {
  it('partColumns cria colunas virtuais só para campos que não são colunas', () => {
    const virt = partColumns(columns);
    expect(virt.map((c) => c.field)).toEqual(['cat', 'sub']);
    expect(virt.every((c) => c.hidden)).toBe(true);
    expect(virt[0].header).toBe('Categoria');
  });

  it('parte que já é coluna usa a definição da coluna (sem duplicar)', () => {
    const cat: ColumnDef<Row> = { field: 'cat', header: 'Cat. (coluna)', hidden: true };
    expect(partColumns([lancamento, cat]).map((c) => c.field)).toEqual(['sub']);
  });

  it('groupFieldsOf: partes agrupáveis, em ordem; coluna simples é ela mesma', () => {
    expect(groupFieldsOf(lancamento, byField)).toEqual(['cat', 'sub']);
    expect(groupFieldsOf(valor, byField)).toEqual(['valor']);
    expect(groupFieldsOf({ ...valor, groupable: false }, byField)).toEqual([]);
    // a coluna referenciada por uma parte também pode recusar
    const map = new Map(byField).set('sub', { field: 'sub', groupable: false });
    expect(groupFieldsOf(lancamento, map)).toEqual(['cat']);
  });

  it('filterFieldsOf inclui partes não agrupáveis (descrição)', () => {
    expect(filterFieldsOf(lancamento, byField)).toEqual(['cat', 'sub', 'desc']);
    expect(filterFieldsOf({ ...lancamento, filterable: false }, byField)).toEqual([]);
  });

  it('nextGroupField avança Categoria → Subcategoria → nada', () => {
    expect(nextGroupField(lancamento, byField, [])).toBe('cat');
    expect(nextGroupField(lancamento, byField, ['cat'])).toBe('sub');
    expect(nextGroupField(lancamento, byField, ['sub', 'cat'])).toBeUndefined();
  });

  it('o pipeline agrupa pelas colunas virtuais', () => {
    const rows: Row[] = [
      { desc: 'a', cat: 'Mercado', sub: '', valor: -10 },
      { desc: 'b', cat: 'Mercado', sub: 'Feira', valor: -5 },
      { desc: 'c', cat: 'Lazer', sub: '', valor: -1 },
    ];
    const tree = groupRows(rows, ['cat'], queryColumns(columns), []);
    const labels = JSON.stringify(tree);
    expect(labels).toContain('Mercado');
    expect(labels).toContain('Lazer');
  });

  it('skipBlankGroup: sem subcategoria fica direto na categoria, depois dos subgrupos', () => {
    const cols: ColumnDef<Row>[] = [
      { ...lancamento, parts: [lancamento.parts![0], { ...lancamento.parts![1], skipBlankGroup: true }] },
      valor,
    ];
    const rows: Row[] = [
      { desc: 'a', cat: 'Mercado', sub: '', valor: -10 },
      { desc: 'b', cat: 'Mercado', sub: 'Feira', valor: -5 },
      { desc: 'c', cat: 'Lazer', sub: '', valor: -1 },
    ];
    const tree = groupRows(rows, ['cat', 'sub'], queryColumns(cols), []);
    const flat = flattenGroups(tree, true, new Set()).map((r) =>
      r.kind === 'group' ? `${'  '.repeat(r.level)}[${String(r.value)} ${r.count}]` : `${'  '.repeat(r.level)}${r.data.desc}`,
    );
    expect(flat).toEqual(['[Lazer 1]', '  c', '[Mercado 2]', '  [Feira 1]', '    b', '  a']);
    // o total do grupo continua contando as linhas soltas
    expect(tree[1].group.aggregates['valor']).toBe(-15);
  });

  it('skipBlankGroup no primeiro nível não muda nada (vazio continua um grupo)', () => {
    const cols: ColumnDef<Row>[] = [{ field: 'cat', skipBlankGroup: true }];
    const rows: Row[] = [
      { desc: 'a', cat: '', sub: '', valor: 0 },
      { desc: 'b', cat: 'X', sub: '', valor: 0 },
    ];
    expect(groupRows(rows, ['cat'], cols, []).length).toBe(2);
  });
});
