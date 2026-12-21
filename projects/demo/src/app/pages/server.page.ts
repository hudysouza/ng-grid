import { Component, signal } from '@angular/core';
import { ColumnDef, DataGrid, ServerDataSource, ServerFetcher } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { createFakeDistinct, createFakeServer } from '../fake-server';
import { DemoPage } from '../shared/demo-page';

const COLUMNS: ColumnDef<Order>[] = [
  { field: 'id', header: '#', type: 'number', width: 100, filterValues: false, numberFormat: { useGrouping: false } },
  { field: 'cliente', header: 'Cliente', width: 180 },
  { field: 'cidade', header: 'Cidade' },
  { field: 'uf', header: 'UF', width: 70, align: 'center' },
  { field: 'categoria', header: 'Categoria' },
  { field: 'total', header: 'Total', type: 'number', numberFormat: BRL, aggregate: 'sum' },
  { field: 'data', header: 'Data', type: 'date', width: 120 },
];

@Component({
  imports: [DemoPage, DataGrid],
  template: `
    <demo-page title="Servidor (1 milhão de linhas)" [code]="code">
      <div intro>
        <p>
          Com <code>ServerDataSource</code> o grid não recebe os dados: ele pede ao seu backend só o pedaço que
          está na tela (em blocos), já com filtros, ordenação e agrupamento. Role rápido até o fim: os blocos são
          buscados sob demanda, guardados em cache e as requisições antigas são descartadas.
        </p>
        <p>
          Aqui o "backend" é simulado no navegador com 1 milhão de pedidos e 250 ms de latência. Ao lado, as
          requisições que o grid fez.
        </p>
      </div>
      <div class="side-by-side">
        <div class="grid-box tall">
          <dg-grid [columns]="columns" [dataSource]="source" />
        </div>
        <div class="panel">
          <h3>Requisições ({{ count() }})</h3>
          <ul class="log">
            @for (r of requests(); track $index) {
              <li>{{ r }}</li>
            }
          </ul>
        </div>
      </div>
    </demo-page>
  `,
})
export default class ServerPage {
  protected readonly columns = COLUMNS;
  protected readonly requests = signal<string[]>([]);
  protected readonly count = signal(0);
  protected readonly source: ServerDataSource<Order>;

  constructor() {
    const rows = generateOrders(1_000_000, 7);
    const backend = createFakeServer(rows, COLUMNS);
    // Embrulha o "backend" só para mostrar as requisições na tela.
    const logged: ServerFetcher<Order> = (req) => {
      const parts = [`linhas ${req.start.toLocaleString('pt-BR')}–${req.end.toLocaleString('pt-BR')}`];
      if (req.sort.length) parts.push('ordem: ' + req.sort.map((s) => `${s.field} ${s.dir}`).join(', '));
      if (req.filters.length) parts.push('filtros: ' + req.filters.map((f) => f.field).join(', '));
      if (req.groupBy.length) parts.push('grupos: ' + req.groupBy.join(' › '));
      if (req.quickFilter) parts.push(`busca: "${req.quickFilter}"`);
      this.count.update((n) => n + 1);
      this.requests.update((list) => [parts.join(' · '), ...list].slice(0, 40));
      return backend(req);
    };
    this.source = new ServerDataSource(logged, { blockSize: 200, distinct: createFakeDistinct(rows, COLUMNS) });
  }

  protected readonly code = [
    { label: 'HTML', code: `<dg-grid [columns]="columns" [dataSource]="pedidos" />` },
    {
      label: 'TS',
      code: `private http = inject(HttpClient);

pedidos = new ServerDataSource<Pedido>(
  // O grid chama com { start, end, sort, filters, quickFilter, groupBy, ... }
  (req) => this.http.post<ServerResponse<Pedido>>('/api/pedidos/consulta', req),
  {
    blockSize: 200,   // linhas por requisição
    maxBlocks: 50,    // blocos em cache
    // opcional: valores distintos para o filtro "por valores"
    distinct: (field, query) => this.http.post<DistinctValue[]>(\`/api/pedidos/distintos/\${field}\`, query),
  },
);

// Resposta esperada do backend:
// { rows: Pedido[] (ou linhas de grupo), total: number, filteredCount?: number, totalCount?: number }`,
    },
    {
      label: 'Backend (SQL)',
      code: `-- O ServerRequest vira uma consulta comum:
SELECT * FROM pedidos
WHERE uf IN ('SP', 'RJ')            -- filters (values)
  AND total > 1000                   -- filters (op / value)
ORDER BY total DESC                  -- sort
LIMIT 200 OFFSET 4000;               -- end - start / start

SELECT count(*) FROM pedidos WHERE ...;  -- total`,
    },
  ];
}
