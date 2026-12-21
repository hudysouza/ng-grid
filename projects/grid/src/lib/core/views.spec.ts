import { describe, expect, it } from 'vitest';
import { LocalStorageViewStore, toViewState, viewSignature } from './views';

describe('visões', () => {
  it('toViewState descarta busca rápida e grupos abertos, e copia profundamente', () => {
    const state = { sort: [{ field: 'a', dir: 'asc' as const }], quickFilter: 'x', toggledGroups: ['k'] };
    const view = toViewState(state);
    expect(view).toEqual({ sort: [{ field: 'a', dir: 'asc' }] });
    view.sort![0].field = 'b';
    expect(state.sort[0].field).toBe('a');
  });

  it('viewSignature ignora ordem de chaves, padrões e o que é passageiro', () => {
    expect(viewSignature({})).toBe(viewSignature({ sort: [], filters: [], expandDefault: true, quickFilter: 'x' }));
    expect(viewSignature({ widths: { a: 1, b: 2 } })).toBe(viewSignature({ widths: { b: 2, a: 1 } }));
    expect(viewSignature({})).not.toBe(viewSignature({ groupBy: ['uf'] }));
    // hidden ausente (usa o padrão das colunas) é diferente de "nenhuma oculta"
    expect(viewSignature({})).not.toBe(viewSignature({ hidden: [] }));
  });

  it('LocalStorageViewStore salva e carrega; dados inválidos viram vazio', () => {
    const data = new Map<string, string>();
    const memory = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    } as Storage;
    const store = new LocalStorageViewStore('test:', memory);
    store.save('g', { views: [{ id: '1', name: 'A', state: {} }], defaultId: '1' });
    expect(store.load('g').defaultId).toBe('1');
    memory.setItem('test:bad', '{oops');
    expect(store.load('bad')).toEqual({ views: [], defaultId: null });
  });
});
