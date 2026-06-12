const ENERGY_ICON_FILES: Record<string, string> = {
  Colorless: 'colorless_energy_card_vector_symbol_by_biochao_dezrwzj.svg',
  Darkness: 'dark_energy_card_vector_symbol_by_biochao_dezrx06.svg',
  Dragon: 'dragon_energy_card_vector_symbol_by_biochao_dezrx0m.svg',
  Fairy: 'fairy_energy_card_vector_symbol_by_biochao_dezrx1n.svg',
  Fighting: 'fighting_energy_card_vector_symbol_by_biochao_dezrx1z.svg',
  Fire: 'fire_energy_card_vector_symbol_by_biochao_dezrx2m.svg',
  Grass: 'grass_energy_card_vector_symbol_by_biochao_dezrx3b.svg',
  Lightning: 'electric_energy_card_vector_symbol_by_biochao_dezrx16.svg',
  Metal: 'steel_energy_card_vector_symbol_by_biochao_dezrx4z.svg',
  Psychic: 'psychic_energy_card_vector_symbol_by_biochao_dezrx4c.svg',
  Water: 'water_energy_card_vector_symbol_by_biochao_dezrx5f.svg',
};

const BASIC_ENERGY_CARD_TYPES: Record<string, string> = {
  'xy1-132': 'Grass',
  'xy1-133': 'Fire',
  'xy1-134': 'Water',
  'xy1-135': 'Lightning',
  'xy1-136': 'Psychic',
  'xy1-137': 'Fighting',
  'xy1-138': 'Darkness',
  'xy1-139': 'Metal',
  'xy1-140': 'Fairy',
};

export function energyIconUrl(typeOrCardId: string): string {
  const type = BASIC_ENERGY_CARD_TYPES[typeOrCardId] ?? typeOrCardId;
  const file = ENERGY_ICON_FILES[type] ?? ENERGY_ICON_FILES['Colorless'];
  return `/energyTypeIconsv3/${file}`;
}
