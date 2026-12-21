import { Component, computed, signal } from '@angular/core';
import { CellEditEvent, ColumnDef, DataGrid, EditMode, RowEditEvent } from '@hudysouza/ng-grid';
import { BRL, CATEGORIAS, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';

/** Quantidade e valor unitário recalculam o total. */
function setAndRecalc(field: 'quantidade' | 'valorUnit') {
  return (row: Order, value: unknown) => {
    row[field] = Number(value);
    row.total = Math.round(row.quantidade * row.valorUnit * 100) / 100;
  };
}

const MODES: { mode: EditMode; label: string; help: string }[] = [
  {
    mode: 'cell',
    label: 'Célula',
    help: 'Uma célula por vez. Duplo clique, Enter, F2 ou comece a digitar. Enter grava e desce, Tab vai para a próxima, Esc cancela. Grava na hora.',
  },
  {
    mode: 'row',
    label: 'Linha',
    help: 'Duplo clique (ou Enter) abre a linha inteira. Tab circula entre os campos, Enter (ou "Salvar") grava a linha toda de uma vez, Esc cancela. A validação vê todos os campos juntos.',
  },
  {
    mode: 'grid',
    label: 'Grid inteiro',
    help: 'Clique em "✎ Editar" na barra: o grid vira uma planilha. As alterações ficam pendentes (em amarelo) até "Salvar"; "Descartar" desfaz tudo. Ctrl+Z desfaz a última.',
  },
];

@Component({
  imports: [DemoPage, DataGrid],
  template: `
    <demo-page title="Edição" [code]="code()">
      <div intro>
        <p>
          Com <code>[editable]="true"</code> todas as colunas ficam editáveis, e cada uma pode recusar com
          <code>editable: false</code> (aqui: <strong>#</strong> e <strong>Total</strong>, que é calculado). O editor
          segue o tipo: texto, número (formato brasileiro), data, lista de opções e sim/não.
        </p>
        <p>
          Também funciona: colar do Excel com Ctrl+V (várias linhas e colunas), Delete limpa, Ctrl+Z desfaz.
          Quantidade e valor unitário recalculam o total pelo <code>valueSetter</code>.
        </p>
      </div>
      <div controls>
        <span class="seg">
          @for (m of modes; track m.mode) {
            <button type="button" [class.active]="mode() === m.mode" (click)="setMode(m.mode)">{{ m.label }}</button>
          }
        </span>
        <span class="muted">{{ help() }}</span>
      </div>
      <div class="side-by-side">
        <div class="grid-box">
          <dg-grid
            [columns]="columns"
            [data]="orders"
            [editable]="true"
            [editMode]="mode()"
            [validateRow]="validateRow"
            (cellEdit)="onCellEdit($event)"
            (rowEdit)="onRowEdit($event)"
            (editsSave)="onSave($event)"
          />
        </div>
        <div class="panel">
          <h3>Eventos</h3>
          @if (!log().length) {
            <p class="muted">Edite algo para ver os eventos que a aplicação recebe.</p>
          }
          <ul class="log">
            @for (e of log(); track $index) {
              <li><span class="tag">{{ e.tag }}</span>{{ e.text }}</li>
            }
          </ul>
        </div>
      </div>
    </demo-page>
  `,
})
export default class EditingPage {
  protected readonly modes = MODES;
  protected readonly mode = signal<EditMode>('cell');
  protected readonly help = computed(() => MODES.find((m) => m.mode === this.mode())!.help);
  protected readonly orders = generateOrders(2_000);
  protected readonly log = signal<{ tag: string; text: string }[]>([]);

  protected readonly columns: ColumnDef<Order>[] = [
    { field: 'id', header: '#', type: 'number', width: 70, editable: false },
    { field: 'cliente', header: 'Cliente', width: 170, required: true },
    { field: 'cidade', header: 'Cidade', width: 140 },
    { field: 'categoria', header: 'Categoria', width: 130, options: CATEGORIAS, required: true },
    {
      field: 'quantidade', header: 'Qtd.', type: 'number', width: 80, required: true,
      valueSetter: setAndRecalc('quantidade'),
      validate: (v) => (Number.isInteger(v) && (v as number) > 0 ? null : 'Inteiro maior que zero.'),
    },
    {
      field: 'valorUnit', header: 'Valor unit.', type: 'number', width: 120, numberFormat: BRL, required: true,
      valueSetter: setAndRecalc('valorUnit'),
      validate: (v) => ((v as number) > 0 ? null : 'O valor deve ser positivo.'),
    },
    { field: 'total', header: 'Total', type: 'number', width: 130, numberFormat: BRL, editable: false },
    { field: 'data', header: 'Data', type: 'date', width: 130, required: true },
    { field: 'pago', header: 'Pago', type: 'boolean', width: 80 },
  ];

  /** Modo linha: validação que depende de mais de um campo. */
  protected readonly validateRow = (v: Record<string, unknown>) =>
    v['pago'] && (v['data'] as number) > Date.now() ? { data: 'Pedido pago não pode ter data futura.' } : null;

  protected setMode(mode: EditMode): void {
    this.mode.set(mode);
    this.log.set([]);
  }

  private describe(e: CellEditEvent<Order>): string {
    const fmt = (v: unknown) =>
      e.field === 'data' && typeof v === 'number'
        ? new Date(v).toLocaleDateString('pt-BR')
        : typeof v === 'number'
          ? v.toLocaleString('pt-BR')
          : v === true ? 'Sim' : v === false ? 'Não' : String(v ?? '∅');
    return `#${e.row.id} · ${e.column.header}: ${fmt(e.oldValue)} → ${fmt(e.newValue)}`;
  }

  private push(tag: string, text: string): void {
    this.log.update((l) => [{ tag, text }, ...l].slice(0, 30));
  }

  protected onCellEdit(e: CellEditEvent<Order>): void {
    // Aqui iria o PATCH para o backend; se falhar: e.revert().
    this.push(`cellEdit · ${e.source}`, this.describe(e));
  }

  protected onRowEdit(e: RowEditEvent<Order>): void {
    this.push('rowEdit', `#${e.row.id}: ${e.changes.length} campo(s) gravados juntos`);
  }

  protected onSave(changes: CellEditEvent<Order>[]): void {
    const rows = new Set(changes.map((c) => c.row)).size;
    this.push('editsSave', `${changes.length} alteração(ões) em ${rows} linha(s)`);
  }

  protected readonly code = computed(() => {
    const mode = this.mode();
    const event =
      mode === 'row'
        ? `\n  [validateRow]="validarLinha"\n  (rowEdit)="salvarLinha($event)"`
        : mode === 'grid'
          ? `\n  (editsSave)="salvarTudo($event)"`
          : `\n  (cellEdit)="salvarCelula($event)"`;
    const handler =
      mode === 'row'
        ? `// Modo linha: validação com todos os campos + um evento por linha gravada.
validarLinha = (v: Record<string, unknown>, row: Pedido) =>
  v['pago'] && v['data'] > Date.now()
    ? { data: 'Pedido pago não pode ter data futura.' }  // ou só uma mensagem (string)
    : null;

salvarLinha(e: RowEditEvent<Pedido>) {
  const patch = Object.fromEntries(e.changes.map((c) => [c.field, c.newValue]));
  this.api.patch(e.row.id, patch).subscribe({ error: () => e.changes.forEach((c) => c.revert()) });
}`
        : mode === 'grid'
          ? `// Modo grid: nada é gravado até "Salvar"; aí vem tudo de uma vez.
salvarTudo(changes: CellEditEvent<Pedido>[]) {
  this.api.salvarLote(changes.map((c) => ({ id: c.row.id, campo: c.field, valor: c.newValue })));
}

// Por código: grid.startEditing(), grid.saveEdits(), grid.discardEdits()
// ou [(editing)]="emEdicao" para controlar o modo de fora.`
          : `// Modo célula: um evento por célula, gravada na hora.
salvarCelula(e: CellEditEvent<Pedido>) {
  this.api.patch(e.row.id, { [e.field]: e.newValue }).subscribe({ error: () => e.revert() });
}`;
    return [
      {
        label: 'HTML',
        code: `<dg-grid
  [columns]="columns"
  [data]="pedidos"
  [editable]="true"
  editMode="${mode}"${event}
/>`,
      },
      {
        label: 'Colunas',
        code: `columns: ColumnDef<Pedido>[] = [
  { field: 'id', header: '#', editable: false },              // nunca editável
  { field: 'cliente', header: 'Cliente', required: true },
  { field: 'categoria', header: 'Categoria', options: CATEGORIAS }, // lista
  { field: 'quantidade', header: 'Qtd.', type: 'number',
    validate: (v) => (Number.isInteger(v) && v > 0 ? null : 'Inteiro maior que zero.'),
    valueSetter: (row, v) => { row.quantidade = v; row.total = row.quantidade * row.valorUnit; } },
  { field: 'total', header: 'Total', type: 'number', editable: false }, // calculado
  { field: 'data', header: 'Data', type: 'date' },
  { field: 'pago', header: 'Pago', type: 'boolean' },
  // editable também aceita uma função: editable: (row) => !row.fechado
];`,
      },
      { label: 'TS', code: handler },
    ];
  });
}
