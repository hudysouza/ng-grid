import { Routes } from '@angular/router';

export interface NavItem {
  path: string;
  label: string;
  description: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: 'Começando',
    items: [
      { path: '', label: 'Visão geral', description: 'O que o grid faz e como instalar.' },
      { path: 'basico', label: 'Básico', description: 'O mínimo: colunas e dados.' },
    ],
  },
  {
    label: 'Dados',
    items: [
      { path: 'filtros', label: 'Filtros e busca', description: 'Funil por condição ou por valores, busca rápida, estado inicial.' },
      { path: 'agrupamento', label: 'Agrupamento e totais', description: 'Arrastar para agrupar, vários níveis, somas e médias.' },
      { path: 'servidor', label: 'Servidor (1 milhão)', description: 'Dados paginados no backend, carregados em blocos.' },
    ],
  },
  {
    label: 'Interação',
    items: [
      { path: 'selecao', label: 'Seleção e cópia', description: 'Linha, célula, intervalo, Ctrl+C para o Excel.' },
      { path: 'edicao', label: 'Edição', description: 'Modos célula, linha e grid inteiro, validação e colagem.' },
      { path: 'detalhe', label: 'Detalhe da linha', description: 'Painel expansível com qualquer conteúdo, até outro grid.' },
    ],
  },
  {
    label: 'Layout',
    items: [
      { path: 'colunas', label: 'Colunas e bandas', description: 'Fixar, redimensionar, reordenar, bandas, menu da coluna.' },
      { path: 'visoes', label: 'Visões salvas', description: 'Layouts com nome e estado persistido.' },
      { path: 'personalizacao', label: 'Personalização', description: 'Templates de célula, classes, tema e textos.' },
      { path: 'tailwind', label: 'Tailwind CSS', description: 'Tema que segue o Tailwind/PrimeNG e classes utilitárias por região.' },
    ],
  },
  {
    label: 'Tudo junto',
    items: [{ path: 'completo', label: 'Demo completa', description: '100 mil linhas com todos os recursos ligados.' }],
  },
];

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/overview.page') },
  { path: 'basico', loadComponent: () => import('./pages/basic.page') },
  { path: 'filtros', loadComponent: () => import('./pages/filters.page') },
  { path: 'agrupamento', loadComponent: () => import('./pages/grouping.page') },
  { path: 'servidor', loadComponent: () => import('./pages/server.page') },
  { path: 'selecao', loadComponent: () => import('./pages/selection.page') },
  { path: 'edicao', loadComponent: () => import('./pages/editing.page') },
  { path: 'detalhe', loadComponent: () => import('./pages/detail.page') },
  { path: 'tailwind', loadComponent: () => import('./pages/tailwind.page') },
  { path: 'colunas', loadComponent: () => import('./pages/columns.page') },
  { path: 'visoes', loadComponent: () => import('./pages/views.page') },
  { path: 'personalizacao', loadComponent: () => import('./pages/customize.page') },
  { path: 'completo', loadComponent: () => import('./pages/full.page') },
  { path: '**', redirectTo: '' },
];
