import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private n = signal(0);
  readonly busy = computed(() => this.n() > 0);
  inc() { this.n.update(v => v + 1); }
  dec() { this.n.update(v => Math.max(0, v - 1)); }
}
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const l = inject(LoadingService);
  l.inc();
  return next(req).pipe(finalize(() => l.dec()));
};
