import { Component, computed, inject, signal } from '@angular/core';
import { ColumnDef, DataGrid, DgCellDef, GridClasses, GridState } from '@hudysouza/ng-grid';
import { BRL, generateOrders, Order } from '../data';
import { DemoPage } from '../shared/demo-page';
import { GridStyle } from '../shared/grid-style';

interface Primary {
  name: string;
  /** Classe só para a amostra (e para o Tailwind gerar a variável da cor). */
  swatch: string;
  value: string | null;
}

const PRIMARIES: Primary[] = [
  { name: 'blue', swatch: 'bg-blue-600', value: null },
  { name: 'indigo', swatch: 'bg-indigo-600', value: 'var(--color-indigo-600)' },
  { name: 'emerald', swatch: 'bg-emerald-600', value: 'var(--color-emerald-600)' },
  { name: 'rose', swatch: 'bg-rose-600', value: 'var(--color-rose-600)' },
  { name: 'amber', swatch: 'bg-amber-500', value: 'var(--color-amber-500)' },
];

const NEUTRALS = ['gray', 'slate', 'zinc', 'stone', 'neutral'] as const;
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** Utilitários por região: vencem o CSS do grid (que fica numa camada) sem `!important`. */
const CLASSES: GridClasses = {
  toolbar: 'bg-gray-50 dark:bg-gray-900/60 px-4 py-3',
  headerCell: 'uppercase text-[11px] tracking-wider font-medium',
  cell: 'tabular-nums',
  footer: 'text-xs px-4',
};

@Component({
  imports: [DemoPage, DataGrid, DgCellDef],
  template: `
    <demo-page title="Tailwind CSS" [code]="code">
      <div intro>
        <ul>
          <li>
            <strong>Tema</strong>: <code>&#64;import "@hudysouza/ng-grid/themes/tailwind.css"</code> liga as variáveis do grid ao seu
            Tailwind: cor <code>primary</code> (ou a primária do preset PrimeNG, via <code>tailwindcss-primeui</code>), tons
            <code>surface</code>/<code>gray</code>, raio e a variante <code>dark:</code> do projeto.
          </li>
          <li>
            <strong>Classes por região</strong> (<code>[classes]</code> ou <code>provideDataGrid(&#123; classes &#125;)</code>) e
            <code>headerClass</code>/<code>cellClass</code> por coluna. O CSS do grid fica na camada
            <code>components.dg-grid</code>, então utilitários vencem sem <code>!</code>.
          </li>
          <li>Sem Tailwind no projeto nada muda: o tema é opcional e as classes são só classes.</li>
        </ul>
      </div>
      <div controls>
        Estilo do grid:
        <span class="seg">
          <button type="button" [class.active]="style.name() === 'padrao'" (click)="style.name.set('padrao')">Padrão</button>
          <button type="button" [class.active]="style.name() === 'tailwind'" (click)="style.name.set('tailwind')">Tailwind</button>
        </span>
        @if (style.name() === 'tailwind') {
          <span class="swatches">
            Primária:
            @for (p of primaries; track p.name) {
              <button
                type="button"
                class="swatch {{ p.swatch }}"
                [class.active]="primary() === p"
                [attr.aria-label]="p.name"
                [title]="p.name"
                (click)="primary.set(p)"
              ></button>
            }
          </span>
        }
        @if (style.name() === 'tailwind') {
          <span class="swatches">
            Neutros:
            <span class="seg">
              @for (n of neutrals; track n) {
                <button type="button" [class.active]="neutral() === n" (click)="neutral.set(n)">{{ n }}</button>
              }
            </span>
          </span>
        }
        <label><input type="checkbox" [checked]="useClasses()" (change)="useClasses.set(!useClasses())" /> Classes utilitárias</label>
      </div>
      <div class="grid-box" [style]="paletteVars()">
        <dg-grid
          [columns]="columns()"
          [data]="orders"
          [(selection)]="selected"
          [(state)]="state" [classes]="useClasses() ? classes : null" selectionMode="multiple" [showCheckboxes]="true">
          <ng-template dgCell="pago" let-value>
            <span
              class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
              [class]="value
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'"
            >
              {{ value ? 'Pago' : 'Pendente' }}
            </span>
          </ng-template>
        </dg-grid>
      </div>
    </demo-page>
  `,
  styles: `
    .swatches {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .swatch {
      width: 20px;
      height: 20px;
      padding: 0;
      border: 2px solid transparent;
      border-radius: 50%;
      cursor: pointer;
      &.active {
        outline: 2px solid currentColor;
        outline-offset: 1px;
      }
    }
  `,
})
export default class TailwindPage {
  protected readonly style = inject(GridStyle);
  protected readonly orders = generateOrders(5_000);
  protected readonly primaries = PRIMARIES;
  protected readonly primary = signal(PRIMARIES[0]);
  protected readonly useClasses = signal(true);
  protected readonly neutrals = NEUTRALS;
  protected readonly neutral = signal<(typeof NEUTRALS)[number]>('gray');
  /** Começa com linhas selecionadas e uma coluna ordenada: é onde a cor primária aparece. */
  protected readonly selected = signal<readonly Order[]>([...this.orders].sort((a, b) => b.total - a.total).slice(1, 4));
  protected readonly state = signal<Partial<GridState>>({ sort: [{ field: 'total', dir: 'desc' }] });
  /** Simula a paleta do app: `--color-primary` e a escala `surface` (como o tailwindcss-primeui). */
  protected readonly paletteVars = computed(() => {
    const vars: Record<string, string> = {};
    const p = this.primary().value;
    if (p) vars['--color-primary'] = p;
    const n = this.neutral();
    if (n !== 'gray') {
      vars['--color-surface-0'] = '#fff';
      for (const step of STEPS) vars[`--color-surface-${step}`] = `var(--color-${n}-${step})`;
    }
    return vars;
  });
  protected readonly classes = CLASSES;

  protected readonly columns = computed<ColumnDef<Order>[]>(() => {
    const tw = this.useClasses();
    return [
      { field: 'id', header: '#', type: 'number', width: 80, numberFormat: { useGrouping: false } },
      { field: 'cliente', header: 'Cliente', width: 200, cellClass: tw ? 'font-medium text-gray-900 dark:text-white' : undefined },
      { field: 'cidade', header: 'Cidade', width: 150 },
      { field: 'categoria', header: 'Categoria', width: 140 },
      {
        field: 'quantidade', header: 'Qtd.', type: 'number', width: 90,
        cellClass: tw ? (v) => ((v as number) >= 15 ? 'text-rose-600 dark:text-rose-400 font-semibold' : undefined) : undefined,
      },
      {
        field: 'total', header: 'Total', type: 'number', numberFormat: BRL, width: 150,
        headerClass: tw ? 'text-primary' : undefined,
      },
      { field: 'pago', header: 'Status', type: 'boolean', width: 120, align: 'center' },
    ];
  });

  protected readonly code = [
    {
      label: 'tailwind.css',
      code: `@import "tailwindcss";
@plugin "tailwindcss-primeui";          /* opcional: cores do preset PrimeNG */
@custom-variant dark (&:where(.app-dark, .app-dark *));

@import "@hudysouza/ng-grid/themes/tailwind.css";     /* tema do grid */

/* Sem PrimeNG? Defina a primária no @theme (senão: blue-600) */
@theme {
  --color-primary: var(--color-indigo-600);
}`,
    },
    {
      label: 'HTML',
      code: `<dg-grid
  [columns]="columns"
  [data]="pedidos"
  [classes]="{
    toolbar: 'bg-gray-50 dark:bg-gray-900/60 px-4 py-3',
    headerCell: 'uppercase text-[11px] tracking-wider font-medium',
    cell: 'tabular-nums',
    footer: 'text-xs px-4',
  }"
>
  <ng-template dgCell="pago" let-value>
    <span class="rounded-full px-2 py-0.5 text-xs font-medium"
          [class]="value ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">
      {{ value ? 'Pago' : 'Pendente' }}
    </span>
  </ng-template>
</dg-grid>`,
    },
    {
      label: 'TS',
      code: `columns: ColumnDef<Pedido>[] = [
  { field: 'cliente', header: 'Cliente', cellClass: 'font-medium text-gray-900 dark:text-white' },
  { field: 'quantidade', header: 'Qtd.', type: 'number',
    cellClass: (v) => (v >= 15 ? 'text-rose-600 font-semibold' : undefined) },
  { field: 'total', header: 'Total', type: 'number', headerClass: 'text-primary' },
];

// Ou para todos os grids (app.config.ts):
provideDataGrid({
  classes: { headerCell: 'uppercase text-[11px] tracking-wider' },
})`,
    },
    {
      label: 'Regiões',
      code: `toolbar     barra (busca, colunas, CSV)
groupPanel  área "arraste para agrupar"
header      bloco do cabeçalho (bandas, títulos, filtros)
headerCell  cada título de coluna   (+ headerClass na coluna)
filterRow   linha de filtros
row         cada linha de dados     (+ rowClass por linha)
groupRow    linhas de grupo
cell        cada célula             (+ cellClass na coluna)
footer      rodapé`,
    },
  ];
}
