import { Component, HostListener, inject, signal } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { LoadingService } from './core/loading';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
})
export class App {
  loading = inject(LoadingService);
  private router = inject(Router);
  menu = signal(false);
  scrolled = signal(false);

  @HostListener('window:scroll')
  onScroll() { this.scrolled.set(window.scrollY > 8); }

  /**
   * Jump to a section on the home page, from anywhere.
   *
   * The section only exists once the home view has rendered, and after a navigation
   * that can take longer than one frame, so this waits for the element instead of
   * guessing a delay. If it never appears, the plain link still lands on the page.
   */
  goSection(id: string) {
    this.menu.set(false);
    const here = this.router.url.split('?')[0].replace(/#.*$/, '');
    const scrollWhenReady = (attempt = 0) => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (attempt < 40) requestAnimationFrame(() => scrollWhenReady(attempt + 1));
    };
    if (here === '/' || here === '') { scrollWhenReady(); }
    else { void this.router.navigate(['/']).then(() => scrollWhenReady()); }
  }
}
