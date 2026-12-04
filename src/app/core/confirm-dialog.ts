import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

export interface ConfirmData { title: string; text: string; ok: string; }

/** Confirmation dialog on the Angular CDK Dialog. The CDK traps focus, restores it on close and closes on Escape. */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
      <h2 id="dlg-t">{{ data.title }}</h2>
      <p id="dlg-d">{{ data.text }}</p>
      <div class="dlg-acts">
        <button type="button" class="btn btn-sm" cdkFocusInitial (click)="ref.close(false)">Keep it</button>
        <button type="button" class="btn btn-primary btn-sm" (click)="ref.close(true)">{{ data.ok }}</button>
      </div>
    </div>`,
})
export class ConfirmDialog {
  data = inject<ConfirmData>(DIALOG_DATA);
  ref = inject<DialogRef<boolean>>(DialogRef);
}
