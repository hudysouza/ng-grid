import { Component, signal } from '@angular/core';
import { ColumnDef, DataGrid, DgGroupCellDef, GridState } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

function weightedPrice(_values: unknown[], rows: readonly Order[]): number {
  const qty = rows.reduce((s, r) => s + r.quantidade, 0);
  return qty ? rows.reduce((s, r) => s + r.total, 0) / qty : 0;
}

@Component({
  imports: [DemoPage, DataGrid, DgGroupCellDef],
  template: `
    <demo-page title="Agrupamento e totais" [code]="code">
      <div intro>
        <p>
          Arraste cabeçalhos para a faixa acima do grid para agrupar (vários níveis; arraste os chips para mudar a
          ordem). Colunas com <code>aggregate</code> mostram o total de cada grupo: <code>sum</code>,
          <code>avg</code>, <code>min</code>, <code>max</code>, <code>count</code> ou uma função sua.
        </p>
      </div>
      <div controls>
        <span class="seg">
          <button type="button" [class.active]="preset() === 'uf'" (click)="apply('uf')">Por UF</button>
          <button type="button" [class.active]="preset() === 'uf-cat'" (click)="apply('uf-cat')">UF › Categoria</button>
          <button type="button" [class.active]="preset() === 'vend'" (click)="apply('vend')">Por vendedor</button>
          <button type="button" [class.active]="preset() === 'none'" (click)="apply('none')">Sem grupos</button>
        </span>
        <label><input type="checkbox" [checked]="customLabel()" (change)="customLabel.set(!customLabel())" /> Rótulo do grupo customizado</label>
      </div>
      <div class="grid-box tall">
        <dg-grid [columns]="columns" [data]="orders" [(state)]="state">
          @if (customLabel()) {
            <ng-template dgGroupCell let-g let-label="label">
              <strong>{{ label }}</strong>
              <span class="muted">· {{ g.count }} pedidos</span>
            </ng-template>
          }
        </dg-grid>
      </div>
    </demo-page>
  `,
})
export default class GroupingPage {
  protected readonly orders = generateOrders(50_000);
  protected readonly customLabel = signal(false);
  protected readonly preset = signal<'uf' | 'uf-cat' | 'vend' | 'none'>('uf-cat');
  protected readonly state = signal<Partial<GridState>>({ groupBy: ['uf', 'categoria'], expandDefault: false });
  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: 'Pedidos', type: 'number', width: 100, groupable: false, aggregate: 'count', numberFormat: { useGrouping: false } },
    { field: 'cliente', header: 'Cliente', width: 180 },
    { field: 'uf', header: 'UF', width: 70, align: 'center' },
    { field: 'categoria', header: 'Categoria' },
    { field: 'vendedor.nome', header: 'Vendedor' },
    { field: 'quantidade', header: 'Qtd.', type: 'number', width: 100, aggregate: 'sum' },
    // Agregação própria: preço médio ponderado pela quantidade.
    { field: 'valorUnit', header: 'Preço médio', type: 'number', numberFormat: BRL, width: 140, aggregate: weightedPrice },
    { field: 'total', header: 'Total', type: 'number', numberFormat: BRL, aggregate: 'sum', width: 160 },
    { field: 'pago', header: 'Pago', type: 'boolean', width: 90 },
  ];

  protected apply(preset: 'uf' | 'uf-cat' | 'vend' | 'none'): void {
    this.preset.set(preset);
    const groupBy = { uf: ['uf'], 'uf-cat': ['uf', 'categoria'], vend: ['vendedor.nome'], none: [] }[preset];
    this.state.update((s) => ({ ...s, groupBy, toggledGroups: [] }));
  }

  protected readonly code = [
    {
      label: 'HTML',
      code: `<dg-grid [columns]="columns" [data]="pedidos" [(state)]="state">
  <!-- opcional: rótulo próprio para as linhas de grupo -->
  <ng-template dgGroupCell let-g let-label="label">
    <strong>{{ label }}</strong> · {{ g.count }} pedidos
  </ng-template>
</dg-grid>`,
    },
    {
      label: 'TS',
      code: `state = signal<Partial<GridState>>({
  groupBy: ['uf', 'categoria'],   // níveis de agrupamento
  expandDefault: false,           // grupos começam fechados
});

columns: ColumnDef<Pedido>[] = [
  { field: 'id', header: 'Pedidos', groupable: false, aggregate: 'count' },
  { field: 'uf', header: 'UF' },
  { field: 'categoria', header: 'Categoria' },
  { field: 'quantidade', header: 'Qtd.', type: 'number', aggregate: 'sum' },
  // agregação própria: recebe os valores e as linhas do grupo
  { field: 'valorUnit', header: 'Preço médio', type: 'number', aggregate: weightedPrice },
  { field: 'total', header: 'Total', type: 'number', aggregate: 'sum' },
];

function weightedPrice(values: unknown[], rows: readonly Pedido[]) {
  const qtd = rows.reduce((s, r) => s + r.quantidade, 0);
  return qtd ? rows.reduce((s, r) => s + r.total, 0) / qtd : 0;
}`,
    },
  ];
}
