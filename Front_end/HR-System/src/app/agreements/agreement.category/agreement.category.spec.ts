import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AgreementCategory } from './agreement.category';

describe('AgreementCategory', () => {
  let component: AgreementCategory;
  let fixture: ComponentFixture<AgreementCategory>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgreementCategory],
    }).compileComponents();

    fixture = TestBed.createComponent(AgreementCategory);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
