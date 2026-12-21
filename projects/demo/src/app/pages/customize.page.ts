import { Component, computed, signal } from '@angular/core';
import { ColumnDef, DataGrid, DgCellDef, GridTexts } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

type Theme = 'padrao' | 'verde' | 'compacto';

const ENGLISH: Partial<GridTexts> = {
  quickFilterPlaceholder: 'Search…',
  columns: 'Columns',
  exportCsv: 'Export CSV',
  clearFilters: 'Clear filters',
  groupPanelHint: 'Drag a column here to group',
  noRows: 'No rows',
  views: 'Saved views',
  rowCount: (shown, total) =>
    total === null || shown === total
      ? `${shown.toLocaleString('en-US')} rows`
      : `${shown.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} rows`,
};

@Component({
  imports: [DemoPage, DataGrid, DgCellDef],
  template: `
    <demo-page title="Personalização" [code]="code">
      <div intro>
        <ul>
          <li><strong>Templates de célula</strong> (<code>dgCell</code>): qualquer HTML/componente na célula; aqui, iniciais do cliente, barra no total e selo de status.</li>
          <li><strong>Classes</strong>: <code>rowClass</code> marca linhas (pendentes acima de R$ 20 mil, com a borda vermelha) e <code>cellClass</code> marca células.</li>
          <li><strong>Tema</strong> por variáveis CSS (<code>--dg-accent</code>, <code>--dg-header-bg</code>…) e altura da linha; o tema escuro fica no menu lateral.</li>
          <li><strong>Textos</strong>: tudo é traduzível, por grid (<code>[texts]</code>) ou globalmente (<code>provideDataGrid</code>).</li>
        </ul>
      </div>
      <div controls>
        Tema:
        <span class="seg">
          <button type="button" [class.active]="theme() === 'padrao'" (click)="theme.set('padrao')">Padrão</button>
          <button type="button" [class.active]="theme() === 'verde'" (click)="theme.set('verde')">Verde</button>
          <button type="button" [class.active]="theme() === 'compacto'" (click)="theme.set('compacto')">Compacto</button>
        </span>
        <label><input type="checkbox" [checked]="english()" (change)="english.set(!english())" /> Textos em inglês</label>
      </div>
      <div class="grid-box">
        <dg-grid
          [class]="'theme-' + theme()"
          [columns]="columns"
          [data]="orders"
          [rowHeight]="theme() === 'compacto' ? 28 : 40"
          [rowClass]="isLate"
          [texts]="texts()"
        >
          <ng-template dgCell="cliente" let-value>
            <span class="who"><span class="avatar">{{ initials(value) }}</span>{{ value }}</span>
          </ng-template>
          <ng-template dgCell="total" let-value>
            <span class="bar-cell">
              <span class="bar" [style.width.%]="min(100, (value / max) * 100)"></span>
              <span class="bar-text">{{ brl(value) }}</span>
            </span>
          </ng-template>
          <ng-template dgCell="pago" let-value>
            <span class="badge" [class.ok]="value">{{ value ? 'Pago' : 'Pendente' }}</span>
          </ng-template>
        </dg-grid>
      </div>
    </demo-page>
  `,
  styles: `
    .theme-verde {
      --dg-accent: #16a34a;
      --dg-accent-soft: #dcfce7;
      --dg-header-bg: #f0fdf4;
      --dg-selected-bg: #dcfce7;
    }
    .theme-compacto {
      --dg-font-size: 12px;
      --dg-cell-px: 6px;
    }
    .who {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #e0e7ff;
      color: #3730a3;
      font-size: 10px;
      font-weight: 700;
    }
    .bar-cell {
      position: relative;
      display: block;
      width: 100%;
      text-align: right;
    }
    .bar {
      position: absolute;
      top: 50%;
      left: 0;
      height: 6px;
      margin-top: -3px;
      border-radius: 3px;
      background: color-mix(in srgb, var(--dg-accent) 35%, transparent);
    }
    .bar-text {
      position: relative;
    }
  `,
})
export default class CustomizePage {
  protected readonly orders = generateOrders(5_000);
  /** Referência da barra: o percentil 90 (os maiores pedidos enchem a barra). */
  protected readonly max = [...this.orders.map((o) => o.total)].sort((a, b) => a - b)[Math.floor(this.orders.length * 0.9)];
  protected readonly theme = signal<Theme>('padrao');
  protected readonly english = signal(false);
  protected readonly texts = computed(() => (this.english() ? ENGLISH : {}));
  protected readonly isLate = (row: Order) => (!row.pago && row.total > 20_000 ? 'row-alert' : undefined);
  protected readonly initials = (name: string) =>
    name
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('');
  protected readonly min = Math.min;
  protected readonly brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: '#', type: 'number', width: 80 },
    { field: 'cliente', header: 'Cliente', width: 220 },
    { field: 'cidade', header: 'Cidade' },
    { field: 'quantidade', header: 'Qtd.', type: 'number', width: 90, cellClass: (v) => ((v as number) >= 15 ? 'qtd-alta' : undefined) },
    { field: 'total', header: 'Total', type: 'number', numberFormat: BRL, width: 200 },
    { field: 'pago', header: 'Status', type: 'boolean', width: 110 },
  ];
  protected readonly code = [
    {
      label: 'HTML',
      code: `<dg-grid [columns]="columns" [data]="pedidos" [rowClass]="atrasado" [rowHeight]="40">
  <ng-template dgCell="cliente" let-value>
    <span class="avatar">{{ iniciais(value) }}</span> {{ value }}
  </ng-template>
  <ng-template dgCell="total" let-value let-row="row">
    <span class="bar" [style.width.%]="value / max * 100"></span> {{ value | currency: 'BRL' }}
  </ng-template>
  <ng-template dgCell="pago" let-value>
    <span class="badge" [class.ok]="value">{{ value ? 'Pago' : 'Pendente' }}</span>
  </ng-template>
</dg-grid>`,
    },
    {
      label: 'TS',
      code: `atrasado = (p: Pedido) => (!p.pago && p.total > 20_000 ? 'row-alert' : undefined);

columns: ColumnDef<Pedido>[] = [
  { field: 'quantidade', header: 'Qtd.', type: 'number',
    cellClass: (v) => (v >= 15 ? 'qtd-alta' : undefined) },
  // ...
];

// Textos: por grid
// <dg-grid [texts]="{ quickFilterPlaceholder: 'Search…', columns: 'Columns' }" />
// ou para todos os grids, no app.config.ts:
provideDataGrid({ locale: 'en-US', texts: { quickFilterPlaceholder: 'Search…' } })`,
    },
    {
      label: 'CSS',
      code: `/* Tema por variáveis CSS: no próprio dg-grid, numa classe dele ou em qualquer ancestral */
.meu-tema {
  --dg-accent: #16a34a;
  --dg-accent-soft: #dcfce7;
  --dg-header-bg: #f0fdf4;
  --dg-selected-bg: #dcfce7;
  --dg-font-size: 13px;
}

/* Tema escuro: classe dg-dark no dg-grid ou em qualquer ancestral */
<html class="dg-dark">`,
    },
  ];
}
