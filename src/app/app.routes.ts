import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home').then(m => m.Home) },
  { path: 'hotels', loadComponent: () => import('./pages/results').then(m => m.Results) },
  { path: 'hotel/:id', loadComponent: () => import('./pages/detail').then(m => m.Detail) },
  { path: 'book/:id', loadComponent: () => import('./pages/booking').then(m => m.Booking) },
  { path: 'trips', loadComponent: () => import('./pages/trips').then(m => m.Trips) },
  { path: '**', redirectTo: '' },
];
