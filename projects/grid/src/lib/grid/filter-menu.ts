import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { GridTexts } from '../core/config';
import { normalizeText } from '../core/filter-types';
import { DistinctValue, FilterItem, FilterType } from '../core/types';

/** Máximo de checkboxes renderizados de uma vez (a busca refina o resto). */
const MAX_VISIBLE_VALUES = 500;

export interface FilterMenuValue extends DistinctValue {
  label: string;
}

/**
 * Conteúdo do popup de filtro de uma coluna: condição + lista de valores distintos.
 * As mudanças ficam num rascunho e só valem ao clicar em "Aplicar" (ou Enter).
 */
@Component({
  selector: 'dg-filter-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'dg-filter-menu', '(keydown.enter)': 'onEnter($event)' },
  template: `
    <div class="dg-fm-title">{{ texts().filter }}: {{ label() }}</div>

    @if (type().editor !== 'boolean' && type().editor !== 'none') {
      <section class="dg-fm-section">
        <div class="dg-fm-heading">{{ texts().filterByCondition }}</div>
        <select class="dg-input dg-fm-op" [attr.aria-label]="texts().filterByCondition" (change)="op.set($any($event.target).value)">
          @for (o of type().operators; track o.key) {
            <option [value]="o.key" [selected]="o.key === op()">{{ o.label }}</option>
          }
        </select>
        @if (arity() >= 1) {
          <input
            class="dg-input dg-fm-value"
            [type]="inputType()"
            [placeholder]="texts().valuePlaceholder"
            [attr.aria-label]="texts().valuePlaceholder"
            [value]="v1()"
            (input)="v1.set($any($event.target).value)"
          />
        }
        @if (arity() === 2) {
          <input
            class="dg-input"
            [type]="inputType()"
            [placeholder]="texts().valueTo"
            [attr.aria-label]="texts().valueTo"
            [value]="v2()"
            (input)="v2.set($any($event.target).value)"
          />
        }
      </section>
    }

    @if (showValues()) {
      <section class="dg-fm-section">
        <div class="dg-fm-heading">{{ texts().filterByValues }}</div>
        <input
          type="search"
          class="dg-input dg-fm-search"
          [placeholder]="texts().searchValues"
          [attr.aria-label]="texts().searchValues"
          [value]="search()"
          (input)="search.set($any($event.target).value)"
        />
        <div class="dg-fm-actions">
          <button type="button" class="dg-link" (click)="selectAll()">{{ texts().selectAll }}</button>
          <button type="button" class="dg-link" (click)="clearSelection()">{{ texts().clearSelection }}</button>
        </div>

        @if (values(); as all) {
          <div class="dg-fm-list" role="listbox" aria-multiselectable="true">
            @for (v of shownValues(); track v.key) {
              <label class="dg-fm-item" role="option" [attr.aria-selected]="isChecked(v.key)">
                <input type="checkbox" [checked]="isChecked(v.key)" (change)="toggle(v.key)" />
                <span class="dg-fm-label" [class.dg-fm-blank]="v.key === ''">{{ v.label }}</span>
                @if (v.count !== undefined) {
                  <span class="dg-fm-count">{{ v.count }}</span>
                }
              </label>
            } @empty {
              <div class="dg-fm-note">{{ texts().noRows }}</div>
            }
          </div>
          @if (matchingValues().length > shownValues().length) {
            <div class="dg-fm-note">{{ texts().tooManyValues(shownValues().length, matchingValues().length) }}</div>
          }
          <div class="dg-fm-note">{{ texts().selectedCount(selectedCount(), all.length) }}</div>
        } @else {
          <div class="dg-fm-note">{{ texts().loading }}</div>
        }
      </section>
    }

    <footer class="dg-fm-footer">
      <button type="button" class="dg-btn" (click)="clearAll()">{{ texts().clear }}</button>
      <button type="button" class="dg-btn dg-btn-primary" [disabled]="selectedCount() === 0 && !!values()?.length" (click)="apply()">
        {{ texts().apply }}
      </button>
    </footer>
  `,
})
export class DgFilterMenu implements OnInit {
  readonly field = input.required<string>();
  readonly label = input('');
  readonly type = input.required<FilterType>();
  readonly item = input<FilterItem | undefined>();
  readonly texts = input.required<GridTexts>();
  readonly showValues = input(true);
  /** Carrega os valores distintos (já com rótulo). */
  readonly loadValues = input<() => Promise<FilterMenuValue[]>>();

  /** Emite o filtro novo (null = sem filtro). */
  readonly applied = output<FilterItem | null>();

  protected readonly op = linkedSignal(() => this.item()?.op ?? this.type().defaultOp);
  protected readonly v1 = linkedSignal(() => this.item()?.value ?? '');
  protected readonly v2 = linkedSignal(() => this.item()?.value2 ?? '');
  /** null = todos selecionados (sem filtro por valores). */
  protected readonly selected = linkedSignal<Set<string> | null>(() => {
    const values = this.item()?.values;
    return values ? new Set(values) : null;
  });

  protected readonly values = signal<FilterMenuValue[] | null>(null);
  protected readonly search = signal('');

  protected readonly arity = computed(() => this.type().operators.find((o) => o.key === this.op())?.arity ?? 1);
  protected readonly inputType = computed(() => {
    const e = this.type().editor;
    return e === 'number' ? 'number' : e === 'date' ? 'date' : 'text';
  });

  protected readonly matchingValues = computed(() => {
    const all = this.values() ?? [];
    const needle = normalizeText(this.search().trim());
    return needle ? all.filter((v) => normalizeText(v.label).includes(needle)) : all;
  });
  protected readonly shownValues = computed(() => this.matchingValues().slice(0, MAX_VISIBLE_VALUES));

  protected readonly selectedCount = computed(() => {
    const all = this.values() ?? [];
    const sel = this.selected();
    return sel === null ? all.length : all.filter((v) => sel.has(v.key)).length;
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => {
      const first = this.host.nativeElement.querySelector<HTMLElement>('.dg-fm-value, .dg-fm-search');
      first?.focus();
    });
  }

  ngOnInit(): void {
    const load = this.loadValues();
    if (this.showValues() && load) {
      load().then(
        (v) => this.values.set(v),
        () => this.values.set([]),
      );
    }
  }

  protected isChecked(key: string): boolean {
    const sel = this.selected();
    return sel === null || sel.has(key);
  }

  protected toggle(key: string): void {
    const sel = this.selected();
    const next = sel === null ? new Set((this.values() ?? []).map((v) => v.key)) : new Set(sel);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.selected.set(next);
  }

  /** Sem busca: marca tudo. Com busca: marca só o que aparece na busca (como no Excel). */
  protected selectAll(): void {
    if (!this.search().trim()) {
      this.selected.set(null);
      return;
    }
    const sel = this.selected();
    if (sel === null) return;
    const next = new Set(sel);
    for (const v of this.matchingValues()) next.add(v.key);
    this.selected.set(next);
  }

  /** Sem busca: desmarca tudo. Com busca: desmarca só o que aparece na busca. */
  protected clearSelection(): void {
    if (!this.search().trim()) {
      this.selected.set(new Set());
      return;
    }
    const sel = this.selected() ?? new Set((this.values() ?? []).map((v) => v.key));
    const next = new Set(sel);
    for (const v of this.matchingValues()) next.delete(v.key);
    this.selected.set(next);
  }

  protected clearAll(): void {
    this.applied.emit(null);
  }

  protected onEnter(event: Event): void {
    if ((event.target as HTMLElement).tagName === 'INPUT') {
      event.preventDefault();
      this.apply();
    }
  }

  protected apply(): void {
    const op = this.op();
    const arity = this.arity();
    const value = this.v1();
    const value2 = this.v2();
    const hasCondition =
      this.type().editor !== 'boolean' && (arity === 0 || value !== '' || (arity === 2 && value2 !== ''));

    const all = this.values();
    const sel = this.selected();
    // Tudo marcado (ou lista não carregada) = não filtra por valores.
    const values =
      sel === null || !all || all.every((v) => sel.has(v.key)) ? undefined : all.filter((v) => sel.has(v.key)).map((v) => v.key);

    if (!hasCondition && !values) {
      this.applied.emit(null);
      return;
    }
    this.applied.emit({
      field: this.field(),
      ...(hasCondition ? { op, ...(arity >= 1 ? { value } : {}), ...(arity === 2 ? { value2 } : {}) } : {}),
      ...(values ? { values } : {}),
    });
  }
}
