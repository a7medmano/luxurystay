import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { MessageService } from 'primeng/api';
import { routes } from './app.routes';
import { credentialsInterceptor } from './core/credentials';
import { loadingInterceptor } from './core/loading';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    providePrimeNG({ theme: { preset: Aura, options: { darkModeSelector: ':root', cssLayer: false } } }),
    MessageService,
    // The visitor identity arrives as a cookie and the booking caps key on it; without credentials
    // the browser never stores or sends it.
    provideHttpClient(withInterceptors([credentialsInterceptor, loadingInterceptor])),
  ],
};
