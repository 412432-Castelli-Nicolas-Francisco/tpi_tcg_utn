import {
  animate,
  keyframes,
  state,
  style,
  transition,
  trigger,
} from '@angular/animations';

export const loginAnimations = [
  trigger('cardReveal', [
    transition(':enter', [
      style({ opacity: 0, transform: 'translateY(24px) scale(0.97)' }),
      animate(
        '800ms cubic-bezier(0.22, 1, 0.36, 1)',
        style({ opacity: 1, transform: 'translateY(0) scale(1)' })
      ),
    ]),
  ]),

  trigger('shake', [
    state('false', style({})),
    state('true', style({})),
    transition('false => true', [
      animate(
        '500ms ease',
        keyframes([
          style({ transform: 'translateX(0)', offset: 0 }),
          style({ transform: 'translateX(-8px)', offset: 0.2 }),
          style({ transform: 'translateX(8px)', offset: 0.4 }),
          style({ transform: 'translateX(-5px)', offset: 0.6 }),
          style({ transform: 'translateX(5px)', offset: 0.8 }),
          style({ transform: 'translateX(0)', offset: 1 }),
        ])
      ),
    ]),
  ]),

  trigger('successPop', [
    transition(':enter', [
      style({ opacity: 0, transform: 'scale(0.5)' }),
      animate(
        '500ms 100ms cubic-bezier(0.22, 1, 0.36, 1)',
        style({ opacity: 1, transform: 'scale(1)' })
      ),
    ]),
  ]),

  trigger('fadeUp', [
    transition(':enter', [
      style({ opacity: 0, transform: 'translateY(12px)' }),
      animate(
        '600ms cubic-bezier(0.22, 1, 0.36, 1)',
        style({ opacity: 1, transform: 'translateY(0)' })
      ),
    ]),
  ]),
];
