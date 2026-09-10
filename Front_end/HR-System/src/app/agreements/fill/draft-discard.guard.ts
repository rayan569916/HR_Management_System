import { Injectable } from '@angular/core';
import { CanDeactivate } from '@angular/router';
import { AgreementFillComponent } from './fill';

@Injectable({ providedIn: 'root' })
export class DraftDiscardGuard implements CanDeactivate<AgreementFillComponent> {

  canDeactivate(component: AgreementFillComponent): boolean | Promise<boolean> {

    // Submit / intentional navigation
    if (component.isNavigatingProgrammatically) {
      return true;
    }
  
    // Nothing has changed
    if (!component.hasUnsavedChanges()) {
      return true;
    }
  
    return component.showDraftDiscardDialog();
  }
}