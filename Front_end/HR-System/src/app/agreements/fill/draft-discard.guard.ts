import { Injectable } from '@angular/core';
import { CanDeactivate } from '@angular/router';
import { AgreementFillComponent } from './fill';
@Injectable({ providedIn: 'root' })
export class DraftDiscardGuard implements CanDeactivate<AgreementFillComponent> {
  canDeactivate(component: AgreementFillComponent): boolean | Promise<boolean> {
    if (component.instance?.status === 'DRAFT' && !component.alreadyDiscarded) {
      return component.showDraftDiscardDialog();
    }
    return true;
  }
}