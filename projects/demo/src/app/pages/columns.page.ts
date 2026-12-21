import { Component, computed, signal } from '@angular/core';
import { ColumnDef, DataGrid } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

@Component({
  imports: [DemoPage, DataGrid],
  template: `
    <demo-page title="Colunas e bandas" [code]="code">
      <div intro>
        <ul>
          <li><strong>Bandas</strong>: cabeçalhos agrupados em vários níveis (<code>band</code>). Colunas vizinhas da mesma banda se unem; ao mover uma coluna para fora, a banda se divide.</li>
          <li><strong>Fixar</strong> à esquerda/direita (<code>pinned</code>, ou pelo menu ⋮ da coluna): continuam visíveis ao rolar na horizontal.</li>
          <li><strong>Reordenar</strong> arrastando o cabeçalho, <strong>redimensionar</strong> pela borda (duplo clique ajusta ao conteúdo).</li>
          <li><strong>Menu da coluna</strong> (⋮ ou clique direito): ordenar, fixar, agrupar, ajustar largura, ocultar. "Colunas ▾" na barra mostra/oculta.</li>
        </ul>
      </div>
      <div controls>
        <label><input type="checkbox" [checked]="bands()" (change)="bands.set(!bands())" /> Bandas</label>
        <label><input type="checkbox" [checked]="pins()" (change)="pins.set(!pins())" /> Colunas fixas</label>
        <label><input type="checkbox" [checked]="fit()" (change)="fit.set(!fit())" /> Esticar para ocupar a largura</label>
      </div>
      <div class="grid-box">
        <dg-grid [columns]="columns()" [data]="orders" [fitColumns]="fit()" />
      </div>
    </demo-page>
  `,
})
export default class ColumnsPage {
  protected readonly orders = generateOrders(5_000);
  protected readonly bands = signal(true);
  protected readonly pins = signal(true);
  protected readonly fit = signal(false);
  protected readonly columns = computed<ColumnDef<Order>[]>(() => {
    const b = this.bands();
    const p = this.pins();
    return [
      { field: 'id', header: '#', type: 'number', width: 80, pinned: p ? 'left' : undefined, reorderable: false },
      { field: 'cliente', header: 'Cliente', width: 180, band: b ? ['Pedido', 'Cliente'] : undefined },
      { field: 'cidade', header: 'Cidade', band: b ? ['Pedido', 'Cliente'] : undefined },
      { field: 'uf', header: 'UF', width: 70, align: 'center', band: b ? ['Pedido', 'Cliente'] : undefined },
      { field: 'categoria', header: 'Categoria', band: b ? ['Pedido', 'Produto'] : undefined },
      { field: 'produto', header: 'Produto', width: 170, band: b ? ['Pedido', 'Produto'] : undefined },
      { field: 'vendedor.nome', header: 'Vendedor', band: b ? 'Pedido' : undefined, hidden: true },
      { field: 'quantidade', header: 'Qtd.', type: 'number', width: 90, band: b ? 'Valores' : undefined },
      { field: 'valorUnit', header: 'Valor unit.', type: 'number', numberFormat: BRL, band: b ? 'Valores' : undefined },
      { field: 'total', header: 'Total', type: 'number', numberFormat: BRL, band: b ? 'Valores' : undefined },
      { field: 'data', header: 'Data', type: 'date', width: 120, resizable: false },
      { field: 'pago', header: 'Pago', type: 'boolean', width: 90, pinned: p ? 'right' : undefined },
    ];
  });
  protected readonly code = [
    {
      label: 'TS',
      code: `columns: ColumnDef<Pedido>[] = [
  { field: 'id', header: '#', pinned: 'left', reorderable: false },
  { field: 'cliente', header: 'Cliente', band: ['Pedido', 'Cliente'] },
  { field: 'cidade', header: 'Cidade', band: ['Pedido', 'Cliente'] },
  { field: 'uf', header: 'UF', band: ['Pedido', 'Cliente'] },
  { field: 'categoria', header: 'Categoria', band: ['Pedido', 'Produto'] },
  { field: 'produto', header: 'Produto', band: ['Pedido', 'Produto'] },
  { field: 'vendedor.nome', header: 'Vendedor', band: 'Pedido', hidden: true }, // oculta de início
  { field: 'quantidade', header: 'Qtd.', type: 'number', band: 'Valores' },
  { field: 'valorUnit', header: 'Valor unit.', type: 'number', band: 'Valores' },
  { field: 'total', header: 'Total', type: 'number', band: 'Valores' },
  { field: 'data', header: 'Data', type: 'date', resizable: false },
  { field: 'pago', header: 'Pago', type: 'boolean', pinned: 'right' },
  // também: sortable, filterable, groupable, menu: false, minWidth, width
];`,
    },
    { label: 'HTML', code: `<dg-grid [columns]="columns" [data]="pedidos" [fitColumns]="true" />` },
    {
      label: 'API',
      code: `grid.pinColumn('total', 'right');
grid.setColumnVisible('vendedor.nome', true);
grid.autoSizeColumn('cliente');   // ou autoSizeAllColumns()
grid.resetColumns();              // ordem, larguras, ocultas e fixas voltam ao padrão`,
    },
  ];
}
