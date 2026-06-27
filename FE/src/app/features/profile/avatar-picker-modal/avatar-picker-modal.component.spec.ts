import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AvatarPickerModalComponent } from './avatar-picker-modal.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('AvatarPickerModalComponent', () => {
  let fixture: ComponentFixture<AvatarPickerModalComponent>;
  let component: AvatarPickerModalComponent;
  let ref: ComponentRef<AvatarPickerModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AvatarPickerModalComponent],
      providers: [provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(AvatarPickerModalComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('current defaults to null', () => { expect(component.current()).toBeNull(); });
  it('saving defaults to false', () => { expect(component.saving()).toBe(false); });
  it('avatars is non-empty', () => { expect(component.avatars.length).toBeGreaterThan(0); });
  it('selectedAvatar starts null', () => { expect(component.selectedAvatar()).toBeNull(); });
  it('canSave() is false initially (no selection)', () => { expect(component.canSave()).toBe(false); });

  it('selectedAvatar.set() updates value', () => {
    const first = component.avatars[0];
    component.selectedAvatar.set(first);
    expect(component.selectedAvatar()).toBe(first);
  });

  it('canSave() becomes true after selecting different avatar', () => {
    ref.setInput('current', 'avatar-a');
    fixture.detectChanges();
    component.selectedAvatar.set('avatar-b');
    expect(component.canSave()).toBe(true);
  });

  it('selected output emits', () => {
    const vals: string[] = [];
    component.selected.subscribe((v: string) => vals.push(v));
    component.selected.emit('avatar-x');
    expect(vals).toEqual(['avatar-x']);
  });

  it('cancelled output emits', () => {
    let emitted = 0;
    component.cancelled.subscribe(() => emitted++);
    component.cancelled.emit();
    expect(emitted).toBe(1);
  });
});
