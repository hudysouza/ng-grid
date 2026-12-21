import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NAV } from '../app.routes';
import { DemoPage } from '../shared/demo-page';

@Component({
  imports: [DemoPage, RouterLink],
  template: `
    <demo-page title="ng-grid" [code]="code">
      <div intro>
        <p>
          Um grid de dados para Angular feito para escalar: de 100 linhas em memória a milhões no servidor, com
          filtros, agrupamento, seleção, edição, detalhe da linha, colunas fixas, bandas e visões salvas.
        </p>
        <p>Cada página abaixo mostra um recurso isolado, com o código de configuração logo depois do exemplo.</p>
      </div>
      <div class="cards">
        @for (group of nav; track group.label) {
          @for (item of group.items; track item.path) {
            @if (item.path) {
              <a class="card" [routerLink]="'/' + item.path">
                <strong>{{ item.label }}</strong>
                <span>{{ item.description }}</span>
              </a>
            }
          }
        }
      </div>
    </demo-page>
  `,
})
export default class OverviewPage {
  protected readonly nav = NAV;
  protected readonly code = [
    {
      label: 'app.config.ts',
      code: `import { provideDataGrid } from '@hudysouza/ng-grid';

export const appConfig: ApplicationConfig = {
  providers: [
    // Opcional: padrões globais (locale, altura da linha, textos...)
    provideDataGrid({ locale: 'pt-BR', rowHeight: 36 }),
  ],
};`,
    },
    {
      label: 'componente.ts',
      code: `import { DataGrid, ColumnDef } from '@hudysouza/ng-grid';

@Component({
  imports: [DataGrid],
  template: \`<dg-grid [columns]="columns" [data]="pedidos" />\`,
  styles: \`dg-grid { height: 500px; }\`,
})
export class PedidosComponent {
  columns: ColumnDef<Pedido>[] = [
    { field: 'id', header: '#', type: 'number' },
    { field: 'cliente', header: 'Cliente' },
    { field: 'total', header: 'Total', type: 'number' },
  ];
  pedidos = inject(PedidosService).lista();
}`,
    },
  ];
}
