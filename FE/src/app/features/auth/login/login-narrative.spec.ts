import { randomNarrativeIndex } from './login.component';

describe('randomNarrativeIndex', () => {
  it('devuelve un indice dentro del rango de narrativas', () => {
    expect(randomNarrativeIndex(() => 0)).toBe(0);
    expect(randomNarrativeIndex(() => 0.999999)).toBe(4);
  });
});
