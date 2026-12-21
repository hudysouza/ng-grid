import { Component, computed, effect, signal } from '@angular/core';
import { CellEditEvent, DataGrid, DgCellDef, DgDetailDef, GridState, LocalStorageViewStore, ServerDataSource } from '@hudysouza/ng-grid';
import { generateOrders, ITEM_COLUMNS, Order, ORDER_COLUMNS, orderItems } from '../data';
import { createFakeDistinct, createFakeServer } from '../fake-server';

type Tab = 'client' | 'server';

/** Visões de exemplo, criadas na primeira vez que a demo abre. */
function seedViews(): void {
  const store = new LocalStorageViewStore();
  if (store.load('pedidos').views.length) return;
  store.save('pedidos', {
    defaultId: null,
    views: [
      {
        id: 'pendentes-20k',
        name: 'Pendentes acima de R$ 20 mil',
        state: {
          filters: [
            { field: 'pago', values: ['false'] },
            { field: 'total', op: 'gt', value: '20000' },
          ],
          sort: [{ field: 'total', dir: 'desc' }],
          hidden: ['valorUnit', 'quantidade'],
        },
      },
      {
        id: 'por-uf',
        name: 'Vendas por UF e categoria',
        state: {
          groupBy: ['uf', 'categoria'],
          expandDefault: false,
          sort: [{ field: 'total', dir: 'desc' }],
          pinned: { pago: null },
        },
      },
    ],
  });
}

function loadState(key: string): Partial<GridState> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
}

@Component({
  selector: 'demo-full',
  imports: [DataGrid, DgCellDef, DgDetailDef],
  templateUrl: './full.page.html',
  styleUrl: './full.page.scss',
})
export default class FullPage {
  protected readonly columns = ORDER_COLUMNS;
  protected readonly itemColumns = ITEM_COLUMNS;
  protected readonly itemsOf = orderItems;
  protected readonly tab = signal<Tab>('client');
  protected readonly selected = signal<readonly Order[]>([]);
  protected readonly serverSelected = signal<readonly Order[]>([]);
  protected readonly selectedTotal = computed(() =>
    (this.lastEdit(), this.selected())
      .reduce((sum, o) => sum + o.total, 0)
      .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
  );
  protected readonly orderId = (o: Order) => o.id;
  protected readonly opened = signal<Order | null>(null);
  protected readonly lastEdit = signal<CellEditEvent<Order> | null>(null);
  protected onEdit(e: CellEditEvent<Order>): void {
    // Aqui iria o PATCH para o backend; em caso de erro: e.revert().
    this.lastEdit.set(e);
  }

  // Modo cliente: 100 mil linhas em memória.
  protected readonly orders = signal(generateOrders(100_000));
  protected readonly clientState = signal<Partial<GridState>>(loadState('demo.client'));
  protected readonly clientView = signal<string | null>(localStorage.getItem('demo.clientView'));

  // Modo servidor: 1 milhão de linhas "no backend", carregadas em blocos.
  private serverSource: ServerDataSource<Order> | null = null;
  protected readonly server = computed(() => {
    if (this.tab() !== 'server') return null;
    if (!this.serverSource) {
      const rows = generateOrders(1_000_000, 7);
      this.serverSource = new ServerDataSource(createFakeServer(rows, ORDER_COLUMNS), {
        blockSize: 200,
        distinct: createFakeDistinct(rows, ORDER_COLUMNS),
      });
    }
    return this.serverSource;
  });
  protected readonly serverState = signal<Partial<GridState>>(loadState('demo.server'));

  protected readonly isLate = (row: Order) => (!row.pago && row.total > 20_000 ? 'row-alert' : undefined);

  constructor() {
    seedViews();
    // Persiste o layout (ordem, larguras, filtros, agrupamento...) entre recarregamentos.
    let timer: ReturnType<typeof setTimeout>;
    effect(() => {
      const client = this.clientState();
      const server = this.serverState();
      const view = this.clientView();
      clearTimeout(timer);
      timer = setTimeout(() => {
        localStorage.setItem('demo.client', JSON.stringify(client));
        localStorage.setItem('demo.server', JSON.stringify(server));
        if (view) localStorage.setItem('demo.clientView', view);
        else localStorage.removeItem('demo.clientView');
      }, 300);
    });
  }

  protected reset(): void {
    if (this.tab() === 'client') {
      this.clientState.set({});
      this.clientView.set(null);
    }
    else this.serverState.set({});
  }
}
