import { ChangeDetectionStrategy, Component, output } from '@angular/core';

/**
 * Arena layout shell — Pokémon TCG Live-style stage.
 *
 * Static chrome (background, not interactive):
 *  - Deep backdrop outside the play mat.
 *  - Red panel (top half) and blue panel (bottom half) joined by a silver bevel
 *    that curves around the central arena.
 *  - Central octagonal arena with a grey hex pattern and pokeball watermark.
 *  - Side rails on the left and right with red/blue LED accents.
 *  - Top-left "AI" label, top-right settings gear, bottom-left chat bubble.
 *
 * Interactive content is projected into named slots:
 *   opp-prizes, opp-bench, opp-deck, opp-hand-count, opp-active,
 *   my-prizes,  my-bench,  my-deck,                   my-active,
 *   hand, hud-right, overlays, modals, toasts
 *
 * Empty slots show a permanent red/blue glow outline (guides the user where
 * content will land). Children render via <ng-content select="[slot=...]">.
 */
@Component({
  selector: 'app-arena-stage',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stage-frame">

      <!-- ── Layer 0: deep backdrop ─────────────────────────────────── -->
      <div class="stage-backdrop"></div>

      <!-- ── Layer 1: play mat (red + blue panels, silver bevel) ────── -->
      <svg
        class="stage-mat"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true">
        <defs>
          <linearGradient id="redGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"  stop-color="#9c1b1b"/>
            <stop offset="50%" stop-color="#c52828"/>
            <stop offset="100%" stop-color="#7d1414"/>
          </linearGradient>
          <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stop-color="#0e3a8a"/>
            <stop offset="50%"  stop-color="#1e63d6"/>
            <stop offset="100%" stop-color="#0b2c63"/>
          </linearGradient>
          <linearGradient id="bevel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stop-color="#d1d5db"/>
            <stop offset="50%"  stop-color="#6b7280"/>
            <stop offset="100%" stop-color="#9ca3af"/>
          </linearGradient>
          <pattern id="hexPattern" x="0" y="0" width="56" height="48.5" patternUnits="userSpaceOnUse">
            <polygon
              points="14,0 42,0 56,24.25 42,48.5 14,48.5 0,24.25"
              fill="none" stroke="#5b6066" stroke-width="1.2" stroke-opacity="0.6"/>
          </pattern>
          <radialGradient id="arenaShade" cx="0.5" cy="0.5" r="0.65">
            <stop offset="0%"   stop-color="#4d525b"/>
            <stop offset="70%"  stop-color="#3a3e46"/>
            <stop offset="100%" stop-color="#2a2d33"/>
          </radialGradient>
        </defs>

        <!-- Red top panel -->
        <path
          d="M 0,0
             H 1920
             V 470
             C 1820,510 1700,495 1540,495
             C 1320,495 1180,470 960,470
             C 740,470 600,495 380,495
             C 220,495 100,510 0,470
             Z"
          fill="url(#redGrad)"/>

        <!-- Blue bottom panel -->
        <path
          d="M 0,1080
             H 1920
             V 610
             C 1820,570 1700,585 1540,585
             C 1320,585 1180,610 960,610
             C 740,610 600,585 380,585
             C 220,585 100,570 0,610
             Z"
          fill="url(#blueGrad)"/>

        <!-- Central arena base (octagon-ish with hex pattern) -->
        <path
          d="M 220,310
             H 1700
             C 1810,310 1880,470 1880,540
             C 1880,610 1810,770 1700,770
             H 220
             C 110,770 40,610 40,540
             C 40,470 110,310 220,310
             Z"
          fill="url(#arenaShade)"/>
        <path
          d="M 220,310
             H 1700
             C 1810,310 1880,470 1880,540
             C 1880,610 1810,770 1700,770
             H 220
             C 110,770 40,610 40,540
             C 40,470 110,310 220,310
             Z"
          fill="url(#hexPattern)"/>

        <!-- Pokeball watermark, centred in the arena -->
        <g transform="translate(960,540)" opacity="0.18">
          <circle r="195" fill="#e5e7eb"/>
          <path d="M -195,0 A 195,195 0 0,1 195,0 Z" fill="#b91c1c"/>
          <rect x="-195" y="-9" width="390" height="18" fill="#374151"/>
          <circle r="46" fill="#e5e7eb" stroke="#374151" stroke-width="10"/>
          <circle r="22" fill="#374151"/>
        </g>

        <!-- Silver bevel ring around the arena -->
        <path
          d="M 220,310
             H 1700
             C 1810,310 1880,470 1880,540
             C 1880,610 1810,770 1700,770
             H 220
             C 110,770 40,610 40,540
             C 40,470 110,310 220,310
             Z"
          fill="none" stroke="url(#bevel)" stroke-width="6"/>

        <!-- Horizontal silver divider on the arena -->
        <line x1="60" y1="540" x2="1860" y2="540"
              stroke="#9ca3af" stroke-width="2" stroke-opacity="0.7"/>

        <!-- Side rails: diagonal silver accents with LED strips -->
        <!-- Left rail -->
        <path d="M 0,340 L 30,310 L 30,770 L 0,740 Z" fill="url(#bevel)"/>
        <path d="M 12,330 L 22,322 L 22,758 L 12,750 Z" fill="#ef4444" opacity="0.85"/>
        <path d="M 12,540 L 22,540" stroke="#1f2937" stroke-width="6"/>
        <!-- Right rail -->
        <path d="M 1920,340 L 1890,310 L 1890,770 L 1920,740 Z" fill="url(#bevel)"/>
        <path d="M 1908,330 L 1898,322 L 1898,758 L 1908,750 Z" fill="#3b82f6" opacity="0.85"/>
        <path d="M 1898,540 L 1908,540" stroke="#1f2937" stroke-width="6"/>
      </svg>

      <!-- ── Layer 2: empty-slot glow placeholders (always visible) ─── -->
      <!-- These render behind projected content so cards sit on top. -->
      <div class="ghost ghost--opp-prizes ghost--red"></div>
      <div class="ghost ghost--opp-bench  ghost--red"></div>
      <div class="ghost ghost--opp-deck   ghost--red"></div>
      <div class="ghost ghost--my-prizes  ghost--blue"></div>
      <div class="ghost ghost--my-bench   ghost--blue"></div>
      <div class="ghost ghost--my-deck    ghost--blue"></div>

      <!-- ── Layer 3: content slots (interactive zones) ─────────────── -->
      <div class="zone zone--opp-prizes">     <ng-content select="[slot=opp-prizes]"/></div>
      <div class="zone zone--opp-bench">      <ng-content select="[slot=opp-bench]"/></div>
      <div class="zone zone--opp-deck">       <ng-content select="[slot=opp-deck]"/></div>
      <div class="zone zone--opp-hand-count"> <ng-content select="[slot=opp-hand-count]"/></div>
      <div class="zone zone--opp-active">     <ng-content select="[slot=opp-active]"/></div>
      <div class="zone zone--my-active">      <ng-content select="[slot=my-active]"/></div>
      <div class="zone zone--my-prizes">      <ng-content select="[slot=my-prizes]"/></div>
      <div class="zone zone--my-bench">       <ng-content select="[slot=my-bench]"/></div>
      <div class="zone zone--my-deck">        <ng-content select="[slot=my-deck]"/></div>
      <div class="zone zone--hand">           <ng-content select="[slot=hand]"/></div>
      <div class="zone zone--hud-right">      <ng-content select="[slot=hud-right]"/></div>
      <div class="zone zone--turn-pill">      <ng-content select="[slot=turn-pill]"/></div>

      <!-- ── Layer 4: static chrome (decorations) ───────────────────── -->
      <div class="chrome chrome--ai-label">AI</div>
      <button class="chrome chrome--gear" type="button" aria-label="Settings" (click)="gearClicked.emit()">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="3"/>
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>
        </svg>
      </button>
      <button class="chrome chrome--chat" type="button" aria-label="Chat">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
      </button>

      <!-- ── Layer 5: overlays / modals / toasts ────────────────────── -->
      <div class="layer layer--overlays"><ng-content select="[slot=overlays]"/></div>
      <div class="layer layer--modals">  <ng-content select="[slot=modals]"/></div>
      <div class="layer layer--toasts">  <ng-content select="[slot=toasts]"/></div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      position: relative;
      width: 100%;
      height: 100vh;
      overflow: hidden;
      background: #050508;
    }

    .stage-frame {
      position: relative;
      width: 100%;
      height: 100%;
      animation: arena-in .4s ease-out both;
    }

    @keyframes arena-in {
      from { opacity: 0; transform: scale(.97); }
      to   { opacity: 1; transform: scale(1); }
    }

    /* Layer 0 — outside-mat backdrop (very dark space). */
    .stage-backdrop {
      position: absolute; inset: 0;
      background:
        radial-gradient(ellipse 90% 60% at 50% 50%, #14141e 0%, #07070a 100%);
      z-index: 0;
    }

    /* Layer 1 — the play mat SVG fills the frame. */
    .stage-mat {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      pointer-events: none;
      z-index: 1;
    }

    /* Layer 2 — ghost outlines: always-visible red/blue glow placeholders. */
    .ghost {
      position: absolute;
      border-radius: 10px;
      border: 2px solid;
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, 0.05) inset,
        0 0 12px 0 rgba(0, 0, 0, 0.35) inset;
      pointer-events: none;
      z-index: 2;
    }
    .ghost--red {
      border-color: #fca5a5;
      box-shadow:
        0 0 12px rgba(252, 165, 165, 0.55),
        0 0 0 1px rgba(255, 255, 255, 0.08) inset;
    }
    .ghost--blue {
      border-color: #93c5fd;
      box-shadow:
        0 0 12px rgba(147, 197, 253, 0.55),
        0 0 0 1px rgba(255, 255, 255, 0.08) inset;
    }
    /* Ghost positions mirror their zone counterparts (% of the 16:9 frame).
       Bench height is ~20% to accommodate portrait cards (2.5:3.5 ratio)
       at ~130px wide each × 5 slots in a 44%-wide zone. */
    .ghost--opp-prizes { top:  2%; left:  2%; width: 13%; height: 19%; }
    .ghost--opp-bench  { top:  2%; left: 18%; width: 64%; height: 19%; }
    .ghost--opp-deck   { top:  2%; right: 2%; width: 13%; height: 19%; }
    .ghost--my-prizes  { bottom: 2%; left:  2%; width: 13%; height: 19%; }
    .ghost--my-bench   { bottom: 2%; left: 18%; width: 64%; height: 19%; }
    .ghost--my-deck    { bottom: 2%; right: 2%; width: 13%; height: 19%; }

    /* Layer 3 — content zones (interactive). Stack above ghosts. */
    .zone {
      position: absolute;
      z-index: 3;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .zone--opp-prizes     { top:  2%; left:  2%; width: 13%; height: 19%; }
    .zone--opp-bench      { top:  2%; left: 18%; width: 64%; height: 19%; }
    .zone--opp-deck       { top:  2%; right: 2%; width: 13%; height: 19%; }
    .zone--opp-hand-count { top: 0; left: 50%; transform: translateX(-50%); height: 35px; overflow: hidden; align-items: flex-start; }
    /* Active spots inside the arena oval. Width 9% → portrait card ~144×202px.
       top/bottom 28% keeps each in its own half with a gap at the midline. */
    .zone--opp-active { top: 28%;    left: 50%; transform: translateX(-50%); width: 9%; display: block; }
    .zone--my-active  { bottom: 28%; left: 50%; transform: translateX(-50%); width: 9%; display: block; }
    .zone--my-prizes  { bottom: 2%; left:  2%; width: 13%; height: 19%; }
    .zone--my-bench   { bottom: 2%; left: 18%; width: 64%; height: 19%; }
    .zone--my-deck    { bottom: 2%; right: 2%; width: 13%; height: 19%; }
    .zone--hand       { bottom: 0;  left: 50%; transform: translateX(-50%); width: 62%; align-items: flex-end; height: 130px; }
    .zone--hud-right  { top: 50%; right: 1%; transform: translateY(-50%); flex-direction: column; gap: .5rem; }
    .zone--turn-pill  {
      top: 50%;
      left: .85rem;
      transform: translateY(-50%);
      pointer-events: none;
    }

    /* Layer 4 — static chrome decorations. */
    .chrome { position: absolute; z-index: 4; }
    .chrome--ai-label {
      top: 0.8rem; left: 1.2rem;
      color: #e5e7eb;
      font-weight: 800;
      font-size: 1.1rem;
      letter-spacing: .1em;
      text-shadow: 0 2px 4px rgba(0,0,0,.7);
      pointer-events: none;
    }
    .chrome--gear {
      top: 0.8rem; right: 1.2rem;
      width: 36px; height: 36px;
      display: grid; place-items: center;
      background: rgba(15, 23, 42, .75);
      border: 1px solid rgba(255, 255, 255, .15);
      border-radius: 8px;
      color: #e5e7eb;
      cursor: pointer;
      transition: transform .15s, background .15s;
    }
    .chrome--gear:hover { background: rgba(30, 41, 59, .9); transform: rotate(20deg); }
    .chrome--chat {
      bottom: 1rem; left: 1rem;
      width: 36px; height: 36px;
      display: grid; place-items: center;
      background: rgba(15, 23, 42, .75);
      border: 1px solid rgba(255, 255, 255, .15);
      border-radius: 8px;
      color: #93c5fd;
      cursor: pointer;
      transition: transform .15s, background .15s;
    }
    .chrome--chat:hover { background: rgba(30, 41, 59, .9); transform: scale(1.08); }

    /* Layer 5 — overlays / modals / toasts. */
    .layer { position: absolute; inset: 0; pointer-events: none; }
    .layer > * { pointer-events: auto; }
    .layer--overlays { z-index: 30; }
    .layer--modals   { z-index: 40; }
    .layer--toasts   { z-index: 50; }
  `],
  host: { class: 'block' },
})
export class ArenaStageComponent {
  readonly gearClicked = output<void>();
}
