const fs = require('fs');
const en = JSON.parse(fs.readFileSync('FE/public/i18n/en.json', 'utf8'));
const es = JSON.parse(fs.readFileSync('FE/public/i18n/es.json', 'utf8'));

es.CARD_TEXT = {
  "XY1_1": {
    "ATTACKS": [
      {
        "NAME": "Polvo Veneno",
        "TEXT": "El Pokémon Activo de tu oponente ahora está Envenenado."
      },
      {
        "NAME": "Martillo Jungla",
        "TEXT": "Cura 30 puntos de daño a este Pokémon."
      }
    ],
    "RULES": [
      "Regla Pokémon-EX: Cuando un Pokémon-EX queda Fuera de Combate, tu oponente toma 2 cartas de Premio."
    ]
  },
  "XY1_2": {
    "ATTACKS": [
      {
        "NAME": "Enredadera Crisis",
        "TEXT": "El Pokémon Activo de tu oponente ahora está Paralizado y Envenenado."
      }
    ],
    "RULES": [
      "Regla de Mega Evolución: Cuando 1 de tus Pokémon se convierte en un Pokémon Mega Evolución, tu turno termina.",
      "Regla Pokémon-EX: Cuando un Pokémon-EX queda Fuera de Combate, tu oponente toma 2 cartas de Premio."
    ]
  },
  "XY1_97": {
    "ATTACKS": [
      {
        "NAME": "Avance",
        "TEXT": "Este ataque hace 30 puntos de daño a 1 de los Pokémon en Banca de tu oponente. (No apliques Debilidad y Resistencia para los Pokémon en Banca)."
      },
      {
        "NAME": "Rayo X",
        "TEXT": "Este Pokémon no puede usar Rayo X durante tu próximo turno."
      }
    ],
    "RULES": [
      "Regla Pokémon-EX: Cuando un Pokémon-EX queda Fuera de Combate, tu oponente toma 2 cartas de Premio."
    ]
  }
};

fs.writeFileSync('FE/public/i18n/es.json', JSON.stringify(es, null, 2));
