const PALETTE = [
  '#ff6b6b', // rojo coral
  '#ffd93d', // amarillo
  '#6bcb77', // verde
  '#4d96ff', // azul
  '#ff9f43', // naranja
  '#c44dff', // violeta
  '#00d4ff', // cyan
  '#ff4da6', // rosa
  '#a8ff3e', // lima
  '#3effdc', // menta
  '#f06595', // rosa oscuro
  '#ffb347', // durazno
];

/** Devuelve un color hex consistente para un username dado. */
export function playerColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
