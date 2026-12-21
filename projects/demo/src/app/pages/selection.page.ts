import { Component, computed, signal } from '@angular/core';
import { ColumnDef, CopyResult, DataGrid, SelectionMode } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

@Component({
  imports: [DemoPage, DataGrid],
  template: `
    <demo-page title="Seleção e cópia" [code]="code">
      <div intro>
        <p>
          Clique numa linha para selecioná-la (Ctrl alterna, Shift seleciona o intervalo). Clicar de novo numa
          célula da linha marcada entra no <strong>modo célula</strong>. <strong>Ctrl+C</strong> copia a linha
          (ou a célula) separada por tabulações, pronta para colar no Excel.
        </p>
        <p>Teclado: setas, PageUp/Down, Home/End, Espaço seleciona, Shift+setas estende, Ctrl+A seleciona tudo, Esc limpa.</p>
      </div>
      <div controls>
        <span class="seg">
          @for (m of modes; track m) {
            <button type="button" [class.active]="mode() === m" (click)="mode.set(m)">{{ m }}</button>
          }
        </span>
        <label><input type="checkbox" [checked]="checkboxes()" (change)="checkboxes.set(!checkboxes())" /> Checkboxes</label>
        <label><input type="checkbox" [checked]="withHeaders()" (change)="withHeaders.set(!withHeaders())" /> Copiar com cabeçalhos</label>
      </div>
      <div class="side-by-side">
        <div class="grid-box">
          <dg-grid
            [columns]="columns"
            [data]="orders"
            [selectionMode]="mode()"
            [showCheckboxes]="checkboxes()"
            [copyWithHeaders]="withHeaders()"
            [rowId]="orderId"
            [(selection)]="selected"
            (copied)="lastCopy.set($event)"
          />
        </div>
        <div class="panel">
          <h3>Selecionados ({{ selected().length }})</h3>
          <p>Total: <strong>{{ total() }}</strong></p>
          <p class="muted">{{ ids() }}</p>
          @if (lastCopy(); as c) {
            <h3>Última cópia ({{ c.kind === 'cell' ? 'célula' : c.rows + ' linha(s)' }})</h3>
            <pre>{{ c.text }}</pre>
          }
        </div>
      </div>
    </demo-page>
  `,
})
export default class SelectionPage {
  protected readonly orders = generateOrders(5_000);
  protected readonly modes: SelectionMode[] = ['multiple', 'single', 'none'];
  protected readonly mode = signal<SelectionMode>('multiple');
  protected readonly checkboxes = signal(true);
  protected readonly withHeaders = signal(false);
  protected readonly selected = signal<readonly Order[]>([]);
  protected readonly lastCopy = signal<CopyResult | null>(null);
  protected readonly orderId = (o: Order) => o.id;
  protected readonly total = computed(() =>
    this.selected()
      .reduce((s, o) => s + o.total, 0)
      .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
  );
  protected readonly ids = computed(() => {
    const ids = this.selected().map((o) => '#' + o.id);
    return ids.length > 12 ? ids.slice(0, 12).join(', ') + ` … +${ids.length - 12}` : ids.join(', ');
  });
  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: '#', type: 'number', width: 80 },
    { field: 'cliente', header: 'Cliente', width: 180 },
    { field: 'cidade', header: 'Cidade' },
    { field: 'produto', header: 'Produto', width: 170 },
    { field: 'total', header: 'Total', type: 'number', numberFormat: BRL },
    { field: 'pago', header: 'Pago', type: 'boolean', width: 90 },
  ];
  protected readonly code = [
    {
      label: 'HTML',
      code: `<dg-grid
  [columns]="columns"
  [data]="pedidos"
  selectionMode="multiple"      <!-- 'none' | 'single' | 'multiple' -->
  [showCheckboxes]="true"
  [copyWithHeaders]="false"
  [rowId]="pedidoId"            <!-- chave estável: a seleção sobrevive a filtros e recargas -->
  [(selection)]="selecionados"
  (copied)="copiou($event)"
/>`,
    },
    {
      label: 'TS',
      code: `selecionados = signal<readonly Pedido[]>([]);
pedidoId = (p: Pedido) => p.id;

total = computed(() => this.selecionados().reduce((s, p) => s + p.total, 0));

// API: grid.selectAll(), grid.clearSelection(), grid.copyToClipboard()`,
    },
  ];
}
