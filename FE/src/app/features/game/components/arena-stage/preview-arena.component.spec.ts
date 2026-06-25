import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PreviewArenaComponent } from './preview-arena.component';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('PreviewArenaComponent', () => {
  let fixture: ComponentFixture<PreviewArenaComponent>;
  let component: PreviewArenaComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PreviewArenaComponent],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PreviewArenaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('showSettings starts false', () => { expect(component.showSettings()).toBe(false); });
  it('oppDiscard is non-empty', () => { expect(component.oppDiscard.length).toBeGreaterThan(0); });
  it('mockCards is defined', () => { expect(component.mockCards).toBeTruthy(); });
});
