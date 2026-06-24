import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

const AVATARS = [
  'icon0001_f00_s0', 'icon0004_f00_s0', 'icon0007_f00_s0', 'icon0025_f00_s0',
  'icon0039_f00_s0', 'icon0054_f00_s0', 'icon0094_f00_s0', 'icon0492_f00_s0',
];

@Component({
  selector: 'app-player-frame',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="frame" [class.frame--top]="side() === 'top'" [class.frame--bottom]="side() === 'bottom'" [class.frame--active]="isActive()">
      <div class="avatar">
        @if (avatarSrc(); as src) {
          <img [src]="src" [alt]="nickname()" />
        } @else {
          <div class="initials" [style.background]="initialsBg()">{{ initials() }}</div>
        }
      </div>
      <div class="nametag">
        <span class="nick">{{ nickname() || ('GAME.BOARD.PLAYER_DEFAULT' | translate) }}</span>
        @if (isActive()) { <span class="turn-pill">● {{ 'GAME.BOARD.TURN' | translate }}</span> }
      </div>
    </div>
  `,
  styles: [`
    .frame { display: flex; align-items: center; gap: .5rem; padding: .25rem .5rem; border-radius: 999px; background: rgba(0,0,0,.5); backdrop-filter: blur(6px); border: 2px solid transparent; transition: border-color .2s; }
    .frame--top { flex-direction: row; }
    .frame--bottom { flex-direction: row; }
    .frame--active { border-color: var(--cta-yellow); box-shadow: var(--cta-yellow-glow); }

    .avatar { width: 56px; height: 56px; border-radius: 50%; overflow: hidden; flex-shrink: 0; border: 2px solid rgba(255,255,255,.2); background: var(--bg-card); }
    .avatar img { width: 100%; height: 100%; display: block; }
    .initials { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 500; font-size: 1.4rem; }

    .nametag { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding-right: .5rem; }
    .nick { color: #fff; font-weight: 500; font-size: .9rem; letter-spacing: .02em; }
    .turn-pill { font-size: .65rem; font-weight: 500; color: var(--cta-yellow); }

    .frame--top    .nametag { color: #fecaca; }
    .frame--bottom .nametag { color: #bfdbfe; }

    @media (max-width: 640px) {
      .frame {
        gap: .35rem;
        max-width: 100%;
        padding: .2rem .42rem;
        border-width: 1px;
      }

      .avatar {
        width: 34px;
        height: 34px;
        border-width: 1px;
      }

      .nametag {
        min-width: 0;
        padding-right: 0;
      }

      .nick {
        max-width: 5.8rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: .68rem;
      }

      .turn-pill {
        font-size: .52rem;
      }
    }
  `],
  host: { class: 'block' },
})
export class PlayerFrameComponent {
  readonly nickname = input<string>('');
  readonly avatarId = input<string | null>(null);
  readonly isActive = input<boolean>(false);
  readonly side = input<'top' | 'bottom'>('top');

  readonly avatarSrc = computed<string | null>(() => {
    const id = this.avatarId();
    if (id && AVATARS.includes(id)) return `/avatars/${id}.png`;
    return null;
  });

  readonly initials = computed<string>(() => {
    const n = this.nickname().trim();
    if (!n) return '??';
    const parts = n.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  });

  readonly initialsBg = computed<string>(() => {
    const n = this.nickname();
    let h = 0;
    for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) & 0xffff;
    const hue = h % 360;
    return `hsl(${hue}, 55%, 35%)`;
  });
}
