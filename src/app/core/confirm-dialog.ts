import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

export interface ConfirmData { title: string; text: string; ok: string; }

/** Confirmation dialog on the Angular CDK Dialog. The CDK traps focus, restores it on close and closes on Escape. */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d"
         class="w-[min(420px,calc(100vw_-_32px))] rounded-lg2 border border-solid border-line bg-card2 p-6 shadow-[var(--shadow)]">
      <h2 id="dlg-t" class="mb-2 mt-0 text-[1.2rem]">{{ data.title }}</h2>
      <p id="dlg-d" class="mb-[18px] mt-0 text-[.92rem] leading-[1.5] text-mut">{{ data.text }}</p>
      <div class="flex justify-end gap-[10px]">
        <button type="button" class="btn btn-sm" cdkFocusInitial (click)="ref.close(false)">Keep it</button>
        <button type="button" class="btn btn-primary btn-sm" (click)="ref.close(true)">{{ data.ok }}</button>
      </div>
    </div>`,
})
export class ConfirmDialog {
  data = inject<ConfirmData>(DIALOG_DATA);
  ref = inject<DialogRef<boolean>>(DialogRef);
}
