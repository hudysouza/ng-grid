import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CodeBlock, Snippet } from './code-block';

/**
 * Moldura das páginas de exemplo: título, introdução, o exemplo e o código de configuração.
 *
 * ```html
 * <demo-page title="..." [code]="code">
 *   <p intro>Explicação…</p>
 *   <div controls>…opções do exemplo…</div>
 *   <dg-grid … />
 * </demo-page>
 * ```
 */
@Component({
  selector: 'demo-page',
  imports: [CodeBlock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <h1>{{ title() }}</h1>
      <div class="lead"><ng-content select="[intro]" /></div>
    </header>
    <div class="controls"><ng-content select="[controls]" /></div>
    <section class="example">
      <ng-content />
    </section>
    <ng-content select="[after]" />
    @if (code().length) {
      <section class="config">
        <h2>Configuração</h2>
        <demo-code [snippets]="code()" />
      </section>
    }
  `,
})
export class DemoPage {
  readonly title = input.required<string>();
  readonly code = input<readonly Snippet[]>([]);
}
