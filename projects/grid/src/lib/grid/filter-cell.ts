import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, linkedSignal, output } from '@angular/core';
import { GridTexts } from '../core/config';
import { FilterItem, FilterType } from '../core/types';

@Component({
  selector: 'dg-filter-cell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'dg-filter-cell' },
  template: `
    @if (operators().length > 1) {
      <span class="dg-op" [title]="operator()?.label">
        <span class="dg-op-symbol" aria-hidden="true">{{ operator()?.symbol }}</span>
        <select [attr.aria-label]="label() + ': operador'" (change)="setOp($any($event.target).value)">
          @for (o of operators(); track o.key) {
            <option [value]="o.key" [selected]="o.key === op()">{{ o.label }}</option>
          }
        </select>
      </span>
    }
    @switch (type().editor) {
      @case ('boolean') {
        <select class="dg-input" [attr.aria-label]="label()" (change)="setValue($any($event.target).value, true)">
          <option value="" [selected]="v1() === ''">{{ texts().all }}</option>
          <option value="true" [selected]="v1() === 'true'">{{ texts().yes }}</option>
          <option value="false" [selected]="v1() === 'false'">{{ texts().no }}</option>
        </select>
      }
      @case ('none') {}
      @default {
        @if ((operator()?.arity ?? 1) >= 1) {
          <input
            class="dg-input"
            [type]="inputType()"
            [attr.aria-label]="label()"
            [value]="v1()"
            (input)="setValue($any($event.target).value)"
          />
        }
        @if (operator()?.arity === 2) {
          <input
            class="dg-input"
            [type]="inputType()"
            [attr.aria-label]="label() + ' (até)'"
            [value]="v2()"
            (input)="setValue2($any($event.target).value)"
          />
        }
      }
    }
    @if (active()) {
      <button type="button" class="dg-clear" title="Limpar" (click)="clear()">×</button>
    }
  `,
})
export class DgFilterCell {
  readonly field = input.required<string>();
  readonly label = input('');
  readonly type = input.required<FilterType>();
  readonly item = input<FilterItem | undefined>();
  readonly texts = input.required<GridTexts>();
  readonly filterChange = output<FilterItem | null>();

  protected readonly op = linkedSignal(() => this.item()?.op ?? this.type().defaultOp);
  protected readonly v1 = linkedSignal(() => this.item()?.value ?? '');
  protected readonly v2 = linkedSignal(() => this.item()?.value2 ?? '');

  protected readonly operators = computed(() => this.type().operators);
  protected readonly operator = computed(() => this.operators().find((o) => o.key === this.op()));
  protected readonly inputType = computed(() => {
    const e = this.type().editor;
    return e === 'number' ? 'number' : e === 'date' ? 'date' : 'search';
  });
  protected readonly active = computed(() => {
    const arity = this.operator()?.arity ?? 1;
    return arity === 0 || this.v1() !== '' || this.v2() !== '';
  });

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected setOp(op: string): void {
    this.op.set(op);
    this.emit(true);
  }

  protected setValue(value: string, immediate = false): void {
    this.v1.set(value);
    this.emit(immediate);
  }

  protected setValue2(value: string): void {
    this.v2.set(value);
    this.emit(false);
  }

  protected clear(): void {
    this.op.set(this.type().defaultOp);
    this.v1.set('');
    this.v2.set('');
    this.emit(true);
  }

  private emit(immediate: boolean): void {
    clearTimeout(this.timer);
    const send = () => {
      const op = this.op();
      const arity = this.operator()?.arity ?? 1;
      const value = this.v1();
      const value2 = this.v2();
      const empty = arity === 1 ? value === '' : arity === 2 ? value === '' && value2 === '' : false;
      if (empty) this.filterChange.emit(null);
      else
        this.filterChange.emit({
          field: this.field(),
          op,
          ...(arity >= 1 ? { value } : {}),
          ...(arity === 2 ? { value2 } : {}),
        });
    };
    if (immediate) send();
    else this.timer = setTimeout(send, 250);
  }
}
