import type { Preview } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';

const preview: Preview = {
  parameters: { backgrounds: { default: 'dark', values: [{ name: 'dark', value: '#000000' }] }, layout: 'centered' },
  decorators: [applicationConfig({ providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), providePrimeNG({ theme: { preset: Aura, options: { darkModeSelector: ':root', cssLayer: false } } })] })],
};
export default preview;
