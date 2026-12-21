import { InjectionToken } from '@angular/core';
import { GridState } from './types';

/** Partes do estado que uma visão guarda (a busca rápida e grupos abertos/fechados são passageiros). */
export type GridViewState = Partial<Omit<GridState, 'quickFilter' | 'toggledGroups'>>;

export interface GridView {
  id: string;
  name: string;
  state: GridViewState;
}

/** Documento de visões de um grid: tudo é salvo junto, o que simplifica backends (um PUT por usuário). */
export interface GridViewsData {
  views: GridView[];
  /** Visão aplicada ao abrir o grid (quando não há estado restaurado). */
  defaultId: string | null;
}

/**
 * Onde as visões ficam guardadas. O padrão é o localStorage; implemente para salvar no backend
 * (por usuário, por equipe...).
 */
export interface GridViewStore {
  load(key: string): GridViewsData | Promise<GridViewsData>;
  save(key: string, data: GridViewsData): void | Promise<void>;
}

export const EMPTY_VIEWS: GridViewsData = { views: [], defaultId: null };

/** Guarda as visões num `Storage` do navegador (padrão: localStorage; dá para usar sessionStorage). */
export class LocalStorageViewStore implements GridViewStore {
  constructor(
    private readonly prefix = 'dg-views:',
    private readonly storage?: Storage,
  ) {}

  private get target(): Storage | undefined {
    return this.storage ?? globalThis.localStorage;
  }

  load(key: string): GridViewsData {
    try {
      const raw = this.target?.getItem(this.prefix + key);
      const data = raw ? (JSON.parse(raw) as GridViewsData) : null;
      return data && Array.isArray(data.views) ? data : EMPTY_VIEWS;
    } catch {
      return EMPTY_VIEWS;
    }
  }

  save(key: string, data: GridViewsData): void {
    this.target?.setItem(this.prefix + key, JSON.stringify(data));
  }
}

export const DG_VIEW_STORE = new InjectionToken<GridViewStore>('DG_VIEW_STORE', {
  providedIn: 'root',
  factory: () => new LocalStorageViewStore(),
});

/** Remove o que não vai para a visão. */
export function toViewState(state: Partial<GridState>): GridViewState {
  const { quickFilter: _q, toggledGroups: _t, ...rest } = state;
  return structuredClone(rest);
}

/** JSON com chaves ordenadas, para comparar estados independentemente da ordem das propriedades. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Assinatura comparável do que uma visão guarda (com os padrões preenchidos). */
export function viewSignature(state: Partial<GridState>): string {
  return stableStringify({
    columnOrder: state.columnOrder ?? [],
    widths: state.widths ?? {},
    hidden: state.hidden ?? null,
    pinned: state.pinned ?? {},
    sort: state.sort ?? [],
    filters: state.filters ?? [],
    groupBy: state.groupBy ?? [],
    expandDefault: state.expandDefault ?? true,
  });
}

export function newViewId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
