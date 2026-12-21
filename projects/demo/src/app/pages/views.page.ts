import { Component, effect, signal } from '@angular/core';
import { ColumnDef, DataGrid, GridState, LocalStorageViewStore } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

const KEY = 'exemplo-visoes';

/** Visões de exemplo na primeira visita. */
function seed(): void {
  const store = new LocalStorageViewStore();
  if (store.load(KEY).views.length) return;
  store.save(KEY, {
    defaultId: null,
    views: [
      {
        id: 'pendentes',
        name: 'Pendentes acima de R$ 5 mil',
        state: { filters: [{ field: 'pago', values: ['false'] }, { field: 'total', op: 'gt', value: '5000' }], sort: [{ field: 'total', dir: 'desc' }] },
      },
      { id: 'por-uf', name: 'Vendas por UF', state: { groupBy: ['uf'], expandDefault: false, hidden: ['cidade'] } },
    ],
  });
}

function load(): Partial<GridState> {
  try {
    return JSON.parse(localStorage.getItem('demo.views.state') ?? '{}');
  } catch {
    return {};
  }
}

@Component({
  imports: [DemoPage, DataGrid],
  template: `
    <demo-page title="Visões salvas" [code]="code">
      <div intro>
        <p>
          Com <code>viewsKey</code> aparece o seletor "Visão" na barra: o usuário salva o layout atual com um nome
          (colunas, filtros, ordenação, agrupamento) e troca entre visões. Um "•" indica que a visão ativa foi
          alterada. Dá para renomear, excluir e escolher a visão que abre por padrão.
        </p>
        <p>Além disso, o estado atual é salvo no navegador: recarregue a página e o layout continua como você deixou.</p>
      </div>
      <div controls>
        <button type="button" class="btn" (click)="reset()">Apagar visões e estado deste exemplo</button>
      </div>
      <div class="grid-box">
        <dg-grid [columns]="columns" [data]="orders" viewsKey="exemplo-visoes" [(state)]="state" [(activeView)]="view" />
      </div>
    </demo-page>
  `,
})
export default class ViewsPage {
  protected readonly orders = generateOrders(10_000);
  protected readonly state = signal<Partial<GridState>>(load());
  protected readonly view = signal<string | null>(localStorage.getItem('demo.views.active'));
  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: '#', type: 'number', width: 80 },
    { field: 'cliente', header: 'Cliente', width: 180 },
    { field: 'cidade', header: 'Cidade' },
    { field: 'uf', header: 'UF', width: 70, align: 'center' },
    { field: 'categoria', header: 'Categoria' },
    { field: 'total', header: 'Total', type: 'number', numberFormat: BRL, aggregate: 'sum' },
    { field: 'pago', header: 'Pago', type: 'boolean', width: 90 },
  ];

  constructor() {
    seed();
    effect(() => {
      localStorage.setItem('demo.views.state', JSON.stringify(this.state()));
      const v = this.view();
      if (v) localStorage.setItem('demo.views.active', v);
      else localStorage.removeItem('demo.views.active');
    });
  }

  protected reset(): void {
    localStorage.removeItem('dg-views:' + KEY);
    localStorage.removeItem('demo.views.state');
    localStorage.removeItem('demo.views.active');
    location.reload();
  }

  protected readonly code = [
    {
      label: 'HTML',
      code: `<dg-grid
  [columns]="columns"
  [data]="pedidos"
  viewsKey="pedidos"            <!-- liga o seletor de visões -->
  [(activeView)]="visaoAtiva"
  [(state)]="estado"            <!-- opcional: guardar o estado atual -->
/>`,
    },
    {
      label: 'TS',
      code: `estado = signal<Partial<GridState>>(JSON.parse(localStorage.getItem('pedidos') ?? '{}'));
visaoAtiva = signal<string | null>(null);

constructor() {
  effect(() => localStorage.setItem('pedidos', JSON.stringify(this.estado())));
}`,
    },
    {
      label: 'Backend',
      code: `// Por padrão as visões ficam no localStorage. Para guardar no servidor (por usuário/equipe):
@Injectable({ providedIn: 'root' })
export class VisoesApi implements GridViewStore {
  private http = inject(HttpClient);
  load(key: string) { return firstValueFrom(this.http.get<GridViewsData>(\`/api/visoes/\${key}\`)); }
  save(key: string, data: GridViewsData) { return firstValueFrom(this.http.put<void>(\`/api/visoes/\${key}\`, data)); }
}

// app.config.ts
providers: [{ provide: DG_VIEW_STORE, useExisting: VisoesApi }]`,
    },
  ];
}
