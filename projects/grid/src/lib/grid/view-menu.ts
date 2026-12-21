import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, input, output, signal } from '@angular/core';
import { GridTexts } from '../core/config';
import { GridView } from '../core/views';

/** Conteúdo do popup de visões salvas. Toda a lógica de estado fica no grid; aqui só a interação. */
@Component({
  selector: 'dg-view-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'dg-view-menu' },
  template: `
    <div class="dg-fm-title">{{ texts().views }}</div>

    <button type="button" role="menuitemradio" class="dg-menu-btn" [attr.aria-checked]="activeId() === null" [class.dg-checked]="activeId() === null" (click)="selected.emit(null)">
      <span class="dg-mi" aria-hidden="true">{{ activeId() === null ? '✓' : '' }}</span>
      <span class="dg-vm-name">{{ texts().defaultView }}</span>
    </button>

    @for (v of views(); track v.id) {
      @if (renamingId() === v.id) {
        <form class="dg-vm-form" (submit)="$event.preventDefault(); submitRename(v.id, nameInput.value)">
          <input #nameInput class="dg-input dg-vm-input" [value]="v.name" [attr.aria-label]="texts().viewName" (keydown.escape)="cancel($event)" />
          <button type="submit" class="dg-btn dg-btn-primary">{{ texts().ok }}</button>
        </form>
        @if (renameError()) {
          <div class="dg-vm-error">{{ renameError() }}</div>
        }
      } @else if (confirmId() === v.id) {
        <div class="dg-vm-confirm">
          <span>{{ texts().confirmDeleteView(v.name) }}</span>
          <span class="dg-vm-confirm-actions">
            <button type="button" class="dg-btn dg-btn-danger" (click)="removed.emit(v.id); confirmId.set(null)">{{ texts().delete }}</button>
            <button type="button" class="dg-btn" (click)="confirmId.set(null)">{{ texts().cancel }}</button>
          </span>
        </div>
      } @else {
        <div class="dg-vm-row">
          <button type="button" role="menuitemradio" class="dg-menu-btn" [attr.aria-checked]="activeId() === v.id" [class.dg-checked]="activeId() === v.id" (click)="selected.emit(v.id)">
            <span class="dg-mi" aria-hidden="true">{{ activeId() === v.id ? '✓' : '' }}</span>
            <span class="dg-vm-name">{{ v.name }}</span>
            @if (defaultId() === v.id) {
              <span class="dg-vm-badge">{{ texts().defaultBadge }}</span>
            }
          </button>
          <button type="button" class="dg-icon-btn" [title]="texts().rename" [attr.aria-label]="texts().rename + ': ' + v.name" (click)="startRename(v.id)">✎</button>
          <button type="button" class="dg-icon-btn" [title]="texts().delete" [attr.aria-label]="texts().delete + ': ' + v.name" (click)="confirmId.set(v.id)">✕</button>
        </div>
      }
    }

    <hr />

    @if (active(); as a) {
      @if (modified()) {
        <button type="button" role="menuitem" class="dg-menu-btn" (click)="saveCurrent.emit()">
          <span class="dg-mi" aria-hidden="true">↥</span>{{ texts().saveChangesTo(a.name) }}
        </button>
      }
    }

    @if (savingAs()) {
      <form class="dg-vm-form" (submit)="$event.preventDefault(); submitSaveAs(newName.value)">
        <input
          #newName
          class="dg-input dg-vm-input dg-vm-new"
          [placeholder]="texts().viewName"
          [attr.aria-label]="texts().viewName"
          (keydown.escape)="cancel($event)"
        />
        <button type="submit" class="dg-btn dg-btn-primary">{{ texts().save }}</button>
      </form>
      @if (saveAsError()) {
        <div class="dg-vm-error">{{ saveAsError() }}</div>
      }
    } @else {
      <button type="button" role="menuitem" class="dg-menu-btn" (click)="startSaveAs()">
        <span class="dg-mi" aria-hidden="true">＋</span>{{ texts().saveAsNewView }}
      </button>
    }

    @if (active(); as a) {
      <button type="button" role="menuitem" class="dg-menu-btn" (click)="defaultChange.emit(defaultId() === a.id ? null : a.id)">
        <span class="dg-mi" aria-hidden="true">★</span>{{ defaultId() === a.id ? texts().unsetDefaultView : texts().setDefaultView }}
      </button>
    }
  `,
})
export class DgViewMenu {
  readonly views = input.required<readonly GridView[]>();
  readonly activeId = input<string | null>(null);
  readonly defaultId = input<string | null>(null);
  readonly modified = input(false);
  readonly texts = input.required<GridTexts>();

  readonly selected = output<string | null>();
  readonly saveCurrent = output<void>();
  readonly savedAs = output<string>();
  readonly renamed = output<{ id: string; name: string }>();
  readonly removed = output<string>();
  readonly defaultChange = output<string | null>();

  protected readonly active = computed(() => this.views().find((v) => v.id === this.activeId()) ?? null);
  protected readonly savingAs = signal(false);
  protected readonly renamingId = signal<string | null>(null);
  protected readonly confirmId = signal<string | null>(null);
  protected readonly saveAsError = signal('');
  protected readonly renameError = signal('');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  private focusLater(selector: string): void {
    afterNextRender(
      () => {
        const el = this.host.nativeElement.querySelector<HTMLInputElement>(selector);
        el?.focus();
        el?.select();
      },
      { injector: this.injector },
    );
  }

  private nameError(name: string, ignoreId: string | null): string {
    const trimmed = name.trim();
    if (!trimmed) return this.texts().viewNameRequired;
    const lower = trimmed.toLocaleLowerCase();
    const dup = this.views().some((v) => v.id !== ignoreId && v.name.trim().toLocaleLowerCase() === lower);
    return dup ? this.texts().viewNameExists : '';
  }

  protected startSaveAs(): void {
    this.renamingId.set(null);
    this.saveAsError.set('');
    this.savingAs.set(true);
    this.focusLater('.dg-vm-new');
  }

  protected submitSaveAs(name: string): void {
    const error = this.nameError(name, null);
    this.saveAsError.set(error);
    if (error) return;
    this.savedAs.emit(name.trim());
    this.savingAs.set(false);
  }

  protected startRename(id: string): void {
    this.savingAs.set(false);
    this.renameError.set('');
    this.renamingId.set(id);
    this.focusLater('.dg-vm-input');
  }

  protected submitRename(id: string, name: string): void {
    const error = this.nameError(name, id);
    this.renameError.set(error);
    if (error) return;
    this.renamed.emit({ id, name: name.trim() });
    this.renamingId.set(null);
  }

  /** Esc no campo cancela a edição sem fechar o popup. */
  protected cancel(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.savingAs.set(false);
    this.renamingId.set(null);
  }
}
