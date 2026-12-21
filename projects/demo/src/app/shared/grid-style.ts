import { DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';

export type GridStyleName = 'padrao' | 'tailwind';

/**
 * Estilo dos grids da demo. "Tailwind" carrega o bundle `grid-tailwind.css`
 * (o tema `@hudysouza/ng-grid/themes/tailwind.css` processado pelo Tailwind); "Padrão" o remove.
 */
@Injectable({ providedIn: 'root' })
export class GridStyle {
  private readonly doc = inject(DOCUMENT);
  readonly name = signal<GridStyleName>(localStorage.getItem('demo.gridStyle') === 'tailwind' ? 'tailwind' : 'padrao');

  constructor() {
    effect(() => {
      const name = this.name();
      localStorage.setItem('demo.gridStyle', name);
      let link = this.doc.getElementById('grid-theme') as HTMLLinkElement | null;
      if (name === 'tailwind' && !link) {
        link = this.doc.createElement('link');
        link.id = 'grid-theme';
        link.rel = 'stylesheet';
        link.href = 'grid-tailwind.css';
        this.doc.head.appendChild(link);
      } else if (name === 'padrao') {
        link?.remove();
      }
    });
  }
}
