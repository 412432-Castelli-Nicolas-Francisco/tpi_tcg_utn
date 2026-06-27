import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SettingsMenuComponent } from './settings-menu.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('SettingsMenuComponent', () => {
  let fixture: ComponentFixture<SettingsMenuComponent>;
  let component: SettingsMenuComponent;
  let ref: ComponentRef<SettingsMenuComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SettingsMenuComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsMenuComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('open defaults to false', () => {
    expect(component.open()).toBe(false);
  });

  it('musicVolume defaults to 32', () => {
    expect(component.musicVolume()).toBe(32);
  });

  it('musicEnabled defaults to true', () => {
    expect(component.musicEnabled()).toBe(true);
  });

  it('damage breakdown defaults to enabled', () => {
    expect(component.damageBreakdownEnabled()).toBe(true);
  });

  it('emits the opposite damage breakdown setting from the switch', () => {
    const values: boolean[] = [];
    component.damageBreakdownEnabledChange.subscribe(value => values.push(value));
    ref.setInput('open', true);
    ref.setInput('damageBreakdownEnabled', true);
    fixture.detectChanges();

    const toggle = fixture.nativeElement.querySelector('[role="switch"]') as HTMLButtonElement;
    toggle.click();

    expect(values).toEqual([false]);
  });

  it('close output emits', () => {
    let emitted = 0;
    component.close.subscribe(() => emitted++);
    component.close.emit();
    expect(emitted).toBe(1);
  });

  it('concedeRequested output emits', () => {
    let emitted = 0;
    component.concedeRequested.subscribe(() => emitted++);
    component.concedeRequested.emit();
    expect(emitted).toBe(1);
  });

  it('musicEnabledChange emits boolean', () => {
    const vals: boolean[] = [];
    component.musicEnabledChange.subscribe((v: boolean) => vals.push(v));
    component.musicEnabledChange.emit(false);
    expect(vals).toEqual([false]);
  });

  it('musicVolumeChange emits number', () => {
    const vals: number[] = [];
    component.musicVolumeChange.subscribe((v: number) => vals.push(v));
    component.musicVolumeChange.emit(50);
    expect(vals).toEqual([50]);
  });
});
