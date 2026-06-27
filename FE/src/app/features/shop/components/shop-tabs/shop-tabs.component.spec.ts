import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShopTabsComponent, ShopTabId } from './shop-tabs.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('ShopTabsComponent', () => {
  let fixture: ComponentFixture<ShopTabsComponent>;
  let component: ShopTabsComponent;
  let ref: ComponentRef<ShopTabsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShopTabsComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(ShopTabsComponent);
    ref = fixture.componentRef;
    ref.setInput('activeTab', 'featured');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('tabs getter returns 4 tabs', () => {
    expect(component.tabs.length).toBe(4);
  });

  it('tabs contain all expected ids', () => {
    const ids = component.tabs.map(t => t.id);
    expect(ids).toContain('featured');
    expect(ids).toContain('packs');
    expect(ids).toContain('coins');
    expect(ids).toContain('history');
  });

  it('selectTab() emits tabChange with the given id', () => {
    const emitted: ShopTabId[] = [];
    component.tabChange.subscribe((id: ShopTabId) => emitted.push(id));
    component.selectTab('packs');
    expect(emitted).toEqual(['packs']);
  });
});
