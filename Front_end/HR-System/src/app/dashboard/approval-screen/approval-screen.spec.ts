import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ApprovalScreen } from './approval-screen';

describe('ApprovalScreen', () => {
  let component: ApprovalScreen;
  let fixture: ComponentFixture<ApprovalScreen>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApprovalScreen],
    }).compileComponents();

    fixture = TestBed.createComponent(ApprovalScreen);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
