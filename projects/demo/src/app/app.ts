import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NAV } from './app.routes';
import { GridStyle } from './shared/grid-style';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly nav = NAV;
  protected readonly gridStyle = inject(GridStyle);
  protected readonly dark = signal(localStorage.getItem('demo.dark') === '1');

  constructor() {
    effect(() => {
      const dark = this.dark();
      localStorage.setItem('demo.dark', dark ? '1' : '0');
      // `dg-dark` num ancestral deixa todos os grids escuros (inclusive os aninhados).
      document.documentElement.classList.toggle('dg-dark', dark);
      document.documentElement.classList.toggle('demo-dark', dark);
    });
  }
}
