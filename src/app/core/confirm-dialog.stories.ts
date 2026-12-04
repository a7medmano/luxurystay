import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ConfirmDialog } from './confirm-dialog';

const meta: Meta<ConfirmDialog> = {
  title: 'Components/ConfirmDialog',
  component: ConfirmDialog,
  decorators: [applicationConfig({ providers: [
    { provide: DIALOG_DATA, useValue: { title: 'Cancel this reservation?', text: 'Hôtel de Crillon, 9 – 21 Dec 2026. It is removed from this browser.', ok: 'Cancel reservation' } },
    { provide: DialogRef, useValue: { close: () => {} } },
  ] })],
};
export default meta;
export const Default: StoryObj<ConfirmDialog> = {};
