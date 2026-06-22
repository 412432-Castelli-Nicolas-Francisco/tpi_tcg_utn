import {
  AnimationMixer,
  Box3,
  CanvasTexture,
  LinearFilter,
  Object3D,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { loadGltf, modelUrl } from './asset-loader';
import { ExhibitSpot } from './scene-builder';

interface ExhibitDefTmr {
  url: string;
  name: string;
  /** Altura objetivo en unidades de mundo (jugador = 4). Default: 3. */
  targetHeight?: number;
}

/** Modelos del museo B — fuente: The Models Resource (DAE → GLB). */
const EXHIBITS_TMR: ExhibitDefTmr[] = [
{ url: 'creature-bulbasaur-tmr.glb', name: 'Bulbasaur' },
  { url: 'creature-charmander-tmr.glb', name: 'Charmander' },
  { url: 'creature-charmeleon-tmr.glb', name: 'Charmeleon' },
  { url: 'creature-raichu-tmr.glb', name: 'Raichu' },
  { url: 'creature-raichu-alolan-tmr.glb', name: 'Raichu (Alola)' },
  { url: 'creature-jigglypuff-tmr.glb', name: 'Jigglypuff' },
  { url: 'creature-wigglytuff-tmr.glb', name: 'Wigglytuff' },
  { url: 'creature-venonat-tmr.glb', name: 'Venonat' },
  { url: 'creature-venomoth-tmr.glb', name: 'Venomoth' },
  { url: 'creature-diglett-tmr.glb', name: 'Diglett' },
  { url: 'creature-diglett-alolan-tmr.glb', name: 'Diglett (Alola)' },
  { url: 'creature-dugtrio-tmr.glb', name: 'Dugtrio' },
  { url: 'creature-dugtrio-alolan-tmr.glb', name: 'Dugtrio (Alola)' },
  { url: 'creature-meowth-tmr.glb', name: 'Meowth' },
  { url: 'creature-meowth-alolan-tmr.glb', name: 'Meowth (Alola)' },
  { url: 'creature-meowth-galarian-tmr.glb', name: 'Meowth (Galar)' },
  { url: 'creature-persian-tmr.glb', name: 'Persian' },
  { url: 'creature-persian-alolan-tmr.glb', name: 'Persian (Alola)' },
  { url: 'creature-psyduck-tmr.glb', name: 'Psyduck' },
  { url: 'creature-golduck-tmr.glb', name: 'Golduck' },
  { url: 'creature-mankey-tmr.glb', name: 'Mankey' },
  { url: 'creature-primeape-tmr.glb', name: 'Primeape' },
  { url: 'creature-growlithe-tmr.glb', name: 'Growlithe' },
  { url: 'creature-growlithe-hisuian-tmr.glb', name: 'Growlithe (Hisui)' },
  { url: 'creature-arcanine-tmr.glb', name: 'Arcanine' },
  { url: 'creature-arcanine-hisuian-tmr.glb', name: 'Arcanine (Hisui)' },
  { url: 'creature-slowpoke-tmr.glb', name: 'Slowpoke' },
  { url: 'creature-slowpoke-galarian-tmr.glb', name: 'Slowpoke (Galar)' },
  { url: 'creature-slowbro-tmr.glb', name: 'Slowbro' },
  { url: 'creature-slowbro-galarian-tmr.glb', name: 'Slowbro (Galar)' },
  { url: 'creature-magnemite-tmr.glb', name: 'Magnemite' },
  { url: 'creature-magneton-tmr.glb', name: 'Magneton' },
  { url: 'creature-grimer-tmr.glb', name: 'Grimer' },
  { url: 'creature-grimer-alolan-tmr.glb', name: 'Grimer (Alola)' },
  { url: 'creature-muk-tmr.glb', name: 'Muk' },
  { url: 'creature-muk-alolan-tmr.glb', name: 'Muk (Alola)' },
  { url: 'creature-shellder-tmr.glb', name: 'Shellder' },
  { url: 'creature-cloyster-tmr.glb', name: 'Cloyster' },
  { url: 'creature-gastly-tmr.glb', name: 'Gastly' },
  { url: 'creature-haunter-tmr.glb', name: 'Haunter' },
  { url: 'creature-drowzee-tmr.glb', name: 'Drowzee' },
  { url: 'creature-hypno-tmr.glb', name: 'Hypno' },
  { url: 'creature-voltorb-tmr.glb', name: 'Voltorb' },
  { url: 'creature-voltorb-hisuian-tmr.glb', name: 'Voltorb (Hisui)' },
  { url: 'creature-electrode-tmr.glb', name: 'Electrode' },
  { url: 'creature-electrode-hisuian-tmr.glb', name: 'Electrode (Hisui)' },
  { url: 'creature-chansey-tmr.glb', name: 'Chansey' },
  { url: 'creature-scyther-tmr.glb', name: 'Scyther' },
  { url: 'creature-tauros-tmr.glb', name: 'Tauros' },
  { url: 'creature-tauros-paldean-tmr.glb', name: 'Tauros (Paldea)' },
  { url: 'creature-magikarp-tmr.glb', name: 'Magikarp' },
  { url: 'creature-gyarados-tmr.glb', name: 'Gyarados' },
  { url: 'creature-ditto-tmr.glb', name: 'Ditto' },
  { url: 'creature-vaporeon-tmr.glb', name: 'Vaporeon' },
  { url: 'creature-jolteon-tmr.glb', name: 'Jolteon' },
  { url: 'creature-flareon-tmr.glb', name: 'Flareon' },
  { url: 'creature-articuno-tmr.glb', name: 'Articuno' },
  { url: 'creature-articuno-galarian-tmr.glb', name: 'Articuno (Galar)' },
  { url: 'creature-zapdos-tmr.glb', name: 'Zapdos' },
  { url: 'creature-zapdos-galarian-tmr.glb', name: 'Zapdos (Galar)' },
  { url: 'creature-moltres-tmr.glb', name: 'Moltres' },
  { url: 'creature-moltres-galarian-tmr.glb', name: 'Moltres (Galar)' },
  { url: 'creature-dratini-tmr.glb', name: 'Dratini' },
  { url: 'creature-dragonair-tmr.glb', name: 'Dragonair' },
  { url: 'creature-dragonite-tmr.glb', name: 'Dragonite' },
  { url: 'creature-mew-tmr.glb', name: 'Mew' },
  { url: 'creature-cyndaquil-tmr.glb', name: 'Cyndaquil' },
  { url: 'creature-quilava-tmr.glb', name: 'Quilava' },
  { url: 'creature-typhlosion-tmr.glb', name: 'Typhlosion' },
  { url: 'creature-typhlosion-hisuian-tmr.glb', name: 'Typhlosion (Hisui)' },
  { url: 'creature-pichu-tmr.glb', name: 'Pichu' },
  { url: 'creature-igglybuff-tmr.glb', name: 'Igglybuff' },
  { url: 'creature-mareep-tmr.glb', name: 'Mareep' },
  { url: 'creature-flaaffy-tmr.glb', name: 'Flaaffy' },
  { url: 'creature-ampharos-tmr.glb', name: 'Ampharos' },
  { url: 'creature-marill-tmr.glb', name: 'Marill' },
  { url: 'creature-azumarill-tmr.glb', name: 'Azumarill' },
  { url: 'creature-sudowoodo-tmr.glb', name: 'Sudowoodo' },
  { url: 'creature-hoppip-tmr.glb', name: 'Hoppip' },
  { url: 'creature-skiploom-tmr.glb', name: 'Skiploom' },
  { url: 'creature-jumpluff-tmr.glb', name: 'Jumpluff' },
  { url: 'creature-sunkern-tmr.glb', name: 'Sunkern' },
  { url: 'creature-sunflora-tmr.glb', name: 'Sunflora' },
  { url: 'creature-wooper-tmr.glb', name: 'Wooper' },
  { url: 'creature-wooper-paldean-tmr.glb', name: 'Wooper (Paldea)' },
  { url: 'creature-quagsire-tmr.glb', name: 'Quagsire' },
  { url: 'creature-espeon-tmr.glb', name: 'Espeon' },
  { url: 'creature-umbreon-tmr.glb', name: 'Umbreon' },
  { url: 'creature-murkrow-tmr.glb', name: 'Murkrow' },
  { url: 'creature-slowking-tmr.glb', name: 'Slowking' },
  { url: 'creature-slowking-galarian-tmr.glb', name: 'Slowking (Galar)' },
  { url: 'creature-misdreavus-tmr.glb', name: 'Misdreavus' },
  { url: 'creature-girafarig-tmr.glb', name: 'Girafarig' },
  { url: 'creature-pineco-tmr.glb', name: 'Pineco' },
  { url: 'creature-forretress-tmr.glb', name: 'Forretress' },
  { url: 'creature-dunsparce-tmr.glb', name: 'Dunsparce' },
  { url: 'creature-qwilfish-tmr.glb', name: 'Qwilfish' },
  { url: 'creature-qwilfish-hisuian-tmr.glb', name: 'Qwilfish (Hisui)' },
  { url: 'creature-scizor-tmr.glb', name: 'Scizor' },
  { url: 'creature-heracross-tmr.glb', name: 'Heracross' },
  { url: 'creature-sneasel-tmr.glb', name: 'Sneasel' },
  { url: 'creature-sneasel-hisuian-tmr.glb', name: 'Sneasel (Hisui)' },
  { url: 'creature-teddiursa-tmr.glb', name: 'Teddiursa' },
  { url: 'creature-ursaring-tmr.glb', name: 'Ursaring' },
  { url: 'creature-delibird-tmr.glb', name: 'Delibird' },
  { url: 'creature-houndour-tmr.glb', name: 'Houndour' },
  { url: 'creature-houndoom-tmr.glb', name: 'Houndoom' },
  { url: 'creature-phanpy-tmr.glb', name: 'Phanpy' },
  { url: 'creature-donphan-tmr.glb', name: 'Donphan' },
  { url: 'creature-stantler-tmr.glb', name: 'Stantler' },
  { url: 'creature-blissey-tmr.glb', name: 'Blissey' },
  { url: 'creature-larvitar-tmr.glb', name: 'Larvitar' },
  { url: 'creature-pupitar-tmr.glb', name: 'Pupitar' },
  { url: 'creature-tyranitar-tmr.glb', name: 'Tyranitar' },
  { url: 'creature-wingull-tmr.glb', name: 'Wingull' },
  { url: 'creature-pelipper-tmr.glb', name: 'Pelipper' },
  { url: 'creature-ralts-tmr.glb', name: 'Ralts' },
  { url: 'creature-kirlia-tmr.glb', name: 'Kirlia' },
  { url: 'creature-surskit-tmr.glb', name: 'Surskit' },
  { url: 'creature-masquerain-tmr.glb', name: 'Masquerain' },
  { url: 'creature-shroomish-tmr.glb', name: 'Shroomish' },
  { url: 'creature-breloom-tmr.glb', name: 'Breloom' },
  { url: 'creature-slakoth-tmr.glb', name: 'Slakoth' },
  { url: 'creature-vigoroth-tmr.glb', name: 'Vigoroth' },
  { url: 'creature-slaking-tmr.glb', name: 'Slaking' },
  { url: 'creature-makuhita-tmr.glb', name: 'Makuhita' },
  { url: 'creature-hariyama-tmr.glb', name: 'Hariyama' },
  { url: 'creature-azurill-tmr.glb', name: 'Azurill' },
  { url: 'creature-sableye-tmr.glb', name: 'Sableye' },
  { url: 'creature-meditite-tmr.glb', name: 'Meditite' },
  { url: 'creature-medicham-tmr.glb', name: 'Medicham' },
  { url: 'creature-gulpin-tmr.glb', name: 'Gulpin' },
  { url: 'creature-swalot-tmr.glb', name: 'Swalot' },
  { url: 'creature-numel-tmr.glb', name: 'Numel' },
  { url: 'creature-camerupt-tmr.glb', name: 'Camerupt' },
  { url: 'creature-torkoal-tmr.glb', name: 'Torkoal' },
  { url: 'creature-spoink-tmr.glb', name: 'Spoink' },
  { url: 'creature-grumpig-tmr.glb', name: 'Grumpig' },
  { url: 'creature-cacnea-tmr.glb', name: 'Cacnea' },
  { url: 'creature-cacturne-tmr.glb', name: 'Cacturne' },
  { url: 'creature-swablu-tmr.glb', name: 'Swablu' },
  { url: 'creature-altaria-tmr.glb', name: 'Altaria' },
  { url: 'creature-zangoose-tmr.glb', name: 'Zangoose' },
  { url: 'creature-seviper-tmr.glb', name: 'Seviper' },
  { url: 'creature-barboach-tmr.glb', name: 'Barboach' },
  { url: 'creature-whiscash-tmr.glb', name: 'Whiscash' },
  { url: 'creature-shuppet-tmr.glb', name: 'Shuppet' },
  { url: 'creature-banette-tmr.glb', name: 'Banette' },
  { url: 'creature-tropius-tmr.glb', name: 'Tropius' },
  { url: 'creature-snorunt-tmr.glb', name: 'Snorunt' },
  { url: 'creature-glalie-tmr.glb', name: 'Glalie' },
  { url: 'creature-luvdisc-tmr.glb', name: 'Luvdisc' },
  { url: 'creature-bagon-tmr.glb', name: 'Bagon' },
  { url: 'creature-shelgon-tmr.glb', name: 'Shelgon' },
  { url: 'creature-salamence-tmr.glb', name: 'Salamence' },
  { url: 'creature-kyogre-tmr.glb', name: 'Kyogre' },
  { url: 'creature-groudon-tmr.glb', name: 'Groudon' },
  { url: 'creature-rayquaza-tmr.glb', name: 'Rayquaza' },
  { url: 'creature-starly-tmr.glb', name: 'Starly' },
  { url: 'creature-staravia-tmr.glb', name: 'Staravia' },
  { url: 'creature-staraptor-tmr.glb', name: 'Staraptor' },
  { url: 'creature-kricketot-tmr.glb', name: 'Kricketot' },
  { url: 'creature-kricketune-tmr.glb', name: 'Kricketune' },
  { url: 'creature-shinx-tmr.glb', name: 'Shinx' },
  { url: 'creature-luxio-tmr.glb', name: 'Luxio' },
  { url: 'creature-luxray-tmr.glb', name: 'Luxray' },
  { url: 'creature-combee-tmr.glb', name: 'Combee' },
  { url: 'creature-vespiquen-tmr.glb', name: 'Vespiquen' },
  { url: 'creature-pachirisu-tmr.glb', name: 'Pachirisu' },
  { url: 'creature-buizel-tmr.glb', name: 'Buizel' },
  { url: 'creature-floatzel-tmr.glb', name: 'Floatzel' },
  { url: 'creature-shellos-tmr.glb', name: 'Shellos' },
  { url: 'creature-gastrodon-tmr.glb', name: 'Gastrodon' },
  { url: 'creature-drifloon-tmr.glb', name: 'Drifloon' },
  { url: 'creature-drifblim-tmr.glb', name: 'Drifblim' },
  { url: 'creature-mismagius-tmr.glb', name: 'Mismagius' },
  { url: 'creature-honchkrow-tmr.glb', name: 'Honchkrow' },
  { url: 'creature-stunky-tmr.glb', name: 'Stunky' },
  { url: 'creature-skuntank-tmr.glb', name: 'Skuntank' },
  { url: 'creature-bronzor-tmr.glb', name: 'Bronzor' },
  { url: 'creature-bronzong-tmr.glb', name: 'Bronzong' },
  { url: 'creature-bonsly-tmr.glb', name: 'Bonsly' },
  { url: 'creature-happiny-tmr.glb', name: 'Happiny' },
  { url: 'creature-spiritomb-tmr.glb', name: 'Spiritomb' },
  { url: 'creature-gible-tmr.glb', name: 'Gible' },
  { url: 'creature-gabite-tmr.glb', name: 'Gabite' },
  { url: 'creature-garchomp-tmr.glb', name: 'Garchomp' },
  { url: 'creature-riolu-tmr.glb', name: 'Riolu' },
  { url: 'creature-hippopotas-tmr.glb', name: 'Hippopotas' },
  { url: 'creature-hippowdon-tmr.glb', name: 'Hippowdon' },
  { url: 'creature-croagunk-tmr.glb', name: 'Croagunk' },
  { url: 'creature-toxicroak-tmr.glb', name: 'Toxicroak' },
  { url: 'creature-finneon-tmr.glb', name: 'Finneon' },
  { url: 'creature-lumineon-tmr.glb', name: 'Lumineon' },
  { url: 'creature-snover-tmr.glb', name: 'Snover' },
  { url: 'creature-abomasnow-tmr.glb', name: 'Abomasnow' },
  { url: 'creature-weavile-tmr.glb', name: 'Weavile' },
  { url: 'creature-magnezone-tmr.glb', name: 'Magnezone' },
  { url: 'creature-glaceon-tmr.glb', name: 'Glaceon' },
  { url: 'creature-gallade-tmr.glb', name: 'Gallade' },
  { url: 'creature-froslass-tmr.glb', name: 'Froslass' },
  { url: 'creature-rotom-tmr.glb', name: 'Rotom' },
  { url: 'creature-uxie-tmr.glb', name: 'Uxie' },
  { url: 'creature-mesprit-tmr.glb', name: 'Mesprit' },
  { url: 'creature-azelf-tmr.glb', name: 'Azelf' },
  { url: 'creature-dialga-tmr.glb', name: 'Dialga' },
  { url: 'creature-palkia-tmr.glb', name: 'Palkia' },
  { url: 'creature-heatran-tmr.glb', name: 'Heatran' },
  { url: 'creature-giratina-tmr.glb', name: 'Giratina' },
  { url: 'creature-cresselia-tmr.glb', name: 'Cresselia' },
  { url: 'creature-arceus-tmr.glb', name: 'Arceus' },
  { url: 'creature-oshawott-tmr.glb', name: 'Oshawott' },
  { url: 'creature-dewott-tmr.glb', name: 'Dewott' },
  { url: 'creature-samurott-tmr.glb', name: 'Samurott' },
  { url: 'creature-samurott-hisuian-tmr.glb', name: 'Samurott (Hisui)' },
  { url: 'creature-petilil-tmr.glb', name: 'Petilil' },
  { url: 'creature-lilligant-tmr.glb', name: 'Lilligant' },
  { url: 'creature-lilligant-hisuian-tmr.glb', name: 'Lilligant (Hisui)' },
  { url: 'creature-basculin-tmr.glb', name: 'Basculin' },
  { url: 'creature-sandile-tmr.glb', name: 'Sandile' },
  { url: 'creature-krokorok-tmr.glb', name: 'Krokorok' },
  { url: 'creature-krookodile-tmr.glb', name: 'Krookodile' },
  { url: 'creature-zorua-tmr.glb', name: 'Zorua' },
  { url: 'creature-zorua-hisuian-tmr.glb', name: 'Zorua (Hisui)' },
  { url: 'creature-zoroark-tmr.glb', name: 'Zoroark' },
  { url: 'creature-zoroark-hisuian-tmr.glb', name: 'Zoroark (Hisui)' },
  { url: 'creature-gothita-tmr.glb', name: 'Gothita' },
  { url: 'creature-gothorita-tmr.glb', name: 'Gothorita' },
  { url: 'creature-gothitelle-tmr.glb', name: 'Gothitelle' },
  { url: 'creature-deerling-tmr.glb', name: 'Deerling' },
  { url: 'creature-sawsbuck-tmr.glb', name: 'Sawsbuck' },
  { url: 'creature-foongus-tmr.glb', name: 'Foongus' },
  { url: 'creature-alomomola-tmr.glb', name: 'Alomomola' },
  { url: 'creature-tynamo-tmr.glb', name: 'Tynamo' },
  { url: 'creature-eelektrik-tmr.glb', name: 'Eelektrik' },
  { url: 'creature-eelektross-tmr.glb', name: 'Eelektross' },
  { url: 'creature-axew-tmr.glb', name: 'Axew' },
  { url: 'creature-fraxure-tmr.glb', name: 'Fraxure' },
  { url: 'creature-haxorus-tmr.glb', name: 'Haxorus' },
  { url: 'creature-cubchoo-tmr.glb', name: 'Cubchoo' },
  { url: 'creature-beartic-tmr.glb', name: 'Beartic' },
  { url: 'creature-cryogonal-tmr.glb', name: 'Cryogonal' },
  { url: 'creature-pawniard-tmr.glb', name: 'Pawniard' },
  { url: 'creature-bisharp-tmr.glb', name: 'Bisharp' },
  { url: 'creature-rufflet-tmr.glb', name: 'Rufflet' },
  { url: 'creature-braviary-tmr.glb', name: 'Braviary' },
  { url: 'creature-braviary-hisuian-tmr.glb', name: 'Braviary (Hisui)' },
  { url: 'creature-deino-tmr.glb', name: 'Deino' },
  { url: 'creature-zweilous-tmr.glb', name: 'Zweilous' },
  { url: 'creature-hydreigon-tmr.glb', name: 'Hydreigon' },
  { url: 'creature-larvesta-tmr.glb', name: 'Larvesta' },
  { url: 'creature-volcarona-tmr.glb', name: 'Volcarona' },
  { url: 'creature-tornadus-tmr.glb', name: 'Tornadus' },
  { url: 'creature-thundurus-tmr.glb', name: 'Thundurus' },
  { url: 'creature-reshiram-tmr.glb', name: 'Reshiram' },
  { url: 'creature-landorus-tmr.glb', name: 'Landorus' },
  { url: 'creature-chespin-tmr.glb', name: 'Chespin' },
  { url: 'creature-quilladin-tmr.glb', name: 'Quilladin' },
  { url: 'creature-chesnaught-tmr.glb', name: 'Chesnaught' },
  { url: 'creature-fennekin-tmr.glb', name: 'Fennekin' },
  { url: 'creature-braixen-tmr.glb', name: 'Braixen' },
  { url: 'creature-delphox-tmr.glb', name: 'Delphox' },
  { url: 'creature-froakie-tmr.glb', name: 'Froakie' },
  { url: 'creature-frogadier-tmr.glb', name: 'Frogadier' },
  { url: 'creature-greninja-tmr.glb', name: 'Greninja' },
  { url: 'creature-fletchling-tmr.glb', name: 'Fletchling' },
  { url: 'creature-fletchinder-tmr.glb', name: 'Fletchinder' },
  { url: 'creature-talonflame-tmr.glb', name: 'Talonflame' },
  { url: 'creature-scatterbug-tmr.glb', name: 'Scatterbug' },
  { url: 'creature-spewpa-tmr.glb', name: 'Spewpa' },
  { url: 'creature-vivillon-tmr.glb', name: 'Vivillon' },
  { url: 'creature-litleo-tmr.glb', name: 'Litleo' },
  { url: 'creature-flabebe-tmr.glb', name: 'Flabebe' },
  { url: 'creature-floette-tmr.glb', name: 'Floette' },
  { url: 'creature-florges-tmr.glb', name: 'Florges' },
  { url: 'creature-skiddo-tmr.glb', name: 'Skiddo' },
  { url: 'creature-gogoat-tmr.glb', name: 'Gogoat' },
  { url: 'creature-skrelp-tmr.glb', name: 'Skrelp' },
  { url: 'creature-dragalge-tmr.glb', name: 'Dragalge' },
  { url: 'creature-clauncher-tmr.glb', name: 'Clauncher' },
  { url: 'creature-clawitzer-tmr.glb', name: 'Clawitzer' },
  { url: 'creature-sylveon-tmr.glb', name: 'Sylveon' },
  { url: 'creature-hawlucha-tmr.glb', name: 'Hawlucha' },
  { url: 'creature-dedenne-tmr.glb', name: 'Dedenne' },
  { url: 'creature-carbink-tmr.glb', name: 'Carbink' },
  { url: 'creature-goomy-tmr.glb', name: 'Goomy' },
  { url: 'creature-sliggoo-tmr.glb', name: 'Sliggoo' },
  { url: 'creature-sliggoo-hisuian-tmr.glb', name: 'Sliggoo (Hisui)' },
  { url: 'creature-goodra-tmr.glb', name: 'Goodra' },
  { url: 'creature-goodra-hisuian-tmr.glb', name: 'Goodra (Hisui)' },
  { url: 'creature-klefki-tmr.glb', name: 'Klefki' },
  { url: 'creature-bergmite-tmr.glb', name: 'Bergmite' },
  { url: 'creature-avalugg-tmr.glb', name: 'Avalugg' },
  { url: 'creature-avalugg-hisuian-tmr.glb', name: 'Avalugg (Hisui)' },
  { url: 'creature-noibat-tmr.glb', name: 'Noibat' },
  { url: 'creature-noivern-tmr.glb', name: 'Noivern' },
  { url: 'creature-diancie-tmr.glb', name: 'Diancie' },
  { url: 'creature-hoopa-tmr.glb', name: 'Hoopa' },
  { url: 'creature-volcanion-tmr.glb', name: 'Volcanion' },
  { url: 'creature-rowlet-tmr.glb', name: 'Rowlet' },
  { url: 'creature-dartrix-tmr.glb', name: 'Dartrix' },
  { url: 'creature-decidueye-tmr.glb', name: 'Decidueye' },
  { url: 'creature-decidueye-hisuian-tmr.glb', name: 'Decidueye (Hisui)' },
  { url: 'creature-yungoos-tmr.glb', name: 'Yungoos' },
  { url: 'creature-gumshoos-tmr.glb', name: 'Gumshoos' },
  { url: 'creature-crabrawler-tmr.glb', name: 'Crabrawler' },
  { url: 'creature-crabominable-tmr.glb', name: 'Crabominable' },
  { url: 'creature-oricorio-tmr.glb', name: 'Oricorio' },
  { url: 'creature-rockruff-tmr.glb', name: 'Rockruff' },
  { url: 'creature-lycanroc-tmr.glb', name: 'Lycanroc' },
  { url: 'creature-mareanie-tmr.glb', name: 'Mareanie' },
  { url: 'creature-toxapex-tmr.glb', name: 'Toxapex' },
  { url: 'creature-mudbray-tmr.glb', name: 'Mudbray' },
  { url: 'creature-fomantis-tmr.glb', name: 'Fomantis' },
  { url: 'creature-lurantis-tmr.glb', name: 'Lurantis' },
  { url: 'creature-salandit-tmr.glb', name: 'Salandit' },
  { url: 'creature-salazzle-tmr.glb', name: 'Salazzle' },
  { url: 'creature-bounsweet-tmr.glb', name: 'Bounsweet' },
  { url: 'creature-steenee-tmr.glb', name: 'Steenee' },
  { url: 'creature-tsareena-tmr.glb', name: 'Tsareena' },
  { url: 'creature-oranguru-tmr.glb', name: 'Oranguru' },
  { url: 'creature-passimian-tmr.glb', name: 'Passimian' },
  { url: 'creature-sandygast-tmr.glb', name: 'Sandygast' },
  { url: 'creature-palossand-tmr.glb', name: 'Palossand' },
  { url: 'creature-komala-tmr.glb', name: 'Komala' },
  { url: 'creature-mimikyu-tmr.glb', name: 'Mimikyu' },
  { url: 'creature-bruxish-tmr.glb', name: 'Bruxish' },
  { url: 'creature-kubfu-tmr.glb', name: 'Kubfu' },
  { url: 'creature-urshifu-tmr.glb', name: 'Urshifu' },
  { url: 'creature-ursaluna-bloodmoon-tmr.glb', name: 'Ursaluna Bloodmoon' },
  { url: 'creature-sprigatito-tmr.glb', name: 'Sprigatito' },
  { url: 'creature-floragato-tmr.glb', name: 'Floragato' },
  { url: 'creature-meowscarada-tmr.glb', name: 'Meowscarada' },
  { url: 'creature-fuecoco-tmr.glb', name: 'Fuecoco' },
  { url: 'creature-crocalor-tmr.glb', name: 'Crocalor' },
  { url: 'creature-skeledirge-tmr.glb', name: 'Skeledirge' },
  { url: 'creature-quaxly-tmr.glb', name: 'Quaxly' },
  { url: 'creature-quaxwell-tmr.glb', name: 'Quaxwell' },
  { url: 'creature-lechonk-tmr.glb', name: 'Lechonk' },
  { url: 'creature-fidough-tmr.glb', name: 'Fidough' },
  { url: 'creature-dachsbun-tmr.glb', name: 'Dachsbun' },
  { url: 'creature-arboliva-tmr.glb', name: 'Arboliva' },
  { url: 'creature-kilowattrel-tmr.glb', name: 'Kilowattrel' },
  { url: 'creature-maschiff-tmr.glb', name: 'Maschiff' },
  { url: 'creature-grafaiai-tmr.glb', name: 'Grafaiai' },
  { url: 'creature-tinkatuff-tmr.glb', name: 'Tinkatuff' },
  { url: 'creature-tinkaton-tmr.glb', name: 'Tinkaton' },
  { url: 'creature-revavroom-tmr.glb', name: 'Revavroom' },
  { url: 'creature-cyclizar-tmr.glb', name: 'Cyclizar' },
  { url: 'creature-clodsire-tmr.glb', name: 'Clodsire' },
  { url: 'creature-farigiraf-tmr.glb', name: 'Farigiraf' },
  { url: 'creature-dudunsparce-tmr.glb', name: 'Dudunsparce' },
  { url: 'creature-scream-tail-tmr.glb', name: 'Scream Tail' },
  { url: 'creature-flutter-mane-tmr.glb', name: 'Flutter Mane' },
  { url: 'creature-iron-thorns-tmr.glb', name: 'Iron Thorns' },
  { url: 'creature-chien-pao-tmr.glb', name: 'Chien Pao' },
  { url: 'creature-roaring-moon-tmr.glb', name: 'Roaring Moon' },
  { url: 'creature-iron-valiant-tmr.glb', name: 'Iron Valiant' },
  { url: 'creature-walking-wake-tmr.glb', name: 'Walking Wake' },
  { url: 'creature-iron-leaves-tmr.glb', name: 'Iron Leaves' },
  { url: 'creature-okidogi-tmr.glb', name: 'Okidogi' },
  { url: 'creature-munkidori-tmr.glb', name: 'Munkidori' },
  { url: 'creature-fezandipiti-tmr.glb', name: 'Fezandipiti' },
];

const ANIM_CULL_DIST = 75;

interface Exhibit {
  root: Object3D;
  mixer?: AnimationMixer;
  label: Sprite;
}

interface CachedModel {
  scene: Object3D;
  clip?: import('three').AnimationClip;
  scale: number;
  foot: number;
  height: number;
}

export class ExhibitManagerTmr {
  private readonly exhibits: Exhibit[] = [];
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly tmp = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly spots: ExhibitSpot[],
  ) {}

  async load(): Promise<void> {
    const cache = new Map<string, CachedModel>();

    for (let i = 0; i < this.spots.length; i++) {
      const def = EXHIBITS_TMR[i];
      if (!def) break;
      try {
        let base = cache.get(def.url);
        if (!base) {
          const model = await loadGltf(modelUrl(def.url), { forceOpaque: true });
          const box = new Box3().setFromObject(model.scene);
          const rawH = box.max.y - box.min.y || 1;
          const target = def.targetHeight ?? 3;
          const scale = target / rawH;
          base = { scene: model.scene, clip: model.animations[0], scale, foot: -box.min.y * scale, height: target };
          cache.set(def.url, base);
        }

        const spot = this.spots[i];
        const root = cloneSkeleton(base.scene);
        root.scale.setScalar(base.scale);
        root.position.set(spot.x, spot.baseY + base.foot, spot.z);
        root.rotation.y = spot.facing;
        this.scene.add(root);

        let mixer: AnimationMixer | undefined;
        if (base.clip) {
          mixer = new AnimationMixer(root);
          const action = mixer.clipAction(base.clip);
          action.time = Math.random() * (base.clip.duration || 1);
          action.play();
        }

        const label = this.makeNameLabel(def.name + ' ②');
        label.position.set(spot.x, spot.baseY + base.foot + base.height + 0.6, spot.z);
        this.scene.add(label);

        this.exhibits.push({ root, mixer, label });
      } catch {
        // modelo falla → pedestal queda vacío
      }
    }
  }

  update(dt: number, cameraPos: Vector3): void {
    for (const ex of this.exhibits) {
      if (!ex.mixer) continue;
      this.tmp.copy(ex.root.position).sub(cameraPos);
      if (this.tmp.lengthSq() <= ANIM_CULL_DIST * ANIM_CULL_DIST) {
        ex.mixer.update(dt);
      }
    }
  }

  private makeNameLabel(text: string): Sprite {
    const font = 52;
    const padX = 28;
    const padY = 18;
    const measure = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
    measure.font = `bold ${font}px system-ui, sans-serif`;
    const textW = measure.measureText(text).width;

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(textW + padX * 2);
    canvas.height = font + padY * 2;
    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    c.font = `bold ${font}px system-ui, sans-serif`;
    c.textBaseline = 'middle';
    const r = canvas.height / 2;
    c.fillStyle = 'rgba(12,30,60,0.82)';  // azul oscuro para distinguir del museo A
    c.beginPath();
    c.moveTo(r, 0);
    c.arcTo(canvas.width, 0, canvas.width, canvas.height, r);
    c.arcTo(canvas.width, canvas.height, 0, canvas.height, r);
    c.arcTo(0, canvas.height, 0, 0, r);
    c.arcTo(0, 0, canvas.width, 0, r);
    c.closePath();
    c.fill();
    c.fillStyle = '#a8d8ff';
    c.fillText(text, padX, canvas.height / 2 + 2);

    const tex = new CanvasTexture(canvas);
    tex.minFilter = LinearFilter;
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new Sprite(mat);
    const h = 0.7;
    sprite.scale.set(h * (canvas.width / canvas.height), h, 1);
    sprite.renderOrder = 999;
    this.disposables.push(tex, mat);
    return sprite;
  }

  dispose(): void {
    for (const ex of this.exhibits) {
      ex.mixer?.stopAllAction();
      this.scene.remove(ex.root);
      this.scene.remove(ex.label);
    }
    for (const d of this.disposables) d.dispose();
    this.exhibits.length = 0;
  }
}
