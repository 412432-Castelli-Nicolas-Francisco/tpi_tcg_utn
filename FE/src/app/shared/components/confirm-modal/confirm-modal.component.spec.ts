import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmModalComponent } from './confirm-modal.component';
import { provideTranslateService } from '@ngx-translate/core';

describe('ConfirmModalComponent', () => {
  let fixture: ComponentFixture<ConfirmModalComponent>;
  let component: ConfirmModalComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmModalComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmModalComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('title', 'Confirmación');
    fixture.componentRef.setInput('message', '¿Estás seguro?');
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('renders title and message', () => {
    const el = fixture.nativeElement;
    expect(el.querySelector('.modal-title').textContent).toContain('Confirmación');
    expect(el.querySelector('.modal-message').textContent).toContain('¿Estás seguro?');
  });

  it('emits confirmed when confirm button clicked', () => {
    let confirmed = false;
    component.confirmed.subscribe(() => confirmed = true);
    fixture.nativeElement.querySelector('.modal-btn.danger').click();
    expect(confirmed).toBe(true);
  });

  it('emits cancelled when cancel button clicked', () => {
    let cancelled = false;
    component.cancelled.subscribe(() => cancelled = true);
    fixture.nativeElement.querySelector('.modal-btn:not(.danger)').click();
    expect(cancelled).toBe(true);
  });

  it('emits cancelled when backdrop clicked', () => {
    let cancelled = false;
    component.cancelled.subscribe(() => cancelled = true);
    fixture.nativeElement.querySelector('.modal-backdrop').click();
    expect(cancelled).toBe(true);
  });

  it('hides cancel button when showCancelButton is false', () => {
    fixture.componentRef.setInput('showCancelButton', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.modal-btn:not(.danger)')).toBeNull();
  });
});
