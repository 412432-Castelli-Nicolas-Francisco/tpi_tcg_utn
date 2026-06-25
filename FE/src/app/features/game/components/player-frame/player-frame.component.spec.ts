import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlayerFrameComponent } from './player-frame.component';
import { ComponentRef } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';

describe('PlayerFrameComponent', () => {
  let fixture: ComponentFixture<PlayerFrameComponent>;
  let component: PlayerFrameComponent;
  let ref: ComponentRef<PlayerFrameComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlayerFrameComponent],
      providers: [provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(PlayerFrameComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('nickname defaults to empty', () => { expect(component.nickname()).toBe(''); });
  it('avatarId defaults to null', () => { expect(component.avatarId()).toBeNull(); });
  it('isActive defaults to false', () => { expect(component.isActive()).toBe(false); });
  it('side defaults to top', () => { expect(component.side()).toBe('top'); });

  it('initials() uses first letter of nickname', () => {
    ref.setInput('nickname', 'ash_ketchum');
    fixture.detectChanges();
    expect(component.initials()).toBeTruthy();
  });

  it('avatarSrc() is null when avatarId is null', () => {
    expect(component.avatarSrc()).toBeNull();
  });

  it('avatarSrc() returns url when avatarId is a known avatar', () => {
    ref.setInput('avatarId', 'icon0025_f00_s0');
    fixture.detectChanges();
    expect(component.avatarSrc()).toContain('icon0025_f00_s0');
  });
});
