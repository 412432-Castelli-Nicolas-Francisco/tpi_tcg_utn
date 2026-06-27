import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Arena layout shell — Pokémon TCG Live-style stage.
 *
 * Static chrome (background, not interactive):
 *  - Deep backdrop outside the play mat.
 *  - Red panel (top half) and blue panel (bottom half) joined by a silver bevel
 *    that curves around the central arena.
 *  - Full-mat hex tile texture over both panels.
 *  - Circuit board trace overlay on the blue (player) panel.
 *  - Central octagonal arena with a grey hex pattern and pokeball centerpiece.
 *  - Side rails on the left and right with red/blue LED accents.
 *  - Neon glow strips at top (red) and bottom (blue) edges.
 *  - Top-left "AI" label, top-right settings gear, bottom-left chat bubble.
 *
 * Interactive content is projected into named slots:
 *   opp-prizes, opp-bench, opp-stadium, opp-deck, opp-hand-count, opp-active,
 *   my-prizes,  my-bench,  my-stadium,  my-deck,                   my-active,
 *   hand, bottom-left, hud-right, overlays, modals, toasts
 *
 * Empty slots show a permanent red/blue glow outline (guides the user where
 * content will land). Children render via <ng-content select="[slot=...]">.
 */
@Component({
  selector: 'app-arena-stage',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stage-frame" [class.stage-frame--started]="started()">

      <!-- ╔══ 3D tiltable board surface (excludes hud-right which has  ══╗
           ║   position:fixed descendants — those would mis-anchor if    ║
           ║   any ancestor has transform applied to it)                  ║
           ╚════════════════════════════════════════════════════════════╝ -->
      <div class="stage-tilt">

      <!-- ── Layer 0: deep backdrop ─────────────────────────────────── -->
      <div class="stage-backdrop"></div>

      <!-- ── Layer 0.5: neon edge strips ───────────────────────────── -->
      <div class="neon-strip neon-strip--top"></div>
      <div class="neon-strip neon-strip--bottom"></div>

      <!-- ── Layer 1: play mat (red + blue panels, silver bevel) ────── -->
      <svg
        class="stage-mat"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true">
        <defs>

          <!-- Panel gradients — deep, rich colors -->
          <linearGradient id="redGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stop-color="#6b0a0a"/>
            <stop offset="35%"  stop-color="#9b1515"/>
            <stop offset="70%"  stop-color="#7a0e0e"/>
            <stop offset="100%" stop-color="#520808"/>
          </linearGradient>
          <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stop-color="#071840"/>
            <stop offset="35%"  stop-color="#0e3276"/>
            <stop offset="70%"  stop-color="#0a2560"/>
            <stop offset="100%" stop-color="#050f2b"/>
          </linearGradient>

          <!-- Metallic bevel gradient -->
          <linearGradient id="bevel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stop-color="#e5e7eb"/>
            <stop offset="30%"  stop-color="#f9fafb"/>
            <stop offset="60%"  stop-color="#9ca3af"/>
            <stop offset="100%" stop-color="#d1d5db"/>
          </linearGradient>

          <!-- Full-mat subtle hex tile texture -->
          <pattern id="hexTile" x="0" y="0" width="46" height="40" patternUnits="userSpaceOnUse">
            <polygon
              points="11.5,0 34.5,0 46,20 34.5,40 11.5,40 0,20"
              fill="none" stroke="#ffffff" stroke-width="0.7" stroke-opacity="0.09"/>
          </pattern>

          <!-- Denser hex for the central arena -->
          <pattern id="hexArena" x="0" y="0" width="56" height="48.5" patternUnits="userSpaceOnUse">
            <polygon
              points="14,0 42,0 56,24.25 42,48.5 14,48.5 0,24.25"
              fill="none" stroke="#6b7280" stroke-width="1.3" stroke-opacity="0.65"/>
          </pattern>

          <!-- Arena base: dark metallic radial -->
          <radialGradient id="arenaShade" cx="0.5" cy="0.5" r="0.65">
            <stop offset="0%"   stop-color="#30333b"/>
            <stop offset="60%"  stop-color="#23262d"/>
            <stop offset="100%" stop-color="#18191f"/>
          </radialGradient>

          <!-- Pokeball metallic red (top half) -->
          <radialGradient id="pkbRed" cx="0.35" cy="0.25" r="0.75">
            <stop offset="0%"   stop-color="#f87171"/>
            <stop offset="40%"  stop-color="#dc2626"/>
            <stop offset="100%" stop-color="#7f1d1d"/>
          </radialGradient>

          <!-- Pokeball metallic white (bottom half) -->
          <radialGradient id="pkbWhite" cx="0.4" cy="0.3" r="0.75">
            <stop offset="0%"   stop-color="#f9fafb"/>
            <stop offset="55%"  stop-color="#d1d5db"/>
            <stop offset="100%" stop-color="#9ca3af"/>
          </radialGradient>

          <!-- Pokeball center button -->
          <radialGradient id="pkbBtn" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0%"   stop-color="#ffffff"/>
            <stop offset="45%"  stop-color="#e5e7eb"/>
            <stop offset="100%" stop-color="#9ca3af"/>
          </radialGradient>

          <!-- Pokeball outer ring shadow -->
          <radialGradient id="pkbShadow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="75%"  stop-color="transparent"/>
            <stop offset="100%" stop-color="rgba(0,0,0,0.7)"/>
          </radialGradient>

          <!-- Circuit board traces for blue zone -->
          <pattern id="circuit" x="0" y="0" width="200" height="200" patternUnits="userSpaceOnUse">
            <!-- Main traces -->
            <polyline points="0,50 80,50 80,140 200,140"
              fill="none" stroke="#3b82f6" stroke-width="1.4" stroke-opacity="0.3"/>
            <polyline points="0,110 55,110 55,75 200,75"
              fill="none" stroke="#60a5fa" stroke-width="1" stroke-opacity="0.22"/>
            <polyline points="130,0 130,55 175,55 175,200"
              fill="none" stroke="#3b82f6" stroke-width="1.4" stroke-opacity="0.25"/>
            <polyline points="30,0 30,160 105,160 105,200"
              fill="none" stroke="#60a5fa" stroke-width="1" stroke-opacity="0.18"/>
            <!-- Vias / junction dots -->
            <circle cx="80"  cy="50"  r="4" fill="#60a5fa" fill-opacity="0.55"/>
            <circle cx="80"  cy="140" r="4" fill="#60a5fa" fill-opacity="0.45"/>
            <circle cx="55"  cy="110" r="3.5" fill="#93c5fd" fill-opacity="0.5"/>
            <circle cx="55"  cy="75"  r="3.5" fill="#93c5fd" fill-opacity="0.5"/>
            <circle cx="130" cy="55"  r="4" fill="#60a5fa" fill-opacity="0.4"/>
            <circle cx="175" cy="55"  r="4" fill="#60a5fa" fill-opacity="0.4"/>
            <circle cx="30"  cy="160" r="3.5" fill="#93c5fd" fill-opacity="0.35"/>
            <circle cx="105" cy="160" r="3.5" fill="#93c5fd" fill-opacity="0.35"/>
            <!-- SMD pads -->
            <rect x="76"  y="46"  width="8" height="8" fill="none" stroke="#60a5fa" stroke-width="0.9" stroke-opacity="0.5"/>
            <rect x="51"  y="71"  width="8" height="8" fill="none" stroke="#60a5fa" stroke-width="0.9" stroke-opacity="0.4"/>
            <rect x="126" cy="51" width="8" height="8" fill="none" stroke="#60a5fa" stroke-width="0.9" stroke-opacity="0.4"/>
          </pattern>

          <!-- Arena oval clip for perspective lines -->
          <clipPath id="arenaClip">
            <path d="M 220,310 H 1700 C 1810,310 1880,470 1880,540
                     C 1880,610 1810,770 1700,770 H 220
                     C 110,770 40,610 40,540 C 40,470 110,310 220,310 Z"/>
          </clipPath>

          <!-- Clip: blue panel shape for circuit overlay -->
          <clipPath id="blueClip">
            <path d="M 0,1080
                     H 1920
                     V 610
                     C 1820,570 1700,585 1540,585
                     C 1320,585 1180,610 960,610
                     C 740,610 600,585 380,585
                     C 220,585 100,570 0,610
                     Z"/>
          </clipPath>

          <!-- SVG glow filters -->
          <filter id="fRed" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
          <filter id="fBlue" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
          <filter id="fPokeball" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="8" stdDeviation="18" flood-color="rgba(0,0,0,0.7)"/>
          </filter>
          <filter id="fArena" x="-5%" y="-10%" width="110%" height="120%">
            <feDropShadow dx="0" dy="4" stdDeviation="12" flood-color="rgba(0,0,0,0.6)"/>
          </filter>

          <!-- Divider gradient: bright center, fades to transparent at edges -->
          <linearGradient id="dividerGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%"   stop-color="#6b7280" stop-opacity="0"/>
            <stop offset="25%"  stop-color="#9ca3af" stop-opacity="0.7"/>
            <stop offset="50%"  stop-color="#f3f4f6" stop-opacity="1"/>
            <stop offset="75%"  stop-color="#9ca3af" stop-opacity="0.7"/>
            <stop offset="100%" stop-color="#6b7280" stop-opacity="0"/>
          </linearGradient>
          <filter id="fDivider" x="-2%" y="-800%" width="104%" height="1700%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>

        </defs>

        <!-- ── Red top panel ─────────────────────────────────────────── -->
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

        <!-- Subtle radial light highlight on red panel (top center) -->
        <radialGradient id="redSheen" cx="0.5" cy="0" r="0.7">
          <stop offset="0%"   stop-color="rgba(255,120,120,0.18)"/>
          <stop offset="100%" stop-color="transparent"/>
        </radialGradient>
        <path
          d="M 0,0 H 1920 V 470
             C 1820,510 1700,495 1540,495
             C 1320,495 1180,470 960,470
             C 740,470 600,495 380,495
             C 220,495 100,510 0,470 Z"
          fill="url(#redSheen)"/>

        <!-- ── Blue bottom panel ──────────────────────────────────────── -->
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

        <!-- ── Circuit board overlay (blue zone only) ─────────────────── -->
        <rect x="0" y="0" width="1920" height="1080"
          fill="url(#circuit)"
          clip-path="url(#blueClip)"/>

        <!-- ── Full-mat hex tile texture (both panels) ───────────────── -->
        <rect x="0" y="0" width="1920" height="1080" fill="url(#hexTile)"/>

        <!-- ── Central arena base ────────────────────────────────────── -->
        <path
          d="M 220,310
             H 1700
             C 1810,310 1880,470 1880,540
             C 1880,610 1810,770 1700,770
             H 220
             C 110,770 40,610 40,540
             C 40,470 110,310 220,310
             Z"
          fill="url(#arenaShade)"
          filter="url(#fArena)"/>
        <!-- Hex pattern inside arena -->
        <path
          d="M 220,310
             H 1700
             C 1810,310 1880,470 1880,540
             C 1880,610 1810,770 1700,770
             H 220
             C 110,770 40,610 40,540
             C 40,470 110,310 220,310
             Z"
          fill="url(#hexArena)"/>

        <!-- ── Pokeball — prominent metallic centerpiece ──────────────── -->
        <g transform="translate(960,540)" filter="url(#fPokeball)" opacity="0.72">
          <!-- Outer shadow ring -->
          <circle r="255" fill="url(#pkbShadow)"/>
          <!-- Top half — metallic red -->
          <path d="M -242,0 A 242,242 0 0,1 242,0 Z" fill="url(#pkbRed)"/>
          <!-- Bottom half — metallic white -->
          <path d="M -242,0 A 242,242 0 0,0 242,0 Z" fill="url(#pkbWhite)"/>
          <!-- Outer ring -->
          <circle r="242" fill="none" stroke="#374151" stroke-width="10"/>
          <!-- Inner ring chrome highlight -->
          <circle r="242" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="4"/>
          <!-- Divider band -->
          <rect x="-242" y="-13" width="484" height="26" fill="#1f2937"/>
          <rect x="-242" y="-13" width="484" height="26"
            fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1.5"/>
          <!-- Center button — outer chrome ring -->
          <circle r="62" fill="url(#bevel)" stroke="#111827" stroke-width="14"/>
          <!-- Center button — inner face -->
          <circle r="44" fill="url(#pkbBtn)"/>
          <!-- Center button — highlight glint -->
          <ellipse cx="-12" cy="-14" rx="14" ry="9" fill="white" opacity="0.35"
            transform="rotate(-25)"/>
          <!-- Red highlight on top half -->
          <ellipse cx="40" cy="-80" rx="60" ry="28" fill="rgba(255,180,180,0.18)"
            transform="rotate(-15)"/>
        </g>

        <!-- ── Silver bevel ring around the arena ────────────────────── -->
        <path
          d="M 220,310
             H 1700
             C 1810,310 1880,470 1880,540
             C 1880,610 1810,770 1700,770
             H 220
             C 110,770 40,610 40,540
             C 40,470 110,310 220,310
             Z"
          fill="none" stroke="url(#bevel)" stroke-width="7"/>

        <!-- ── Inner glow on arena border ─────────────────────────────── -->
        <path
          d="M 220,310
             H 1700
             C 1810,310 1880,470 1880,540
             C 1880,610 1810,770 1700,770
             H 220
             C 110,770 40,610 40,540
             C 40,470 110,310 220,310
             Z"
          fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="20"
          pointer-events="none" filter="url(#fArena)"/>

        <!-- ── Horizontal divider line on the arena (gradient + glow) ── -->
        <line x1="60" y1="540" x2="1860" y2="540"
              stroke="url(#dividerGrad)" stroke-width="2.5" filter="url(#fDivider)"/>

        <!-- ── Perspective lines converging to pokeball center ──────── -->
        <g clip-path="url(#arenaClip)" stroke="rgba(255,255,255,0.06)" stroke-width="1" fill="none" pointer-events="none">
          <line x1="220"  y1="310" x2="960" y2="540"/>
          <line x1="590"  y1="310" x2="960" y2="540"/>
          <line x1="960"  y1="310" x2="960" y2="540"/>
          <line x1="1330" y1="310" x2="960" y2="540"/>
          <line x1="1700" y1="310" x2="960" y2="540"/>
          <line x1="220"  y1="770" x2="960" y2="540"/>
          <line x1="590"  y1="770" x2="960" y2="540"/>
          <line x1="960"  y1="770" x2="960" y2="540"/>
          <line x1="1330" y1="770" x2="960" y2="540"/>
          <line x1="1700" y1="770" x2="960" y2="540"/>
        </g>

        <!-- ── Side rails: diagonal metallic accents with LED strips ──── -->
        <!-- Left rail -->
        <path d="M 0,340 L 30,310 L 30,770 L 0,740 Z" fill="url(#bevel)"/>
        <path d="M 12,330 L 22,322 L 22,758 L 12,750 Z" fill="#ef4444" opacity="0.9"/>
        <path d="M 12,540 L 22,540" stroke="#1f2937" stroke-width="6"/>
        <!-- Right rail -->
        <path d="M 1920,340 L 1890,310 L 1890,770 L 1920,740 Z" fill="url(#bevel)"/>
        <path d="M 1908,330 L 1898,322 L 1898,758 L 1908,750 Z" fill="#3b82f6" opacity="0.9"/>
        <path d="M 1898,540 L 1908,540" stroke="#1f2937" stroke-width="6"/>

        <!-- ── Neon glow lines along mat edges ────────────────────────── -->
        <!-- Red glow at top edge -->
        <line x1="0" y1="2" x2="1920" y2="2"
          stroke="#ef4444" stroke-width="4" opacity="0.85" filter="url(#fRed)"/>
        <!-- Blue glow at bottom edge -->
        <line x1="0" y1="1078" x2="1920" y2="1078"
          stroke="#3b82f6" stroke-width="4" opacity="0.85" filter="url(#fBlue)"/>
        <!-- Red glow along curved boundary (top of arena) -->
        <path
          d="M 40,540 C 40,470 110,310 220,310 H 1700
             C 1810,310 1880,470 1880,540"
          fill="none" stroke="#ef4444" stroke-width="2" opacity="0.4" filter="url(#fRed)"/>
        <!-- Blue glow along curved boundary (bottom of arena) -->
        <path
          d="M 40,540 C 40,610 110,770 220,770 H 1700
             C 1810,770 1880,610 1880,540"
          fill="none" stroke="#3b82f6" stroke-width="2" opacity="0.4" filter="url(#fBlue)"/>
      </svg>

      <!-- ── Layer 2: empty-slot glow placeholders (always visible) ─── -->
      <div class="ghost ghost--opp-prizes ghost--red"></div>
      <div class="ghost ghost--opp-bench  ghost--red"></div>
      <div class="ghost ghost--opp-deck   ghost--red"></div>
      <div class="ghost ghost--my-prizes  ghost--blue"></div>
      <div class="ghost ghost--my-bench   ghost--blue"></div>
      <div class="ghost ghost--my-deck    ghost--blue"></div>

      <!-- ── Layer 3: content slots (interactive zones) ─────────────── -->
      <div class="zone zone--opp-prizes">     <div class="slot-content"><ng-content select="[slot=opp-prizes]"/></div></div>
      <div class="zone zone--opp-bench">      <div class="slot-content"><ng-content select="[slot=opp-bench]"/></div></div>
      <div class="zone zone--opp-deck">       <div class="slot-content"><ng-content select="[slot=opp-deck]"/></div></div>
      <div class="zone zone--opp-active">     <div class="slot-content"><ng-content select="[slot=opp-active]"/></div></div>
      <div class="zone zone--my-active">      <div class="slot-content"><ng-content select="[slot=my-active]"/></div></div>
      <div class="zone zone--my-prizes">      <div class="slot-content"><ng-content select="[slot=my-prizes]"/></div></div>
      <div class="zone zone--my-bench">       <div class="slot-content"><ng-content select="[slot=my-bench]"/></div></div>
      <div class="zone zone--my-deck">        <div class="slot-content"><ng-content select="[slot=my-deck]"/></div></div>
      <div class="zone zone--turn-pill">      <div class="slot-content"><ng-content select="[slot=turn-pill]"/></div></div>

      </div><!-- /stage-tilt -->

      <!-- ── Out of the 3D tilt frame ────────────────────────────────
         These sit flat at the viewport plane:
         · zone--hand: the player's own cards — held in the player's
           hands, NOT part of the table being viewed in perspective.
         · zone--opp-hand-count: opponent's hand peek — mirror of the
           player's hand; must touch the top edge cleanly (inside the
           tilt the perspective foreshortening pushed it ~1% down).
         · zone--hud-right: action-buttons component uses position:fixed
           descendants which break under any transform ancestor. -->
      <div class="zone zone--hand">           <div class="slot-content"><ng-content select="[slot=hand]"/></div></div>
      <div class="zone zone--opp-hand-count"> <div class="slot-content"><ng-content select="[slot=opp-hand-count]"/></div></div>
      <div class="zone zone--bottom-left">    <div class="slot-content"><ng-content select="[slot=bottom-left]"/></div></div>
      <div class="zone zone--hud-right">      <div class="slot-content"><ng-content select="[slot=hud-right]"/></div></div>

      <!-- ── Layer 4: static chrome (decorations) ───────────────────── -->
      <button class="chrome chrome--gear" type="button" aria-label="Settings" (click)="gearClicked.emit()">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="3"/>
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>
        </svg>
      </button>
      <!-- ── Layer 5: vignette for 3D decorative depth ─────────────── -->
      <div class="stage-vignette" aria-hidden="true"></div>

      <!-- ── Layer 6: overlays / modals / toasts ────────────────────── -->
      <div class="layer layer--overlays"><div class="slot-content"><ng-content select="[slot=overlays]"/></div></div>
      <div class="layer layer--modals">  <div class="slot-content"><ng-content select="[slot=modals]"/></div></div>
      <div class="layer layer--toasts">  <div class="slot-content"><ng-content select="[slot=toasts]"/></div></div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      position: relative;
      width: 100%;
      height: 100vh;
      overflow: hidden;
      background: #02020a;
      --bench-card-w: clamp(99px, 5.98vw, 124px);
      --active-card-w: clamp(143px, 9.32vw, 185px);
      --resource-card-w: var(--bench-card-w);
      --hand-card-w: clamp(110px, 7.13vw, 140px);
      --hand-zone-h: clamp(133px, 13.8vh, 159px);
      --resource-zone-h: 20.1%;
      --active-lateral-offset: clamp(28px, 3.8vw, 72px);
      /* 30% de la altura de las zonas de deck/prize (20.1vh × 0.3) */
      --deck-prize-offset: 6.03vh;
    }

    .stage-frame {
      position: relative;
      width: 100%;
      height: 100%;
      opacity: 0;
      transform: scale(.97);
      /* perspective context — safe: perspective alone does NOT create a
         containing block for position:fixed descendants, only transform does */
      perspective: 1100px;
      perspective-origin: 50% 42%;
    }

    .stage-frame--started {
      animation: arena-in .45s ease-out both;
    }

    @keyframes arena-in {
      from { opacity: 0; transform: scale(.97); }
      to   { opacity: 1; transform: none; }
    }

    /* ── 3D board tilt ─────────────────────────────────────────────── */
    .stage-tilt {
      position: absolute; inset: 0;
      /* Interactive cards live in this plane. A 3D transform here makes the
         browser project their painted pixels and pointer hitboxes through
         different rounding paths, producing dead strips on bench/active.
         Depth remains expressed by zone sizing, shadows and card animations. */
      transform: none;
      transform-style: flat;
    }

    /* Layer 0 — outside-mat backdrop: rich deep space.
       Bottom 8% extends the blueGrad's deepest stop (#050f2b) so the
       5% gap left by the upward-shifted .stage-mat blends seamlessly
       with the blue panel above. */
    .stage-backdrop {
      position: absolute; inset: 0;
      background:
        linear-gradient(180deg,
          transparent 0%,
          transparent 92%,
          #050f2b 96%,
          #050f2b 100%),
        radial-gradient(ellipse 80% 55% at 50% 50%, #0e0e1a 0%, #04040a 100%);
      z-index: 0;
    }

    /* Neon edge strips — CSS glow on top and bottom of the viewport. */
    .neon-strip {
      position: absolute;
      left: 0; right: 0;
      height: 3px;
      z-index: 1;
      pointer-events: none;
    }
    .neon-strip--top {
      top: 0;
      background: #ef4444;
      box-shadow:
        0 0 8px  3px rgba(239, 68,  68, 0.95),
        0 0 24px 6px rgba(239, 68,  68, 0.65),
        0 0 60px 12px rgba(239, 68, 68, 0.30);
    }
    .neon-strip--bottom {
      bottom: 0;
      background: #3b82f6;
      box-shadow:
        0 0 8px  3px rgba(59, 130, 246, 0.95),
        0 0 24px 6px rgba(59, 130, 246, 0.65),
        0 0 60px 12px rgba(59, 130, 246, 0.30);
    }

    /* Layer 1 — the play mat SVG fills the frame.
       Shifted up 5% to simulate the player's perspective (more blue visible
       toward the bottom). The resulting 5% gap at the viewport bottom is
       filled by the .stage-backdrop blue extension below. */
    .stage-mat {
      position: absolute;
      top: -5%; left: 0;
      width: 100%; height: 100%;
      pointer-events: none;
      z-index: 1;
    }

    /* Layer 2 — ghost outlines: neon glow placeholders per side. */
    .ghost {
      position: absolute;
      border-radius: 10px;
      border: 1.5px solid;
      pointer-events: none;
      z-index: 2;
    }
    .ghost--red {
      border-color: rgba(252, 165, 165, 0.9);
      background: rgba(185, 28, 28, 0.06);
      box-shadow:
        0 0 0 1px rgba(239, 68, 68, 0.25) inset,
        0 0 14px rgba(239, 68, 68, 0.70),
        0 0 28px rgba(239, 68, 68, 0.30);
    }
    .ghost--blue {
      border-color: rgba(147, 197, 253, 0.9);
      background: rgba(14, 58, 138, 0.06);
      box-shadow:
        0 0 0 1px rgba(59, 130, 246, 0.25) inset,
        0 0 14px rgba(59, 130, 246, 0.70),
        0 0 28px rgba(59, 130, 246, 0.30);
    }

    /* Ghost positions mirror the interactive zones. */
    /* Oponente (~82%): boxes más chicos = zona lejana en perspectiva.
       Todos los tops descontados 5vh para acompañar el .stage-mat
       desplazado 5% hacia arriba. */
    .ghost--opp-prizes { top: calc(var(--hand-zone-h) - var(--deck-prize-offset) - 5vh); left:  2%; width: 10%; height: calc(var(--resource-zone-h) * 0.78); }
    .ghost--opp-bench  { top: calc(var(--hand-zone-h) - 13vh); left: 50%; transform: translateX(-50%); width: 50%; height: calc(var(--resource-zone-h) * 0.85); }
    .ghost--opp-deck   { top: calc(var(--hand-zone-h) - var(--deck-prize-offset) - 5vh); right: 2%; width: 12%; height: calc(var(--resource-zone-h) * 0.85); }
    /* Jugador (~108%): boxes más grandes = zona cercana */
    .ghost--my-prizes  { bottom: calc(var(--hand-zone-h) - var(--deck-prize-offset)); left:  2%; width: 13%; height: calc(var(--resource-zone-h) * 0.92); }
    .ghost--my-bench   { bottom: calc(var(--hand-zone-h) - 8vh); left: 50%; transform: translateX(-50%); width: 57%; height: calc(var(--resource-zone-h) * 1.10); }
    .ghost--my-deck    { bottom: calc(var(--hand-zone-h) - var(--deck-prize-offset)); right: 2%; width: 17%; height: calc(var(--resource-zone-h) * 1.10); }

    /* Layer 3 — content zones (interactive). Stack above ghosts. */
    .zone {
      position: absolute;
      z-index: 3;
      display: flex;
      align-items: center;
      justify-content: center;
      /* A zone is only a layout rectangle. Let pointer hit-testing pass through
         its transparent area so it cannot cover a card from another zone. */
      pointer-events: none;
    }
    .slot-content {
      display: contents;
      pointer-events: auto;
    }

    .zone--opp-prizes     { top: calc(var(--hand-zone-h) - var(--deck-prize-offset) - 5vh); left:  2%; width: 10%; height: calc(var(--resource-zone-h) * 0.78); }
    .zone--opp-bench      { top: calc(var(--hand-zone-h) - 13vh); left: 50%; transform: translateX(-50%); width: 50%; height: calc(var(--resource-zone-h) * 0.85); background: rgba(185, 28, 28, 0.15); border-radius: 10px; }
    .zone--opp-deck       { top: calc(var(--hand-zone-h) - var(--deck-prize-offset) - 5vh); right: 2%; width: 12%; height: calc(var(--resource-zone-h) * 0.85); }
    .zone--opp-hand-count {
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      height: var(--hand-zone-h);
      overflow: hidden;
      align-items: flex-start;
    }
    .zone--opp-active {
      top: 29%;
      left: 40%;
      transform: translateX(-50%);
      width: var(--active-card-w);
      display: block;
      z-index: 6;
    }
    .zone--my-active  {
      bottom: 39%;
      left: 60%;
      transform: translateX(-50%);
      width: var(--active-card-w);
      display: block;
      z-index: 6;
    }
    .zone--my-prizes  { bottom: calc(var(--hand-zone-h) - var(--deck-prize-offset)); left:  2%; width: 13%; height: calc(var(--resource-zone-h) * 0.92); }
    .zone--my-bench   { bottom: calc(var(--hand-zone-h) - 8vh); left: 50%; transform: translateX(-50%); width: 57%; height: calc(var(--resource-zone-h) * 1.10); background: rgba(14, 58, 138, 0.15); border-radius: 10px; }
    .zone--my-deck    { bottom: calc(var(--hand-zone-h) - var(--deck-prize-offset)); right: 2%; width: 17%; height: calc(var(--resource-zone-h) * 1.10); }

    /* ── Fase 1: perspectiva simulada — escala por zona ─────────────── */
    /* Oponente: ~82% (zona lejana) */
    .zone--opp-bench  { --bench-card-w: clamp(81px, 4.90vw, 102px); }
    .zone--opp-active { --active-card-w: clamp(147px, 9.56vw, 189px); }
    .zone--opp-prizes { --resource-card-w: clamp(81px, 4.90vw, 102px); }
    .zone--opp-deck   { --resource-card-w: clamp(81px, 4.90vw, 102px); }

    /* Jugador: ~108% (zona cercana) */
    .zone--my-bench   { --bench-card-w: clamp(107px, 6.46vw, 134px); }
    .zone--my-active  { --active-card-w: clamp(155px, 10.06vw, 199px); }

    .zone--opp-prizes,
    .zone--opp-deck,
    .zone--my-prizes,
    .zone--my-deck {
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, .12);
      backdrop-filter: blur(9px) saturate(1.18);
      -webkit-backdrop-filter: blur(9px) saturate(1.18);
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, .06) inset,
        0 12px 24px rgba(0, 0, 0, .18);
    }

    .zone--opp-prizes,
    .zone--opp-deck {
      background: rgba(80, 18, 24, .38);
    }

    .zone--my-prizes,
    .zone--my-deck {
      background: rgba(15, 42, 90, .38);
    }
    .zone--hand       { bottom: 0; left: 19%; width: 62%; align-items: flex-end; height: var(--hand-zone-h); }
    .zone--bottom-left {
      left: 1.2rem;
      bottom: 1rem;
      z-index: 12;
      justify-content: flex-start;
    }
    /* NO transform here — transform on an ancestor breaks position:fixed descendants
       (the action-buttons overlays would be anchored to this zone instead of the viewport).
       Use top/bottom stretch + align-items instead. */
    .zone--hud-right  {
      top: 21%;
      bottom: 21%;
      right: 1%;
      z-index: calc(var(--z-overlays, 30) + 1);
      flex-direction: column;
      gap: .5rem;
      align-items: center;
    }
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
      font-weight: 600;
      font-size: 1.1rem;
      letter-spacing: .1em;
      text-shadow: 0 2px 8px rgba(239,68,68,.6), 0 1px 3px rgba(0,0,0,.9);
      pointer-events: none;
    }
    .chrome--gear {
      top: 0.8rem; right: 1.2rem;
      width: 36px; height: 36px;
      display: grid; place-items: center;
      background: rgba(15, 23, 42, .8);
      border: 1px solid rgba(239, 68, 68, .30);
      border-radius: 8px;
      color: #fca5a5;
      cursor: pointer;
      transition: transform .15s, background .15s, box-shadow .15s;
    }
    .chrome--gear:hover {
      background: rgba(30, 41, 59, .9);
      transform: rotate(20deg);
      box-shadow: 0 0 10px rgba(239,68,68,.5);
    }
    .chrome--chat {
      bottom: 1rem; left: 1rem;
      width: 36px; height: 36px;
      display: grid; place-items: center;
      background: rgba(15, 23, 42, .8);
      border: 1px solid rgba(59, 130, 246, .30);
      border-radius: 8px;
      color: #93c5fd;
      cursor: pointer;
      transition: transform .15s, background .15s, box-shadow .15s;
    }
    .chrome--chat:hover {
      background: rgba(30, 41, 59, .9);
      transform: scale(1.08);
      box-shadow: 0 0 10px rgba(59,130,246,.5);
    }

    /* Vignette overlay — simulates 3D depth by darkening the corners. */
    .stage-vignette {
      position: absolute; inset: 0;
      z-index: 5;
      pointer-events: none;
      background:
        radial-gradient(ellipse 85% 70% at 50% 50%,
          transparent 38%,
          rgba(0, 0, 0, 0.28) 70%,
          rgba(0, 0, 0, 0.62) 100%);
    }

    /* Layer 6 — overlays / modals / toasts. */
    .layer { position: absolute; inset: 0; pointer-events: none; }
    .layer--overlays { z-index: 30; }
    .layer--modals   { z-index: 40; }
    .layer--toasts   { z-index: 50; }

    @media (max-width: 820px) {
      :host {
        --bench-card-w: clamp(58px, 8.6vw, 78px);
        --active-card-w: clamp(96px, 15vw, 128px);
        --resource-card-w: clamp(54px, 8vw, 72px);
        --hand-card-w: clamp(74px, 10.8vw, 94px);
        --hand-zone-h: clamp(108px, 16vh, 136px);
        --resource-zone-h: 16.5%;
        --deck-prize-offset: 4.2vh;
      }

      .stage-frame {
        perspective: 900px;
        perspective-origin: 50% 46%;
      }

      /* No rotateX here: a 3D transform on .stage-tilt projects card pixels and
         pointer hitboxes through different rounding paths, breaking drag & drop
         and hit-testing. The board stays on a flat plane; depth is conveyed by
         zone sizing, shadows and card animations. */

      .stage-mat {
        top: -3%;
      }

      .ghost--opp-prizes,
      .zone--opp-prizes {
        top: 7.6vh;
        left: 6%;
        width: 20%;
        height: 13.5%;
      }

      .ghost--opp-deck,
      .zone--opp-deck {
        top: 7.6vh;
        right: 1.25%;
        width: 15%;
        height: 13.5%;
      }

      .ghost--opp-bench,
      .zone--opp-bench {
        top: 8.8vh;
        width: 69%;
        height: 13.5%;
      }

      .zone--opp-active {
        top: 29%;
        left: 38%;
      }

      .zone--my-active {
        bottom: 36%;
        left: 62%;
      }

      .ghost--my-prizes,
      .zone--my-prizes {
        bottom: calc(var(--hand-zone-h) + 1.2vh);
        left: 6%;
        width: 21%;
        height: 14.5%;
      }

      .ghost--my-deck,
      .zone--my-deck {
        bottom: calc(var(--hand-zone-h) + 1.2vh);
        right: 1.25%;
        width: 17%;
        height: 14.5%;
      }

      .ghost--my-bench,
      .zone--my-bench {
        bottom: calc(var(--hand-zone-h) + 2.2vh);
        width: 70%;
        height: 14.5%;
      }

      .zone--opp-bench {
        --bench-card-w: clamp(50px, 7.8vw, 66px);
      }

      .zone--my-bench {
        --bench-card-w: clamp(56px, 8.4vw, 72px);
      }

      .zone--opp-prizes,
      .zone--opp-deck {
        --resource-card-w: clamp(48px, 7.5vw, 64px);
      }

      .zone--my-prizes,
      .zone--my-deck {
        --resource-card-w: clamp(50px, 7.8vw, 68px);
      }

      .zone--hand {
        left: 12%;
        width: 76%;
      }

      .zone--hud-right {
        top: auto;
        right: .75rem;
        bottom: calc(var(--hand-zone-h) + 1rem);
        align-items: flex-end;
      }

      .zone--bottom-left {
        left: .75rem;
        bottom: .6rem;
      }

      .chrome--gear {
        top: .65rem;
        right: .65rem;
        width: 40px;
        height: 40px;
      }
    }

    @media (max-width: 640px) {
      :host {
        --bench-card-w: clamp(43px, 11.6vw, 56px);
        --active-card-w: clamp(88px, 25vw, 116px);
        --resource-card-w: clamp(42px, 11vw, 54px);
        --hand-card-w: clamp(66px, 17vw, 82px);
        --hand-zone-h: clamp(112px, 16dvh, 132px);
        --mobile-top-safe: max(.55rem, env(safe-area-inset-top));
        --mobile-bottom-safe: max(.4rem, env(safe-area-inset-bottom));
        --resource-zone-h: 13%;
      }

      .stage-frame {
        perspective: 760px;
      }

      .stage-tilt {
        transform: none;
      }

      .stage-vignette {
        background:
          radial-gradient(ellipse 100% 74% at 50% 50%,
            transparent 48%,
            rgba(0, 0, 0, 0.22) 78%,
            rgba(0, 0, 0, 0.56) 100%);
      }

      .stage-mat {
        top: 0;
        opacity: .72;
        filter: saturate(.92) brightness(.78);
      }

      .ghost {
        border-radius: 8px;
        opacity: .48;
      }

      .ghost--opp-prizes,
      .zone--opp-prizes {
        top: calc(var(--mobile-top-safe) + 2.8rem);
        left: .45rem;
        width: 19%;
        height: 10.8dvh;
      }

      .ghost--opp-deck,
      .zone--opp-deck {
        top: calc(var(--mobile-top-safe) + 2.8rem);
        right: .45rem;
        width: 19%;
        height: 10.8dvh;
      }

      .ghost--opp-bench,
      .zone--opp-bench {
        top: calc(var(--mobile-top-safe) + 3.15rem);
        width: 56%;
        height: 10.4dvh;
        max-height: 5.9rem;
      }

      .zone--opp-bench {
        --bench-card-w: clamp(32px, 8.8vw, 44px);
      }

      .zone--my-bench {
        --bench-card-w: clamp(36px, 9.8vw, 48px);
      }

      .zone--opp-prizes,
      .zone--opp-deck {
        --resource-card-w: clamp(38px, 9.8vw, 48px);
      }

      .zone--my-prizes,
      .zone--my-deck {
        --resource-card-w: clamp(40px, 10.4vw, 52px);
      }

      .zone--opp-active {
        top: clamp(10.4rem, 25dvh, 13.5rem);
        left: 32%;
      }

      .zone--my-active {
        top: clamp(17.8rem, 43dvh, 23rem);
        bottom: auto;
        left: 68%;
      }

      .ghost--my-prizes,
      .zone--my-prizes {
        bottom: calc(var(--hand-zone-h) + 4.7rem + var(--mobile-bottom-safe));
        left: .45rem;
        width: 20%;
        height: 10.6dvh;
        max-height: 5.8rem;
      }

      .ghost--my-deck,
      .zone--my-deck {
        bottom: calc(var(--hand-zone-h) + 4.7rem + var(--mobile-bottom-safe));
        right: .45rem;
        width: 20%;
        height: 10.6dvh;
        max-height: 5.8rem;
      }

      .ghost--my-bench,
      .zone--my-bench {
        bottom: calc(var(--hand-zone-h) + 5rem + var(--mobile-bottom-safe));
        width: 56%;
        height: 10.4dvh;
        max-height: 5.9rem;
      }

      .zone--hand {
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: calc(var(--hand-zone-h) + var(--mobile-bottom-safe));
        align-items: flex-end;
        padding-bottom: var(--mobile-bottom-safe);
        box-sizing: border-box;
        z-index: 20;
        background:
          linear-gradient(180deg, transparent 0%, rgba(2, 6, 23, .78) 22%, rgba(2, 6, 23, .96) 100%);
        border-top: 1px solid rgba(255, 255, 255, .09);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }

      .zone--opp-hand-count {
        height: calc(var(--hand-zone-h) * .78);
      }

      .zone--hud-right {
        inset: auto 0 calc(var(--hand-zone-h) + var(--mobile-bottom-safe)) 0;
        height: 0;
        width: 100%;
        align-items: stretch;
        pointer-events: none;
        z-index: 22;
      }

      .zone--bottom-left {
        left: .5rem;
        bottom: calc(var(--hand-zone-h) + 1rem + var(--mobile-bottom-safe));
        z-index: 23;
      }

      .chrome--gear {
        top: var(--mobile-top-safe);
        right: .5rem;
        width: 42px;
        height: 42px;
        z-index: 24;
      }
    }

    @media (max-width: 430px) {
      :host {
        --active-card-w: clamp(82px, 23vw, 98px);
        --hand-card-w: clamp(60px, 16.4vw, 72px);
        --hand-zone-h: clamp(108px, 15dvh, 122px);
      }

      .zone--opp-active {
        top: clamp(9.8rem, 24dvh, 12.4rem);
        left: 32%;
      }

      .zone--my-active {
        top: clamp(16.8rem, 42dvh, 21.2rem);
        left: 68%;
      }

      .ghost--opp-bench,
      .zone--opp-bench,
      .ghost--my-bench,
      .zone--my-bench {
        width: 54%;
      }

      .zone--opp-bench {
        --bench-card-w: clamp(30px, 8.4vw, 39px);
      }

      .zone--my-bench {
        --bench-card-w: clamp(34px, 9.4vw, 43px);
      }
    }
  `],
  host: { class: 'block' },
})
export class ArenaStageComponent {
  readonly started = input(false);
  readonly gearClicked = output<void>();
}
