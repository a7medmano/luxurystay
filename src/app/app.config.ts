import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withCredentials, withInterceptors } from '@angular/common/http';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { MessageService } from 'primeng/api';
import { routes } from './app.routes';
import { loadingInterceptor } from './core/loading';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    providePrimeNG({ theme: { preset: Aura, options: { darkModeSelector: ':root', cssLayer: false } } }),
    MessageService,
    // withCredentials: the API issues the visitor identity as a cookie, and the booking caps key
    // on it. Without this the browser never stores or sends it.
    provideHttpClient(withCredentials(), withInterceptors([loadingInterceptor])),
  ],
};
