import { ColumnDef } from '@hudysouza/ng-grid';

export interface Order {
  id: number;
  cliente: string;
  cidade: string;
  uf: string;
  categoria: string;
  produto: string;
  quantidade: number;
  valorUnit: number;
  total: number;
  data: number; // timestamp: mais leve que Date em listas enormes
  pago: boolean;
  vendedor: { nome: string };
}

const NOMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio', 'Gabriela', 'Heitor', 'Íris', 'João', 'Larissa', 'Márcio', 'Natália', 'Otávio', 'Paula', 'Rafael', 'Sofia', 'Tiago', 'Vitória', 'Yuri'];
const SOBRENOMES = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Ferreira', 'Almeida', 'Ribeiro', 'Gomes', 'Martins', 'Araújo', 'Barbosa'];
const CIDADES: [string, string][] = [
  ['São Paulo', 'SP'], ['Campinas', 'SP'], ['Santos', 'SP'], ['Rio de Janeiro', 'RJ'], ['Niterói', 'RJ'],
  ['Belo Horizonte', 'MG'], ['Uberlândia', 'MG'], ['Curitiba', 'PR'], ['Londrina', 'PR'], ['Porto Alegre', 'RS'],
  ['Florianópolis', 'SC'], ['Salvador', 'BA'], ['Recife', 'PE'], ['Fortaleza', 'CE'], ['Goiânia', 'GO'], ['Brasília', 'DF'],
];
const PRODUTOS: Record<string, [string, number][]> = {
  Eletrônicos: [['Notebook', 4200], ['Monitor 27"', 1500], ['Teclado mecânico', 380], ['Mouse sem fio', 120], ['Headset', 450]],
  Móveis: [['Cadeira ergonômica', 1900], ['Mesa em L', 1300], ['Estante', 600], ['Gaveteiro', 420]],
  Papelaria: [['Caderno', 25], ['Caneta (cx)', 40], ['Papel A4 (resma)', 32], ['Post-it', 15]],
  Alimentos: [['Café 1kg', 55], ['Água (fardo)', 18], ['Biscoitos', 9], ['Chá', 14]],
};
export const CATEGORIAS = Object.keys(PRODUTOS);
const VENDEDORES = ['Marina', 'Lucas', 'Renata', 'Paulo', 'Beatriz', 'André'];

/** PRNG com semente: sempre os mesmos dados. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrders(count: number, seed = 42): Order[] {
  const rnd = mulberry32(seed);
  const pick = <T>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
  const vendedores = VENDEDORES.map((nome) => ({ nome }));
  const start = new Date(2025, 0, 1).getTime();
  const span = 730 * 86_400_000;
  const out: Order[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const [cidade, uf] = pick(CIDADES);
    const categoria = pick(CATEGORIAS);
    const [produto, preco] = pick(PRODUTOS[categoria]);
    const quantidade = 1 + Math.floor(rnd() * 20);
    const valorUnit = Math.round(preco * (0.85 + rnd() * 0.3) * 100) / 100;
    const d = new Date(start + Math.floor(rnd() * span));
    out[i] = {
      id: i + 1,
      cliente: `${pick(NOMES)} ${pick(SOBRENOMES)}`,
      cidade,
      uf,
      categoria,
      produto,
      quantidade,
      valorUnit,
      total: Math.round(quantidade * valorUnit * 100) / 100,
      data: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
      pago: rnd() > 0.3,
      vendedor: pick(vendedores),
    };
  }
  return out;
}

export const BRL: Intl.NumberFormatOptions = { style: 'currency', currency: 'BRL' };

/** Quantidade e valor unitário recalculam o total. */
function setAndRecalc(field: 'quantidade' | 'valorUnit') {
  return (row: Order, value: unknown) => {
    row[field] = Number(value);
    row.total = Math.round(row.quantidade * row.valorUnit * 100) / 100;
  };
}

export const ORDER_COLUMNS: ColumnDef<Order>[] = [
  { field: 'id', header: '#', type: 'number', width: 90, pinned: 'left', groupable: false, filterValues: false, numberFormat: { useGrouping: false } },
  { field: 'cliente', header: 'Cliente', band: ['Pedido', 'Cliente'], width: 180, editable: true, required: true },
  { field: 'cidade', header: 'Cidade', band: ['Pedido', 'Cliente'], width: 150, editable: true },
  { field: 'uf', header: 'UF', band: ['Pedido', 'Cliente'], width: 70, align: 'center' },
  { field: 'categoria', header: 'Categoria', band: ['Pedido', 'Produto'], width: 130, editable: true, options: CATEGORIAS, required: true },
  { field: 'produto', header: 'Produto', band: ['Pedido', 'Produto'], width: 170 },
  { field: 'vendedor.nome', header: 'Vendedor', band: 'Pedido', width: 120 },
  {
    field: 'quantidade', header: 'Qtd.', band: 'Valores', type: 'number', width: 90, aggregate: 'sum',
    editable: (row) => !row.pago, required: true, valueSetter: setAndRecalc('quantidade'),
    validate: (v) => (Number.isInteger(v) && (v as number) > 0 ? null : 'Use um número inteiro maior que zero.'),
  },
  {
    field: 'valorUnit', header: 'Valor unit.', band: 'Valores', type: 'number', width: 120, numberFormat: BRL, aggregate: 'avg',
    editable: (row) => !row.pago, required: true, valueSetter: setAndRecalc('valorUnit'),
    validate: (v) => ((v as number) > 0 ? null : 'O valor deve ser positivo.'),
  },
  { field: 'total', header: 'Total', band: 'Valores', type: 'number', width: 140, numberFormat: BRL, aggregate: 'sum' },
  { field: 'data', header: 'Data', type: 'date', width: 120, editable: true, required: true },
  { field: 'pago', header: 'Status', type: 'boolean', width: 110, pinned: 'right', editable: true },
];

// ---------- Itens do pedido (para o detalhe) ----------

export interface OrderItem {
  seq: number;
  produto: string;
  quantidade: number;
  valorUnit: number;
  total: number;
  entregue: boolean;
}

const itemsCache = new WeakMap<Order, OrderItem[]>();

/** Itens determinísticos por pedido (o mesmo pedido sempre tem os mesmos itens). */
export function orderItems(order: Order): OrderItem[] {
  let items = itemsCache.get(order);
  if (!items) {
    const rnd = mulberry32(order.id * 7919);
    const catalog = PRODUTOS[order.categoria] ?? PRODUTOS['Papelaria'];
    const count = 2 + Math.floor(rnd() * 6);
    items = Array.from({ length: count }, (_, i) => {
      const [produto, base] = i === 0 ? [order.produto, order.valorUnit] : catalog[Math.floor(rnd() * catalog.length)];
      const quantidade = 1 + Math.floor(rnd() * 10);
      const valorUnit = Math.round(base * (0.9 + rnd() * 0.2) * 100) / 100;
      return { seq: i + 1, produto, quantidade, valorUnit, total: Math.round(quantidade * valorUnit * 100) / 100, entregue: rnd() > 0.4 };
    });
    itemsCache.set(order, items);
  }
  return items;
}

export const ITEM_COLUMNS: ColumnDef<OrderItem>[] = [
  { field: 'seq', header: 'Item', type: 'number', width: 70 },
  { field: 'produto', header: 'Produto', width: 200, editable: true },
  { field: 'quantidade', header: 'Qtd.', type: 'number', width: 80, aggregate: 'sum', editable: true },
  { field: 'valorUnit', header: 'Valor unit.', type: 'number', width: 120, numberFormat: BRL },
  { field: 'total', header: 'Total', type: 'number', width: 130, numberFormat: BRL, aggregate: 'sum' },
  { field: 'entregue', header: 'Entregue', type: 'boolean', width: 100, editable: true },
];
