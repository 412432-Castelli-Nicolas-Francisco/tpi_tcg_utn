import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoadingSpinnerComponent } from './loading-spinner.component';
import { provideTranslateService } from '@ngx-translate/core';

describe('LoadingSpinnerComponent', () => {
  let fixture: ComponentFixture<LoadingSpinnerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoadingSpinnerComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(LoadingSpinnerComponent);
    fixture.detectChanges();
  });

  it('should be created', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders the spinner image', () => {
    const img = fixture.nativeElement.querySelector('img.codemon-spinner');
    expect(img).toBeTruthy();
  });

  it('shows custom message when provided', () => {
    fixture.componentRef.setInput('message', 'Cargando datos...');
    fixture.detectChanges();
    const text = fixture.nativeElement.querySelector('.loading-text')?.textContent;
    expect(text).toContain('Cargando datos...');
  });
});
