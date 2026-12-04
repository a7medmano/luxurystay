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

  /** Jump to a section on the home page, from anywhere. */
  goSection(id: string) {
    this.menu.set(false);
    const scroll = () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const here = this.router.url.split('?')[0].replace(/#.*$/, '');
    if (here === '/' || here === '') { scroll(); }
    else { this.router.navigate(['/']).then(() => setTimeout(scroll, 150)); }
  }
}
