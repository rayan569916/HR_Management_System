import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlassConfirmModal } from './glass-confirm-modal';

describe('GlassConfirmModal', () => {
  let component: GlassConfirmModal;
  let fixture: ComponentFixture<GlassConfirmModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlassConfirmModal],
    }).compileComponents();

    fixture = TestBed.createComponent(GlassConfirmModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
