import { Directive, inject, input, TemplateRef } from '@angular/core';
import { ColumnDef, GroupRow } from '../core/types';

export interface CellContext<T = any, V = any> {
  $implicit: V;
  row: T;
  column: ColumnDef<T>;
  index: number;
}

/**
 * Template customizado para as células de uma coluna.
 *
 * ```html
 * <ng-template dgCell="status" let-value let-row="row">
 *   <span class="badge">{{ value }}</span>
 * </ng-template>
 * ```
 */
@Directive({ selector: 'ng-template[dgCell]' })
export class DgCellDef<T = any> {
  readonly field = input.required<string>({ alias: 'dgCell' });
  readonly template = inject<TemplateRef<CellContext<T>>>(TemplateRef);

  static ngTemplateContextGuard<T>(_dir: DgCellDef<T>, ctx: unknown): ctx is CellContext<T> {
    return true;
  }
}

export interface GroupCellContext {
  $implicit: GroupRow;
  /** Texto do valor do grupo já formatado. */
  label: string;
}

/** Template customizado para o rótulo das linhas de grupo: `<ng-template dgGroupCell let-group let-label="label">`. */
@Directive({ selector: 'ng-template[dgGroupCell]' })
export class DgGroupCellDef {
  readonly template = inject<TemplateRef<GroupCellContext>>(TemplateRef);

  static ngTemplateContextGuard(_dir: DgGroupCellDef, ctx: unknown): ctx is GroupCellContext {
    return true;
  }
}

export interface EditorContext<T = any, V = any> {
  /** Valor atual da célula. */
  $implicit: V;
  row: T;
  column: ColumnDef<T>;
  /** Define o valor que será gravado no commit. */
  setValue: (value: V) => void;
  /** Grava (valida antes). Retorna false se a validação falhou. */
  commit: () => boolean;
  cancel: () => void;
}

/**
 * Editor customizado de uma coluna. Enter, Tab e Esc continuam funcionando; o primeiro campo
 * focável recebe o foco.
 *
 * ```html
 * <ng-template dgEditor="cor" let-value let-set="setValue">
 *   <input type="color" [value]="value" (input)="set($any($event.target).value)" />
 * </ng-template>
 * ```
 */
@Directive({ selector: 'ng-template[dgEditor]' })
export class DgEditorDef<T = any> {
  readonly field = input.required<string>({ alias: 'dgEditor' });
  readonly template = inject<TemplateRef<EditorContext<T>>>(TemplateRef);

  static ngTemplateContextGuard<T>(_dir: DgEditorDef<T>, ctx: unknown): ctx is EditorContext<T> {
    return true;
  }
}

export interface DetailContext<T = any> {
  $implicit: T;
  index: number;
  /** Fecha este detalhe. */
  close: () => void;
}

/**
 * Painel de detalhe da linha (master/detail). Aparece o botão › na frente de cada linha;
 * o painel pode conter qualquer coisa, inclusive outro `dg-grid`.
 *
 * ```html
 * <ng-template dgDetail let-pedido>
 *   <dg-grid [columns]="itemCols" [data]="pedido.itens" />
 * </ng-template>
 * ```
 */
@Directive({ selector: 'ng-template[dgDetail]' })
export class DgDetailDef<T = any> {
  readonly template = inject<TemplateRef<DetailContext<T>>>(TemplateRef);

  static ngTemplateContextGuard<T>(_dir: DgDetailDef<T>, ctx: unknown): ctx is DetailContext<T> {
    return true;
  }
}
