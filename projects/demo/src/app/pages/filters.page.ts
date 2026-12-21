import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { ColumnDef, DataGrid, GridState } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

@Component({
  imports: [DemoPage, DataGrid, JsonPipe],
  template: `
    <demo-page title="Filtros e busca" [code]="code">
      <div intro>
        <p>
          O funil no cabeçalho abre o filtro da coluna: <strong>por condição</strong> (contém, começa com, entre,
          maior que…, conforme o tipo) e <strong>por valores</strong>, com a lista de valores distintos e a contagem
          de cada um. Os valores de uma coluna respeitam os filtros das outras.
        </p>
        <p>
          O estado (filtros, ordenação, agrupamento, layout) é um objeto serializável com two-way binding:
          dá para começar com filtros prontos e salvar o estado onde quiser. Ele aparece ao lado, ao vivo.
        </p>
      </div>
      <div controls>
        <label><input type="checkbox" [checked]="filterRow()" (change)="filterRow.set(!filterRow())" /> Linha de filtros abaixo do cabeçalho</label>
        <button type="button" class="btn" (click)="state.set(initial)">Voltar ao estado inicial</button>
        <button type="button" class="btn" (click)="state.set({})">Limpar tudo</button>
      </div>
      <div class="side-by-side">
        <div class="grid-box">
          <dg-grid [columns]="columns" [data]="orders" [(state)]="state" [showFilterRow]="filterRow()" />
        </div>
        <div class="panel">
          <h3>state</h3>
          <pre>{{ state() | json }}</pre>
        </div>
      </div>
    </demo-page>
  `,
})
export default class FiltersPage {
  protected readonly orders = generateOrders(20_000);
  protected readonly filterRow = signal(false);
  protected readonly initial: Partial<GridState> = {
    filters: [
      { field: 'uf', values: ['SP', 'RJ'] },
      { field: 'total', op: 'gt', value: '1000' },
    ],
    sort: [{ field: 'total', dir: 'desc' }],
  };
  protected readonly state = signal<Partial<GridState>>(this.initial);
  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: '#', type: 'number', width: 80, filterValues: false },
    { field: 'cliente', header: 'Cliente', width: 180 },
    { field: 'cidade', header: 'Cidade' },
    { field: 'uf', header: 'UF', width: 80, align: 'center' },
    { field: 'categoria', header: 'Categoria' },
    { field: 'total', header: 'Total', type: 'number', numberFormat: BRL },
    { field: 'data', header: 'Data', type: 'date', width: 120 },
    { field: 'pago', header: 'Pago', type: 'boolean', width: 90 },
  ];
  protected readonly code = [
    {
      label: 'HTML',
      code: `<dg-grid
  [columns]="columns"
  [data]="pedidos"
  [(state)]="state"
  [showFilterRow]="false"
/>`,
    },
    {
      label: 'TS',
      code: `// Estado inicial: UF = SP ou RJ, total > 1000, ordenado por total (desc).
state = signal<Partial<GridState>>({
  filters: [
    { field: 'uf', values: ['SP', 'RJ'] },          // filtro por valores
    { field: 'total', op: 'gt', value: '1000' },    // filtro por condição
  ],
  sort: [{ field: 'total', dir: 'desc' }],
});

columns: ColumnDef<Pedido>[] = [
  // ids não fazem sentido na lista de valores: só filtro por condição
  { field: 'id', header: '#', type: 'number', filterValues: false },
  { field: 'cliente', header: 'Cliente' },
  { field: 'uf', header: 'UF' },
  { field: 'total', header: 'Total', type: 'number' },  // =, ≠, >, <, entre…
  { field: 'data', header: 'Data', type: 'date' },      // antes, depois, entre…
  { field: 'pago', header: 'Pago', type: 'boolean' },
  // filterable: false desliga o filtro da coluna
];

// Persistir: effect(() => localStorage.setItem('pedidos', JSON.stringify(this.state())));`,
    },
  ];
}
