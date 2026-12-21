import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface Snippet {
  label: string;
  code: string;
}

/** Bloco de código com abas (HTML / TS / ...) e botão copiar. */
@Component({
  selector: 'demo-code',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="code-tabs" role="tablist">
      @for (s of snippets(); track s.label; let i = $index) {
        <button type="button" role="tab" [class.active]="i === current()" [attr.aria-selected]="i === current()" (click)="tab.set(i)">
          {{ s.label }}
        </button>
      }
      <span class="grow"></span>
      <button type="button" class="copy" (click)="copy()">{{ copied() ? 'Copiado ✓' : 'Copiar' }}</button>
    </div>
    <pre class="code"><code>{{ snippet().code }}</code></pre>
  `,
})
export class CodeBlock {
  readonly snippets = input.required<readonly Snippet[]>();
  protected readonly tab = signal(0);
  protected readonly current = computed(() => Math.min(this.tab(), this.snippets().length - 1));
  protected readonly snippet = computed(() => this.snippets()[this.current()]);
  protected readonly copied = signal(false);

  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.snippet()?.code ?? '');
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1500);
  }
}
