import { Component, signal } from '@angular/core';
import { ColumnDef, DataGrid, DgDetailDef } from '@hudysouza/ng-grid';
import { BRL, generateOrders, ITEM_COLUMNS, Order, orderItems } from '../data';
import { DemoPage } from '../shared/demo-page';

@Component({
  imports: [DemoPage, DataGrid, DgDetailDef],
  template: `
    <demo-page title="Detalhe da linha" [code]="code">
      <div intro>
        <p>
          Com um <code>&lt;ng-template dgDetail&gt;</code>, aparece o botão › em cada linha; o painel abre logo abaixo
          e aceita qualquer conteúdo, inclusive outro <code>dg-grid</code> (com seus próprios filtros, edição e cópia).
          No teclado: → abre, ← fecha.
        </p>
        <p>A rolagem virtual continua funcionando com quantos painéis estiverem abertos, e o painel acompanha a linha ao ordenar e filtrar.</p>
      </div>
      <div controls>
        Altura do painel:
        <span class="seg">
          @for (h of heights; track h) {
            <button type="button" [class.active]="height() === h" (click)="height.set(h)">{{ h }} px</button>
          }
        </span>
        <label><input type="checkbox" [checked]="onlyBig()" (change)="onlyBig.set(!onlyBig())" /> Só pedidos com 5 itens ou mais</label>
      </div>
      <div class="grid-box tall">
        <dg-grid [columns]="columns" [data]="orders" [detailHeight]="height()" [hasDetail]="onlyBig() ? isBig : null">
          <ng-template dgDetail let-o let-close="close">
            <div class="detail">
              <dl class="detail-info">
                <dt>Pedido</dt><dd>#{{ o.id }}</dd>
                <dt>Cliente</dt><dd>{{ o.cliente }}</dd>
                <dt>Cidade</dt><dd>{{ o.cidade }}/{{ o.uf }}</dd>
                <dt>Vendedor</dt><dd>{{ o.vendedor.nome }}</dd>
                <dd><button type="button" class="link" (click)="close()">Fechar</button></dd>
              </dl>
              <dg-grid class="detail-grid" [columns]="itemColumns" [data]="itemsOf(o)" [showToolbar]="false" [showGroupPanel]="false" [rowHeight]="30" />
            </div>
          </ng-template>
        </dg-grid>
      </div>
    </demo-page>
  `,
})
export default class DetailPage {
  protected readonly orders = generateOrders(10_000);
  protected readonly heights = [200, 280, 360];
  protected readonly height = signal(280);
  protected readonly onlyBig = signal(false);
  protected readonly itemColumns = ITEM_COLUMNS;
  protected readonly itemsOf = orderItems;
  protected readonly isBig = (o: Order) => orderItems(o).length >= 5;
  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: '#', type: 'number', width: 80 },
    { field: 'cliente', header: 'Cliente', width: 200 },
    { field: 'cidade', header: 'Cidade' },
    { field: 'categoria', header: 'Categoria' },
    { field: 'total', header: 'Total', type: 'number', numberFormat: BRL },
    { field: 'data', header: 'Data', type: 'date', width: 120 },
  ];
  protected readonly code = [
    {
      label: 'HTML',
      code: `<dg-grid
  [columns]="columns"
  [data]="pedidos"
  [detailHeight]="280"          <!-- fixa ou (row) => número -->
  [hasDetail]="temItens"        <!-- opcional: quais linhas têm detalhe -->
  (detailToggle)="abriu($event)"
>
  <ng-template dgDetail let-pedido let-close="close">
    <h4>Itens do pedido #{{ pedido.id }}</h4>
    <dg-grid [columns]="colunasItens" [data]="pedido.itens" [showToolbar]="false" />
    <button (click)="close()">Fechar</button>
  </ng-template>
</dg-grid>`,
    },
    {
      label: 'TS',
      code: `temItens = (p: Pedido) => p.itens.length > 0;

// API: grid.expandDetail(row), grid.collapseDetail(row),
//      grid.toggleDetail(row), grid.collapseAllDetails()`,
    },
  ];
}
