import { Component } from '@angular/core';
import { ColumnDef, DataGrid } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

@Component({
  imports: [DemoPage, DataGrid],
  template: `
    <demo-page title="Básico" [code]="code">
      <div intro>
        <p>
          O mínimo para começar: uma lista de colunas e um array de dados. Sem configurar mais nada você já tem
          ordenação (clique no cabeçalho), filtro (funil), busca, redimensionar e reordenar colunas, agrupar
          arrastando o cabeçalho para a faixa de cima e exportar CSV.
        </p>
        <p>O <code>type</code> da coluna define alinhamento, formatação, ordenação e o tipo de filtro.</p>
      </div>
      <div class="grid-box">
        <dg-grid [columns]="columns" [data]="orders" />
      </div>
    </demo-page>
  `,
})
export default class BasicPage {
  protected readonly orders = generateOrders(1_000);
  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: '#', type: 'number', width: 80 },
    { field: 'cliente', header: 'Cliente', width: 180 },
    { field: 'cidade', header: 'Cidade' },
    { field: 'uf', header: 'UF', width: 70, align: 'center' },
    { field: 'produto', header: 'Produto', width: 180 },
    { field: 'quantidade', header: 'Qtd.', type: 'number', width: 90 },
    { field: 'total', header: 'Total', type: 'number', numberFormat: BRL },
    { field: 'data', header: 'Data', type: 'date', width: 120 },
    { field: 'pago', header: 'Pago', type: 'boolean', width: 90 },
  ];
  protected readonly code = [
    { label: 'HTML', code: `<dg-grid [columns]="columns" [data]="pedidos" />` },
    {
      label: 'TS',
      code: `const BRL = { style: 'currency', currency: 'BRL' };

columns: ColumnDef<Pedido>[] = [
  { field: 'id', header: '#', type: 'number', width: 80 },
  { field: 'cliente', header: 'Cliente', width: 180 },
  { field: 'cidade', header: 'Cidade' },
  { field: 'uf', header: 'UF', width: 70, align: 'center' },
  { field: 'produto', header: 'Produto', width: 180 },
  { field: 'quantidade', header: 'Qtd.', type: 'number', width: 90 },
  { field: 'total', header: 'Total', type: 'number', numberFormat: BRL },
  { field: 'data', header: 'Data', type: 'date', width: 120 },
  { field: 'pago', header: 'Pago', type: 'boolean', width: 90 },
];`,
    },
  ];
}
