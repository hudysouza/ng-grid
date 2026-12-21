import { FilterOperator, FilterType } from './types';

/** Minúsculas e sem acentos: "São Paulo" casa com "sao paulo". */
export function normalizeText(value: unknown): string {
  if (value == null) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function isBlank(value: unknown): boolean {
  return value == null || value === '' || (typeof value === 'number' && Number.isNaN(value));
}

function toNumber(value: unknown): number | null {
  if (isBlank(value)) return null;
  if (typeof value === 'number') return value;
  const n = Number(String(value).replace(',', '.'));
  return Number.isNaN(n) ? null : n;
}

/** Converte para "AAAA-MM-DD" no fuso local, para comparar por dia. */
export function toDayKey(value: unknown): string | null {
  if (isBlank(value)) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = value instanceof Date ? value : new Date(value as string | number);
  if (Number.isNaN(d.getTime())) return null;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const blankOps: FilterOperator[] = [
  { key: 'blank', label: 'Vazio', symbol: '∅', arity: 0, compile: () => isBlank },
  { key: 'notBlank', label: 'Preenchido', symbol: '!∅', arity: 0, compile: () => (c) => !isBlank(c) },
];

function textOp(
  key: string,
  label: string,
  symbol: string,
  test: (cell: string, needle: string) => boolean,
): FilterOperator {
  return {
    key,
    label,
    symbol,
    arity: 1,
    compile: (value) => {
      const needle = normalizeText(value);
      return (cell) => test(normalizeText(cell), needle);
    },
  };
}

function numberOp(key: string, label: string, symbol: string, test: (a: number, b: number) => boolean): FilterOperator {
  return {
    key,
    label,
    symbol,
    arity: 1,
    compile: (value) => {
      const b = toNumber(value);
      return (cell) => {
        const a = toNumber(cell);
        return a !== null && b !== null && test(a, b);
      };
    },
  };
}

function dateOp(key: string, label: string, symbol: string, test: (a: string, b: string) => boolean): FilterOperator {
  return {
    key,
    label,
    symbol,
    arity: 1,
    compile: (value) => {
      const b = toDayKey(value);
      return (cell) => {
        const a = toDayKey(cell);
        return a !== null && b !== null && test(a, b);
      };
    },
  };
}

export const TEXT_FILTER: FilterType = {
  editor: 'text',
  defaultOp: 'contains',
  operators: [
    textOp('contains', 'Contém', '≈', (c, n) => c.includes(n)),
    textOp('equals', 'Igual a', '=', (c, n) => c === n),
    textOp('startsWith', 'Começa com', 'a…', (c, n) => c.startsWith(n)),
    textOp('endsWith', 'Termina com', '…a', (c, n) => c.endsWith(n)),
    textOp('notContains', 'Não contém', '≉', (c, n) => !c.includes(n)),
    textOp('notEquals', 'Diferente de', '≠', (c, n) => c !== n),
    ...blankOps,
  ],
};

export const NUMBER_FILTER: FilterType = {
  editor: 'number',
  defaultOp: 'eq',
  operators: [
    numberOp('eq', 'Igual a', '=', (a, b) => a === b),
    numberOp('neq', 'Diferente de', '≠', (a, b) => a !== b),
    numberOp('gt', 'Maior que', '>', (a, b) => a > b),
    numberOp('gte', 'Maior ou igual', '≥', (a, b) => a >= b),
    numberOp('lt', 'Menor que', '<', (a, b) => a < b),
    numberOp('lte', 'Menor ou igual', '≤', (a, b) => a <= b),
    {
      key: 'between',
      label: 'Entre',
      symbol: '↔',
      arity: 2,
      compile: (v1, v2) => {
        const lo = toNumber(v1);
        const hi = toNumber(v2);
        return (cell) => {
          const a = toNumber(cell);
          return a !== null && (lo === null || a >= lo) && (hi === null || a <= hi);
        };
      },
    },
    ...blankOps,
  ],
};

export const DATE_FILTER: FilterType = {
  editor: 'date',
  defaultOp: 'eq',
  operators: [
    dateOp('eq', 'Na data', '=', (a, b) => a === b),
    dateOp('before', 'Antes de', '<', (a, b) => a < b),
    dateOp('after', 'Depois de', '>', (a, b) => a > b),
    {
      key: 'between',
      label: 'Entre',
      symbol: '↔',
      arity: 2,
      compile: (v1, v2) => {
        const lo = toDayKey(v1);
        const hi = toDayKey(v2);
        return (cell) => {
          const a = toDayKey(cell);
          return a !== null && (lo === null || a >= lo) && (hi === null || a <= hi);
        };
      },
    },
    ...blankOps,
  ],
};

export const BOOLEAN_FILTER: FilterType = {
  editor: 'boolean',
  defaultOp: 'eq',
  operators: [
    {
      key: 'eq',
      label: 'Igual a',
      symbol: '=',
      arity: 1,
      compile: (value) => {
        const expected = value === 'true';
        return (cell) => Boolean(cell) === expected;
      },
    },
  ],
};

export const DEFAULT_FILTER_TYPES: Readonly<Record<string, FilterType>> = {
  text: TEXT_FILTER,
  number: NUMBER_FILTER,
  date: DATE_FILTER,
  boolean: BOOLEAN_FILTER,
};
