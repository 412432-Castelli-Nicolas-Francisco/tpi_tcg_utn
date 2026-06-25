import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PackCategorySelectorComponent } from './pack-category-selector.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('PackCategorySelectorComponent', () => {
  let fixture: ComponentFixture<PackCategorySelectorComponent>;
  let component: PackCategorySelectorComponent;
  let ref: ComponentRef<PackCategorySelectorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PackCategorySelectorComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(PackCategorySelectorComponent);
    ref = fixture.componentRef;
    ref.setInput('selected', 'elemental');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('selected() returns input', () => { expect(component.selected()).toBe('elemental'); });
  it('categoryIcons is non-empty', () => { expect(Object.keys(component.categoryIcons).length).toBeGreaterThan(0); });
  it('categoryChange output emits', () => {
    const vals: string[] = [];
    component.categoryChange.subscribe((v: any) => vals.push(v));
    component.categoryChange.emit('classic' as any);
    expect(vals).toEqual(['classic']);
  });
});
