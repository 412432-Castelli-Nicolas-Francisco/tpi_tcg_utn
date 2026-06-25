import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RankedDetailsComponent } from './ranked-details.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('RankedDetailsComponent', () => {
  let fixture: ComponentFixture<RankedDetailsComponent>;
  let component: RankedDetailsComponent;
  let ref: ComponentRef<RankedDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RankedDetailsComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(RankedDetailsComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('ranks array has 6 tiers', () => {
    expect(component.ranks.length).toBe(6);
  });

  it('zoomedRank starts null', () => {
    expect(component.zoomedRank()).toBeNull();
  });

  it('onClose() emits closed', () => {
    let emitted = 0;
    component.closed.subscribe(() => emitted++);
    component.onClose();
    expect(emitted).toBe(1);
  });

  it('onRankClick() sets zoomedRank for rank with imagePath', () => {
    const rank = component.ranks[0]; // Bronze has imagePath
    component.onRankClick(rank);
    expect(component.zoomedRank()).toBe(rank);
  });

  it('onRankClick() does nothing for rank without imagePath', () => {
    const noImage = { ...component.ranks[0], imagePath: null };
    component.onRankClick(noImage as any);
    expect(component.zoomedRank()).toBeNull();
  });

  it('onZoomClose() clears zoomedRank', () => {
    component.onRankClick(component.ranks[0]);
    component.onZoomClose();
    expect(component.zoomedRank()).toBeNull();
  });

  it('onBackdropClick() emits closed when target has backdrop class', () => {
    let emitted = 0;
    component.closed.subscribe(() => emitted++);
    const target = document.createElement('div');
    target.classList.add('rd-backdrop');
    const event = { target } as unknown as MouseEvent;
    component.onBackdropClick(event);
    expect(emitted).toBe(1);
  });

  it('onBackdropClick() does NOT emit when target lacks backdrop class', () => {
    let emitted = 0;
    component.closed.subscribe(() => emitted++);
    const target = document.createElement('div');
    const event = { target } as unknown as MouseEvent;
    component.onBackdropClick(event);
    expect(emitted).toBe(0);
  });

  it('zoomTransform is a CSS perspective string', () => {
    expect(component.zoomTransform()).toContain('perspective');
  });
});
