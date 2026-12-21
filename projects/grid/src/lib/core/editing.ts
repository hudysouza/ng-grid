import { isBlank, toDayKey } from './filter-types';
import { ColumnDef, EditorKind, EditorOption } from './types';

/** Opção normalizada de um editor de lista. */
export interface NormalizedOption {
  value: unknown;
  label: string;
}

/** Erros de edição (chaves dos textos do grid) ou mensagem livre vinda de `validate`. */
export type EditError = 'required' | 'invalidNumber' | 'invalidDate' | 'invalidOption' | { message: string };

export type ParseResult = { ok: true; value: unknown } | { ok: false; error: EditError };

export function isEditable<T>(col: ColumnDef<T>, row: T): boolean {
  const e = col.editable;
  return typeof e === 'function' ? e(row) : !!e;
}

export function editorKindOf(col: ColumnDef): EditorKind {
  if (col.editor) return col.editor;
  if (col.options) return 'select';
  switch (col.type) {
    case 'number':
      return 'number';
    case 'date':
      return 'date';
    case 'boolean':
      return 'checkbox';
    default:
      return 'text';
  }
}

export function optionsOf<T>(col: ColumnDef<T>, row: T): NormalizedOption[] {
  const raw = typeof col.options === 'function' ? col.options(row) : (col.options ?? []);
  return raw.map((o: EditorOption) =>
    typeof o === 'object' && o !== null ? { value: o.value, label: o.label } : { value: o, label: String(o) },
  );
}

const setterCache = new WeakMap<ColumnDef<any>, (row: any, value: unknown) => void>();

/** Grava um valor na linha (usa `valueSetter`, ou atribui no caminho `a.b.c`). */
export function setterOf<T>(col: ColumnDef<T>): (row: T, value: unknown) => void {
  let fn = setterCache.get(col);
  if (!fn) {
    if (col.valueSetter) fn = col.valueSetter;
    else {
      const path = col.field.split('.');
      const last = path.pop()!;
      fn = (row: any, value: unknown) => {
        let target = row;
        for (const k of path) target = target[k] ??= {};
        target[last] = value;
      };
    }
    setterCache.set(col, fn);
  }
  return fn;
}

const separators = new Map<string, { group: string; decimal: string }>();

function separatorsOf(locale: string) {
  let s = separators.get(locale);
  if (!s) {
    const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
    s = {
      group: parts.find((p) => p.type === 'group')?.value ?? ',',
      decimal: parts.find((p) => p.type === 'decimal')?.value ?? '.',
    };
    separators.set(locale, s);
  }
  return s;
}

/** "1.234,56" (pt-BR), "R$ 1.234,56", "-12" e "1234.5" viram número. Retorna NaN se não der. */
export function parseLocaleNumber(text: string, locale: string): number {
  const { group, decimal } = separatorsOf(locale);
  let t = text.trim().replace(/[\s\u00a0]/g, '').replace(/^[^\d\-+.,]+|[^\d.,]+$/g, '');
  if (!t) return NaN;
  // Só o separador decimal "do outro padrão" (ex.: "12.5" em pt-BR, sem vírgula): aceita como decimal.
  const hasDecimal = t.includes(decimal);
  const g = group === '\u00a0' || group === '\u202f' ? ' ' : group;
  if (!hasDecimal && g === '.' && /^-?\d+\.\d{1,2}$/.test(t)) return Number(t);
  t = t.split(g).join('');
  if (decimal !== '.') t = t.replace(decimal, '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

function numberToText(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 }).format(value);
}

/** Texto inicial do editor (o rascunho). Para listas, o índice da opção atual. */
export function toEditText(kind: EditorKind, value: unknown, locale: string, options: NormalizedOption[]): string {
  if (isBlank(value)) return kind === 'select' ? String(options.findIndex((o) => isBlank(o.value))) : '';
  switch (kind) {
    case 'number':
      return typeof value === 'number' ? numberToText(value, locale) : String(value);
    case 'date':
      return toDayKey(value) ?? '';
    case 'select':
      return String(options.findIndex((o) => o.value === value || String(o.value) === String(value)));
    default:
      return String(value);
  }
}

const TRUE_WORDS = new Set(['true', '1', 'sim', 's', 'yes', 'y', 'x', 'verdadeiro', '✓']);
const FALSE_WORDS = new Set(['false', '0', 'não', 'nao', 'n', 'no', 'falso', '']);

/**
 * Converte o texto digitado (ou colado) no valor da coluna. `oldValue` define o formato de datas:
 * se a coluna guarda `Date`, devolve `Date`; senão, "AAAA-MM-DD".
 * `fromSelectIndex`: o texto do select é o índice da opção (no editor); na colagem é o rótulo/valor.
 */
export function parseEditText(
  kind: EditorKind,
  text: string,
  locale: string,
  options: NormalizedOption[],
  oldValue: unknown,
  fromSelectIndex = false,
): ParseResult {
  const t = text.trim();
  switch (kind) {
    case 'number': {
      if (!t) return { ok: true, value: null };
      const n = parseLocaleNumber(t, locale);
      return Number.isNaN(n) ? { ok: false, error: 'invalidNumber' } : { ok: true, value: n };
    }
    case 'date': {
      if (!t) return { ok: true, value: null };
      let ymd: [number, number, number] | null = null;
      let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
      if (m) ymd = [+m[1], +m[2], +m[3]];
      else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(t))) {
        // dd/mm/aaaa, exceto em locales mês-primeiro (en-US).
        const monthFirst = new Intl.DateTimeFormat(locale).formatToParts(new Date(2000, 10, 22))[0]?.type === 'month';
        const year = +m[3] < 100 ? 2000 + +m[3] : +m[3];
        ymd = monthFirst ? [year, +m[1], +m[2]] : [year, +m[2], +m[1]];
      }
      if (!ymd) return { ok: false, error: 'invalidDate' };
      const d = new Date(ymd[0], ymd[1] - 1, ymd[2]);
      if (d.getFullYear() !== ymd[0] || d.getMonth() !== ymd[1] - 1 || d.getDate() !== ymd[2]) {
        return { ok: false, error: 'invalidDate' };
      }
      return { ok: true, value: oldValue instanceof Date ? d : typeof oldValue === 'number' ? d.getTime() : toDayKey(d) };
    }
    case 'checkbox': {
      const w = t.toLocaleLowerCase();
      if (TRUE_WORDS.has(w)) return { ok: true, value: true };
      if (FALSE_WORDS.has(w)) return { ok: true, value: false };
      return { ok: false, error: 'invalidOption' };
    }
    case 'select': {
      if (fromSelectIndex) {
        const opt = options[Number(t)];
        return opt ? { ok: true, value: opt.value } : { ok: false, error: 'invalidOption' };
      }
      const w = t.toLocaleLowerCase();
      const opt = options.find((o) => o.label.toLocaleLowerCase() === w || String(o.value).toLocaleLowerCase() === w);
      if (opt) return { ok: true, value: opt.value };
      return t ? { ok: false, error: 'invalidOption' } : { ok: true, value: null };
    }
    default:
      return { ok: true, value: text };
  }
}

/** Valores iguais para fins de edição (datas pelo dia, NaN = NaN). */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a instanceof Date || b instanceof Date) return toDayKey(a) === toDayKey(b) && isBlank(a) === isBlank(b);
  if (isBlank(a) && isBlank(b)) return true;
  return Object.is(a, b);
}

/** Obrigatório + `validate` da coluna. */
export function validateValue<T>(col: ColumnDef<T>, value: unknown, row: T): EditError | null {
  if (col.required && (isBlank(value) || (typeof value === 'string' && !value.trim()))) return 'required';
  const msg = col.validate?.(value, row);
  return msg ? { message: msg } : null;
}

/** Divide texto colado (TSV do Excel/Sheets, inclusive células entre aspas). */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === '\t') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
