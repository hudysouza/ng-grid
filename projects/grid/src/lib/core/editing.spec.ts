import { describe, expect, it } from 'vitest';
import { editorKindOf, parseEditText, parseLocaleNumber, parseTsv, setterOf, toEditText, validateValue } from './editing';

describe('edição', () => {
  it('números no formato pt-BR', () => {
    expect(parseLocaleNumber('1.234,56', 'pt-BR')).toBe(1234.56);
    expect(parseLocaleNumber('R$ 1.234,56', 'pt-BR')).toBe(1234.56);
    expect(parseLocaleNumber('-12', 'pt-BR')).toBe(-12);
    expect(parseLocaleNumber('12.5', 'pt-BR')).toBe(12.5);
    expect(parseLocaleNumber('1.000', 'pt-BR')).toBe(1000);
    expect(parseLocaleNumber('abc', 'pt-BR')).toBeNaN();
    expect(toEditText('number', 1234.5, 'pt-BR', [])).toBe('1234,5');
  });

  it('datas mantêm o formato original (string, Date ou timestamp)', () => {
    expect(parseEditText('date', '15/01/2025', 'pt-BR', [], '2024-01-01')).toEqual({ ok: true, value: '2025-01-15' });
    const asDate = parseEditText('date', '2025-01-15', 'pt-BR', [], new Date());
    expect(asDate.ok && (asDate.value as Date).getDate()).toBe(15);
    const asTs = parseEditText('date', '2025-01-15', 'pt-BR', [], 0);
    expect(asTs.ok && typeof asTs.value).toBe('number');
    expect(parseEditText('date', '31/02/2025', 'pt-BR', [], null)).toEqual({ ok: false, error: 'invalidDate' });
  });

  it('listas e sim/não aceitam rótulo ou valor', () => {
    const opts = [{ value: 1, label: 'Aberto' }, { value: 2, label: 'Fechado' }];
    expect(parseEditText('select', 'fechado', 'pt-BR', opts, null)).toEqual({ ok: true, value: 2 });
    expect(parseEditText('select', '0', 'pt-BR', opts, null, true)).toEqual({ ok: true, value: 1 });
    expect(parseEditText('checkbox', 'Sim', 'pt-BR', [], false)).toEqual({ ok: true, value: true });
    expect(editorKindOf({ field: 'x', options: ['a'] })).toBe('select');
  });

  it('setter em caminho aninhado, obrigatório e validate', () => {
    const row: any = {};
    setterOf({ field: 'a.b' })(row, 5);
    expect(row.a.b).toBe(5);
    expect(validateValue({ field: 'x', required: true }, '  ', row)).toBe('required');
    expect(validateValue({ field: 'x', validate: (v) => ((v as number) > 0 ? null : 'positivo') }, -1, row)).toEqual({ message: 'positivo' });
  });

  it('TSV com aspas e quebra de linha final', () => {
    expect(parseTsv('a\tb\r\nc\td\r\n')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(parseTsv('"x\ty"\t"di ""z"""')).toEqual([['x\ty', 'di "z"']]);
  });
});
