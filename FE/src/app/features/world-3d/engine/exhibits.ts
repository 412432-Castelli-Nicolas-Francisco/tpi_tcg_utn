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

/**
 * Pokémon (o criaturas) que se exhiben en el museo, en orden. Se planta UNO POR
 * PEDESTAL, sin repetir: el pedestal i muestra EXHIBITS[i]. Los pedestales que
 * sobran quedan vacíos, listos para sumar más Pokémon (la estructura del museo
 * —pedestales, camino— ya está; solo hay que agregar entradas acá).
 *
 * TODO(plan Pokémon): reemplazar/ampliar con los .glb oficiales (ver pipeline
 * SCVI). Reglas: una entrada por Pokémon SIN duplicar; dejar las actuales;
 * verificar que cada modelo renderice (un bbox con geometría perdida lejos hace
 * que el auto-escalado lo deje microscópico → invisible); un modelo sin
 * animación queda estático (Pikachu del dump no trae animaciones).
 */
interface ExhibitDef {
  /** Nº de Pokédex Nacional (define el orden dentro de su museo). */
  dex: number;
  /** Nombre del archivo .glb (sin ruta); se resuelve con modelUrl() al cargar. */
  url: string;
  name: string;
  /** Altura objetivo en unidades de mundo (jugador = 4). Default: 3. */
  targetHeight?: number;
}

// Alturas en unidades de mundo. El jugador mide 4 unidades → Pikachu es pequeño,
// Snorlax/Charizard son más altos que el jugador.
//
// Cada Pokémon vive en el museo de SU generación y se planta sobre los
// pedestales EN ORDEN DE POKÉDEX (las listas se ordenan por `dex` al cargar):
//   Museo A = Gen 1 (001–151), B = Gen 2 (152–251), C = Gen 3 (252–386),
//   D = Gen 4 (387–493). Para sumar un Pokémon: agregar la entrada al array de
//   su generación (sin duplicar) — la posición la decide su Nº de Pokédex.
const EXHIBITS_GEN1: ExhibitDef[] = [
  { dex: 1, url: 'creature-bulbasaur.glb', name: 'Bulbasaur', targetHeight: 2.5 },
  { dex: 2, url: 'creature-ivysaur.glb', name: 'Ivysaur', targetHeight: 3.0 },
  { dex: 3, url: 'creature-venusaur.glb', name: 'Venusaur', targetHeight: 4.0 },
  { dex: 3, url: 'creature-venusaur-mega.glb', name: 'Venusaur (Mega)', targetHeight: 4.7 },
  { dex: 3, url: 'creature-venusaur-gmax.glb', name: 'Venusaur (Gigamax)', targetHeight: 5.7 },
  { dex: 6, url: 'creature-charizard-gmax.glb', name: 'Charizard (Gigamax)', targetHeight: 5.2 },
  { dex: 7, url: 'creature-squirtle.glb', name: 'Squirtle', targetHeight: 2.5 },
  { dex: 8, url: 'creature-wartortle.glb', name: 'Wartortle', targetHeight: 3.0 },
  { dex: 9, url: 'creature-blastoise.glb', name: 'Blastoise', targetHeight: 4.5 },
  { dex: 9, url: 'creature-blastoise-mega.glb', name: 'Blastoise (Mega)', targetHeight: 4.2 },
  { dex: 9, url: 'creature-blastoise-gmax.glb', name: 'Blastoise (Gigamax)', targetHeight: 5.1 },
  { dex: 10, url: 'creature-caterpie.glb', name: 'Caterpie', targetHeight: 2.2 },
  { dex: 11, url: 'creature-metapod.glb', name: 'Metapod', targetHeight: 2.7 },
  { dex: 12, url: 'creature-butterfree.glb', name: 'Butterfree', targetHeight: 3.1 },
  { dex: 12, url: 'creature-butterfree-gmax.glb', name: 'Butterfree (Gigamax)', targetHeight: 4.5 },
  { dex: 13, url: 'creature-weedle.glb', name: 'Weedle', targetHeight: 2.2 },
  { dex: 14, url: 'creature-kakuna.glb', name: 'Kakuna', targetHeight: 2.6 },
  { dex: 15, url: 'creature-beedrill.glb', name: 'Beedrill', targetHeight: 3.0 },
  { dex: 15, url: 'creature-beedrill-mega.glb', name: 'Beedrill (Mega)', targetHeight: 3.6 },
  { dex: 16, url: 'creature-pidgey.glb', name: 'Pidgey', targetHeight: 2.2 },
  { dex: 17, url: 'creature-pidgeotto.glb', name: 'Pidgeotto', targetHeight: 3.1 },
  { dex: 18, url: 'creature-pidgeot.glb', name: 'Pidgeot', targetHeight: 3.5 },
  { dex: 18, url: 'creature-pidgeot-mega.glb', name: 'Pidgeot (Mega)', targetHeight: 4.2 },
  { dex: 19, url: 'creature-rattata.glb', name: 'Rattata', targetHeight: 2.2 },
  { dex: 19, url: 'creature-rattata-f2.glb', name: 'Rattata (Forma 2)', targetHeight: 2.2 },
  { dex: 19, url: 'creature-rattata-alola.glb', name: 'Rattata (Alola)', targetHeight: 2.2 },
  { dex: 20, url: 'creature-raticate.glb', name: 'Raticate', targetHeight: 2.7 },
  { dex: 20, url: 'creature-raticate-f2.glb', name: 'Raticate (Forma 2)', targetHeight: 2.7 },
  { dex: 20, url: 'creature-raticate-alola.glb', name: 'Raticate (Alola)', targetHeight: 2.7 },
  { dex: 21, url: 'creature-spearow.glb', name: 'Spearow', targetHeight: 2.2 },
  { dex: 22, url: 'creature-fearow.glb', name: 'Fearow', targetHeight: 3.2 },
  { dex: 23, url: 'creature-ekans.glb', name: 'Ekans', targetHeight: 3.5 },
  { dex: 24, url: 'creature-arbok.glb', name: 'Arbok', targetHeight: 5.0 },
  { dex: 25, url: 'creature-pikachu.glb', name: 'Pikachu', targetHeight: 2.0 },
  { dex: 25, url: 'creature-pikachu-gmax.glb', name: 'Pikachu (Gigamax)', targetHeight: 3.3 },
  { dex: 26, url: 'creature-raichu.glb', name: 'Raichu', targetHeight: 2.5 },
  { dex: 26, url: 'creature-raichu-alola.glb', name: 'Raichu (Alola)', targetHeight: 2.8 },
  { dex: 27, url: 'creature-sandshrew.glb', name: 'Sandshrew', targetHeight: 2.0 },
  { dex: 27, url: 'creature-sandshrew-alola.glb', name: 'Sandshrew (Alola)', targetHeight: 2.6 },
  { dex: 28, url: 'creature-sandslash.glb', name: 'Sandslash', targetHeight: 3.5 },
  { dex: 28, url: 'creature-sandslash-alola.glb', name: 'Sandslash (Alola)', targetHeight: 3.0 },
  { dex: 29, url: 'creature-nidoran-f.glb', name: 'Nidoran F', targetHeight: 2.3 },
  { dex: 30, url: 'creature-nidorina.glb', name: 'Nidorina', targetHeight: 2.8 },
  { dex: 31, url: 'creature-nidoqueen.glb', name: 'Nidoqueen', targetHeight: 3.3 },
  { dex: 32, url: 'creature-nidoran-m.glb', name: 'Nidoran M', targetHeight: 2.5 },
  { dex: 33, url: 'creature-nidorino.glb', name: 'Nidorino', targetHeight: 2.9 },
  { dex: 34, url: 'creature-nidoking.glb', name: 'Nidoking', targetHeight: 3.4 },
  { dex: 35, url: 'creature-clefairy.glb', name: 'Clefairy', targetHeight: 2.5 },
  { dex: 36, url: 'creature-clefable.glb', name: 'Clefable', targetHeight: 3.5 },
  { dex: 37, url: 'creature-vulpix.glb', name: 'Vulpix', targetHeight: 2.0 },
  { dex: 37, url: 'creature-vulpix-alola.glb', name: 'Vulpix (Alola)', targetHeight: 2.6 },
  { dex: 38, url: 'creature-ninetales.glb', name: 'Ninetales', targetHeight: 3.5 },
  { dex: 38, url: 'creature-ninetales-alola.glb', name: 'Ninetales (Alola)', targetHeight: 3.1 },
  { dex: 39, url: 'creature-jigglypuff.glb', name: 'Jigglypuff', targetHeight: 2.0 },
  { dex: 40, url: 'creature-wigglytuff.glb', name: 'Wigglytuff', targetHeight: 3.0 },
  { dex: 41, url: 'creature-zubat.glb', name: 'Zubat', targetHeight: 2.8 },
  { dex: 41, url: 'creature-zubat-f2.glb', name: 'Zubat (Forma 2)', targetHeight: 2.8 },
  { dex: 42, url: 'creature-golbat.glb', name: 'Golbat', targetHeight: 3.5 },
  { dex: 42, url: 'creature-golbat-f2.glb', name: 'Golbat (Forma 2)', targetHeight: 3.5 },
  { dex: 43, url: 'creature-oddish.glb', name: 'Oddish', targetHeight: 1.5 },
  { dex: 44, url: 'creature-gloom.glb', name: 'Gloom', targetHeight: 2.8 },
  { dex: 45, url: 'creature-vileplume.glb', name: 'Vileplume', targetHeight: 3.0 },
  { dex: 47, url: 'creature-parasect.glb', name: 'Parasect', targetHeight: 3.0 },
  { dex: 48, url: 'creature-venonat.glb', name: 'Venonat', targetHeight: 2.5 },
  { dex: 49, url: 'creature-venomoth.glb', name: 'Venomoth', targetHeight: 3.5 },
  { dex: 50, url: 'creature-diglett.glb', name: 'Diglett', targetHeight: 1.5 },
  { dex: 50, url: 'creature-diglett-alola.glb', name: 'Diglett (Alola)', targetHeight: 2.1 },
  { dex: 51, url: 'creature-dugtrio.glb', name: 'Dugtrio', targetHeight: 2.7 },
  { dex: 51, url: 'creature-dugtrio-alola.glb', name: 'Dugtrio (Alola)', targetHeight: 2.7 },
  { dex: 52, url: 'creature-meowth.glb', name: 'Meowth', targetHeight: 2.3 },
  { dex: 52, url: 'creature-meowth-alola.glb', name: 'Meowth (Alola)', targetHeight: 2.3 },
  { dex: 52, url: 'creature-meowth-galar.glb', name: 'Meowth (Galar)', targetHeight: 2.3 },
  { dex: 52, url: 'creature-meowth-gmax.glb', name: 'Meowth (Gigamax)', targetHeight: 3.3 },
  { dex: 53, url: 'creature-persian.glb', name: 'Persian', targetHeight: 3.0 },
  { dex: 53, url: 'creature-persian-alola.glb', name: 'Persian (Alola)', targetHeight: 3.0 },
  { dex: 54, url: 'creature-psyduck.glb', name: 'Psyduck', targetHeight: 2.8 },
  { dex: 55, url: 'creature-golduck.glb', name: 'Golduck', targetHeight: 3.6 },
  { dex: 56, url: 'creature-mankey.glb', name: 'Mankey', targetHeight: 2.5 },
  { dex: 57, url: 'creature-primeape.glb', name: 'Primeape', targetHeight: 3.0 },
  { dex: 58, url: 'creature-growlithe.glb', name: 'Growlithe', targetHeight: 2.7 },
  { dex: 58, url: 'creature-growlithe-hisui.glb', name: 'Growlithe (Hisui)', targetHeight: 2.7 },
  { dex: 59, url: 'creature-arcanine.glb', name: 'Arcanine', targetHeight: 3.8 },
  { dex: 59, url: 'creature-arcanine-hisui.glb', name: 'Arcanine (Hisui)', targetHeight: 3.8 },
  { dex: 60, url: 'creature-poliwag.glb', name: 'Poliwag', targetHeight: 2.6 },
  { dex: 61, url: 'creature-poliwhirl.glb', name: 'Poliwhirl', targetHeight: 3.0 },
  { dex: 62, url: 'creature-poliwrath.glb', name: 'Poliwrath', targetHeight: 3.3 },
  { dex: 63, url: 'creature-abra.glb', name: 'Abra', targetHeight: 2.9 },
  { dex: 64, url: 'creature-kadabra.glb', name: 'Kadabra', targetHeight: 3.3 },
  { dex: 64, url: 'creature-kadabra-f2.glb', name: 'Kadabra (Forma 2)', targetHeight: 3.3 },
  { dex: 65, url: 'creature-alakazam.glb', name: 'Alakazam', targetHeight: 3.5 },
  { dex: 65, url: 'creature-alakazam-f2.glb', name: 'Alakazam (Forma 2)', targetHeight: 3.5 },
  { dex: 65, url: 'creature-alakazam-mega.glb', name: 'Alakazam (Mega)', targetHeight: 4.2 },
  { dex: 66, url: 'creature-machop.glb', name: 'Machop', targetHeight: 2.8 },
  { dex: 67, url: 'creature-machoke.glb', name: 'Machoke', targetHeight: 3.5 },
  { dex: 68, url: 'creature-machamp.glb', name: 'Machamp', targetHeight: 3.5 },
  { dex: 68, url: 'creature-machamp-gmax.glb', name: 'Machamp (Gigamax)', targetHeight: 5.1 },
  { dex: 69, url: 'creature-bellsprout.glb', name: 'Bellsprout', targetHeight: 2.7 },
  { dex: 70, url: 'creature-weepinbell.glb', name: 'Weepinbell', targetHeight: 3.0 },
  { dex: 71, url: 'creature-victreebel.glb', name: 'Victreebel', targetHeight: 3.6 },
  { dex: 72, url: 'creature-tentacool.glb', name: 'Tentacool', targetHeight: 2.9 },
  { dex: 73, url: 'creature-tentacruel.glb', name: 'Tentacruel', targetHeight: 3.5 },
  { dex: 74, url: 'creature-geodude.glb', name: 'Geodude', targetHeight: 2.3 },
  { dex: 74, url: 'creature-geodude-alola.glb', name: 'Geodude (Alola)', targetHeight: 2.3 },
  { dex: 75, url: 'creature-graveler.glb', name: 'Graveler', targetHeight: 3.0 },
  { dex: 75, url: 'creature-graveler-alola.glb', name: 'Graveler (Alola)', targetHeight: 3.0 },
  { dex: 76, url: 'creature-golem.glb', name: 'Golem', targetHeight: 3.4 },
  { dex: 76, url: 'creature-golem-alola.glb', name: 'Golem (Alola)', targetHeight: 3.4 },
  { dex: 77, url: 'creature-ponyta-galar.glb', name: 'Ponyta (Galar)', targetHeight: 3.0 },
  { dex: 78, url: 'creature-rapidash-galar.glb', name: 'Rapidash (Galar)', targetHeight: 3.6 },
  { dex: 79, url: 'creature-slowpoke.glb', name: 'Slowpoke', targetHeight: 3.2 },
  { dex: 79, url: 'creature-slowpoke-galar.glb', name: 'Slowpoke (Galar)', targetHeight: 3.2 },
  { dex: 80, url: 'creature-slowbro.glb', name: 'Slowbro', targetHeight: 3.5 },
  { dex: 80, url: 'creature-slowbro-galar.glb', name: 'Slowbro (Galar)', targetHeight: 3.5 },
  { dex: 80, url: 'creature-slowbro-mega.glb', name: 'Slowbro (Mega)', targetHeight: 4.2 },
  { dex: 81, url: 'creature-magnemite.glb', name: 'Magnemite', targetHeight: 2.2 },
  { dex: 82, url: 'creature-magneton.glb', name: 'Magneton', targetHeight: 3.0 },
  { dex: 83, url: 'creature-farfetchd.glb', name: 'Farfetchd', targetHeight: 2.8 },
  { dex: 83, url: 'creature-farfetchd-galar.glb', name: 'Farfetchd (Galar)', targetHeight: 2.8 },
  { dex: 84, url: 'creature-doduo.glb', name: 'Doduo', targetHeight: 3.4 },
  { dex: 85, url: 'creature-dodrio.glb', name: 'Dodrio', targetHeight: 3.7 },
  { dex: 86, url: 'creature-seel.glb', name: 'Seel', targetHeight: 3.1 },
  { dex: 87, url: 'creature-dewgong.glb', name: 'Dewgong', targetHeight: 3.6 },
  { dex: 88, url: 'creature-grimer.glb', name: 'Grimer', targetHeight: 2.9 },
  { dex: 88, url: 'creature-grimer-alola.glb', name: 'Grimer (Alola)', targetHeight: 2.9 },
  { dex: 89, url: 'creature-muk.glb', name: 'Muk', targetHeight: 3.2 },
  { dex: 89, url: 'creature-muk-alola.glb', name: 'Muk (Alola)', targetHeight: 3.2 },
  { dex: 90, url: 'creature-shellder.glb', name: 'Shellder', targetHeight: 2.2 },
  { dex: 91, url: 'creature-cloyster.glb', name: 'Cloyster', targetHeight: 3.5 },
  { dex: 92, url: 'creature-gastly.glb', name: 'Gastly', targetHeight: 3.3 },
  { dex: 93, url: 'creature-haunter.glb', name: 'Haunter', targetHeight: 3.5 },
  { dex: 94, url: 'creature-gengar.glb', name: 'Gengar', targetHeight: 3.5 },
  { dex: 95, url: 'creature-onix.glb', name: 'Onix', targetHeight: 6.0 },
  { dex: 96, url: 'creature-drowzee.glb', name: 'Drowzee', targetHeight: 3.0 },
  { dex: 97, url: 'creature-hypno.glb', name: 'Hypno', targetHeight: 3.5 },
  { dex: 98, url: 'creature-krabby.glb', name: 'Krabby', targetHeight: 2.3 },
  { dex: 99, url: 'creature-kingler.glb', name: 'Kingler', targetHeight: 3.3 },
  { dex: 99, url: 'creature-kingler-gmax.glb', name: 'Kingler (Gigamax)', targetHeight: 4.8 },
  { dex: 100, url: 'creature-voltorb.glb', name: 'Voltorb', targetHeight: 2.5 },
  { dex: 100, url: 'creature-voltorb-hisui.glb', name: 'Voltorb (Hisui)', targetHeight: 2.5 },
  { dex: 101, url: 'creature-electrode.glb', name: 'Electrode', targetHeight: 3.2 },
  { dex: 101, url: 'creature-electrode-hisui.glb', name: 'Electrode (Hisui)', targetHeight: 3.2 },
  { dex: 102, url: 'creature-exeggcute.glb', name: 'Exeggcute', targetHeight: 2.3 },
  { dex: 103, url: 'creature-exeggutor.glb', name: 'Exeggutor', targetHeight: 3.9 },
  { dex: 103, url: 'creature-exeggutor-alola.glb', name: 'Exeggutor (Alola)', targetHeight: 3.9 },
  { dex: 104, url: 'creature-cubone.glb', name: 'Cubone', targetHeight: 2.3 },
  { dex: 105, url: 'creature-marowak.glb', name: 'Marowak', targetHeight: 3.0 },
  { dex: 106, url: 'creature-hitmonlee.glb', name: 'Hitmonlee', targetHeight: 3.5 },
  { dex: 107, url: 'creature-hitmonchan.glb', name: 'Hitmonchan', targetHeight: 3.4 },
  { dex: 108, url: 'creature-lickitung.glb', name: 'Lickitung', targetHeight: 3.2 },
  { dex: 109, url: 'creature-koffing.glb', name: 'Koffing', targetHeight: 2.6 },
  { dex: 110, url: 'creature-weezing.glb', name: 'Weezing', targetHeight: 3.2 },
  { dex: 110, url: 'creature-weezing-galar.glb', name: 'Weezing (Galar)', targetHeight: 3.2 },
  { dex: 111, url: 'creature-rhyhorn.glb', name: 'Rhyhorn', targetHeight: 3.0 },
  { dex: 112, url: 'creature-rhydon.glb', name: 'Rhydon', targetHeight: 3.8 },
  { dex: 113, url: 'creature-chansey.glb', name: 'Chansey', targetHeight: 3.1 },
  { dex: 114, url: 'creature-tangela.glb', name: 'Tangela', targetHeight: 3.0 },
  { dex: 115, url: 'creature-kangaskhan.glb', name: 'Kangaskhan', targetHeight: 4.0 },
  { dex: 115, url: 'creature-kangaskhan-mega.glb', name: 'Kangaskhan (Mega)', targetHeight: 4.8 },
  { dex: 116, url: 'creature-horsea.glb', name: 'Horsea', targetHeight: 2.3 },
  { dex: 117, url: 'creature-seadra.glb', name: 'Seadra', targetHeight: 3.2 },
  { dex: 118, url: 'creature-goldeen.glb', name: 'Goldeen', targetHeight: 2.6 },
  { dex: 118, url: 'creature-goldeen-f2.glb', name: 'Goldeen (Forma 2)', targetHeight: 2.6 },
  { dex: 119, url: 'creature-seaking.glb', name: 'Seaking', targetHeight: 3.3 },
  { dex: 119, url: 'creature-seaking-f2.glb', name: 'Seaking (Forma 2)', targetHeight: 3.3 },
  { dex: 120, url: 'creature-staryu.glb', name: 'Staryu', targetHeight: 2.8 },
  { dex: 121, url: 'creature-starmie.glb', name: 'Starmie', targetHeight: 3.1 },
  { dex: 122, url: 'creature-mr-mime.glb', name: 'Mr Mime', targetHeight: 3.3 },
  { dex: 122, url: 'creature-mr-mime-galar.glb', name: 'Mr Mime (Galar)', targetHeight: 3.3 },
  { dex: 123, url: 'creature-scyther.glb', name: 'Scyther', targetHeight: 3.5 },
  { dex: 124, url: 'creature-jynx.glb', name: 'Jynx', targetHeight: 3.4 },
  { dex: 125, url: 'creature-electabuzz.glb', name: 'Electabuzz', targetHeight: 3.1 },
  { dex: 125, url: 'creature-electabuzz-galar.glb', name: 'Electabuzz (Galar)', targetHeight: 3.1 },
  { dex: 126, url: 'creature-magmar.glb', name: 'Magmar', targetHeight: 3.3 },
  { dex: 127, url: 'creature-pinsir.glb', name: 'Pinsir', targetHeight: 3.5 },
  { dex: 127, url: 'creature-pinsir-mega.glb', name: 'Pinsir (Mega)', targetHeight: 4.2 },
  { dex: 128, url: 'creature-tauros.glb', name: 'Tauros', targetHeight: 3.4 },
  { dex: 128, url: 'creature-tauros-paldea-combate.glb', name: 'Tauros (Paldea Combate)', targetHeight: 3.4 },
  { dex: 128, url: 'creature-tauros-paldea-llama.glb', name: 'Tauros (Paldea Llama)', targetHeight: 3.4 },
  { dex: 128, url: 'creature-tauros-paldea-agua.glb', name: 'Tauros (Paldea Agua)', targetHeight: 3.4 },
  { dex: 129, url: 'creature-magikarp.glb', name: 'Magikarp', targetHeight: 2.9 },
  { dex: 130, url: 'creature-gyarados.glb', name: 'Gyarados', targetHeight: 6.0 },
  { dex: 130, url: 'creature-gyarados-mega.glb', name: 'Gyarados (Mega)', targetHeight: 6.5 },
  { dex: 131, url: 'creature-lapras.glb', name: 'Lapras', targetHeight: 4.3 },
  { dex: 131, url: 'creature-lapras-gmax.glb', name: 'Lapras (Gigamax)', targetHeight: 6.2 },
  { dex: 132, url: 'creature-ditto.glb', name: 'Ditto', targetHeight: 2.2 },
  { dex: 133, url: 'creature-eevee.glb', name: 'Eevee', targetHeight: 2.0 },
  { dex: 133, url: 'creature-eevee-gmax.glb', name: 'Eevee (Gigamax)', targetHeight: 3.2 },
  { dex: 134, url: 'creature-vaporeon.glb', name: 'Vaporeon', targetHeight: 3.0 },
  { dex: 135, url: 'creature-jolteon.glb', name: 'Jolteon', targetHeight: 2.8 },
  { dex: 136, url: 'creature-flareon.glb', name: 'Flareon', targetHeight: 2.9 },
  { dex: 137, url: 'creature-porygon.glb', name: 'Porygon', targetHeight: 2.8 },
  { dex: 138, url: 'creature-omanyte.glb', name: 'Omanyte', targetHeight: 2.3 },
  { dex: 139, url: 'creature-omastar.glb', name: 'Omastar', targetHeight: 3.0 },
  { dex: 140, url: 'creature-kabuto.glb', name: 'Kabuto', targetHeight: 2.5 },
  { dex: 141, url: 'creature-kabutops.glb', name: 'Kabutops', targetHeight: 3.3 },
  { dex: 142, url: 'creature-aerodactyl.glb', name: 'Aerodactyl', targetHeight: 3.7 },
  { dex: 142, url: 'creature-aerodactyl-mega.glb', name: 'Aerodactyl (Mega)', targetHeight: 4.4 },
  { dex: 143, url: 'creature-snorlax.glb', name: 'Snorlax', targetHeight: 4.5 },
  { dex: 143, url: 'creature-snorlax-gmax.glb', name: 'Snorlax (Gigamax)', targetHeight: 5.8 },
  { dex: 144, url: 'creature-articuno.glb', name: 'Articuno', targetHeight: 3.6 },
  { dex: 144, url: 'creature-articuno-galar.glb', name: 'Articuno (Galar)', targetHeight: 3.6 },
  { dex: 145, url: 'creature-zapdos.glb', name: 'Zapdos', targetHeight: 3.5 },
  { dex: 145, url: 'creature-zapdos-galar.glb', name: 'Zapdos (Galar)', targetHeight: 3.5 },
  { dex: 147, url: 'creature-dratini.glb', name: 'Dratini', targetHeight: 3.7 },
  { dex: 148, url: 'creature-dragonair.glb', name: 'Dragonair', targetHeight: 5.3 },
  { dex: 149, url: 'creature-dragonite.glb', name: 'Dragonite', targetHeight: 4.0 },
  { dex: 150, url: 'creature-mewtwo.glb', name: 'Mewtwo', targetHeight: 4.5 },
  { dex: 150, url: 'creature-mewtwo-mega.glb', name: 'Mewtwo (Mega X)', targetHeight: 4.7 },
  { dex: 150, url: 'creature-mewtwo-mega-y.glb', name: 'Mewtwo (Mega Y)', targetHeight: 4.7 },
  { dex: 151, url: 'creature-mew.glb', name: 'Mew', targetHeight: 2.3 },
];

const EXHIBITS_GEN2: ExhibitDef[] = [
  { dex: 197, url: 'creature-umbreon.glb',   name: 'Umbreon',   targetHeight: 2.5 },
];

const EXHIBITS_GEN3: ExhibitDef[] = [
  { dex: 282, url: 'creature-gardevoir.glb', name: 'Gardevoir', targetHeight: 4.0 },
];

const EXHIBITS_GEN4: ExhibitDef[] = [
  { dex: 448, url: 'creature-lucario.glb',   name: 'Lucario',   targetHeight: 4.0 },
];

/**
 * Modelos OCULTOS del museo: vienen de rips de "Let's Go Pikachu" cuyos .blend
 * tienen la textura del cuerpo vacía (packed sin datos) → se renderizan NEGROS y
 * sin ojos. Hasta re-conseguir el source bueno (SCVI, como los demás) se filtran
 * para no mostrar manchas negras. Es un blocklist (no se borran del array) para
 * que aunque el pipeline regenere EXHIBITS_GEN1, sigan ocultos.
 */
const BROKEN_MODELS = new Set<string>([
  'creature-aerodactyl-mega.glb', 'creature-alakazam.glb', 'creature-alakazam-f2.glb',
  'creature-blastoise-gmax.glb', 'creature-charizard-gmax.glb', 'creature-cubone.glb',
  'creature-farfetchd.glb', 'creature-farfetchd-galar.glb', 'creature-fearow.glb',
  'creature-golbat.glb', 'creature-golbat-f2.glb', 'creature-goldeen.glb',
  'creature-goldeen-f2.glb', 'creature-jynx.glb', 'creature-kabutops.glb',
  'creature-kangaskhan.glb', 'creature-kangaskhan-mega.glb', 'creature-kingler.glb',
  'creature-krabby.glb', 'creature-lickitung.glb', 'creature-machoke.glb',
  'creature-machop.glb', 'creature-marowak.glb', 'creature-meowth-gmax.glb',
  'creature-metapod.glb', 'creature-mewtwo-mega.glb', 'creature-mewtwo-mega-y.glb',
  'creature-mr-mime-galar.glb', 'creature-nidoqueen.glb', 'creature-nidoran-f.glb',
  'creature-nidoran-m.glb', 'creature-nidorina.glb', 'creature-nidorino.glb',
  'creature-omanyte.glb', 'creature-omastar.glb', 'creature-pidgeotto.glb',
  'creature-pidgey.glb', 'creature-pikachu-gmax.glb', 'creature-pinsir.glb',
  'creature-pinsir-mega.glb', 'creature-ponyta-galar.glb', 'creature-rapidash-galar.glb',
  'creature-raticate.glb', 'creature-raticate-alola.glb', 'creature-raticate-f2.glb',
  'creature-rattata.glb', 'creature-rattata-alola.glb', 'creature-rattata-f2.glb',
  'creature-seaking.glb', 'creature-seaking-f2.glb', 'creature-slowbro-mega.glb',
  'creature-tentacool.glb', 'creature-venusaur-gmax.glb', 'creature-venusaur-mega.glb',
  'creature-weedle.glb',
  // 2ª tanda: cuerpo principal negro detectado por material (la 1ª pasada solo
  // miraba el primer material y se le escaparon estos).
  'creature-aerodactyl.glb', 'creature-alakazam-mega.glb', 'creature-blastoise-mega.glb',
  'creature-butterfree-gmax.glb', 'creature-eevee-gmax.glb', 'creature-gyarados-mega.glb',
  'creature-kadabra.glb', 'creature-kadabra-f2.glb', 'creature-kingler-gmax.glb',
  'creature-lapras-gmax.glb', 'creature-machamp.glb', 'creature-machamp-gmax.glb',
  'creature-mr-mime.glb', 'creature-nidoking.glb', 'creature-onix.glb',
  'creature-pidgeot.glb', 'creature-pidgeot-mega.glb', 'creature-snorlax-gmax.glb',
  'creature-spearow.glb', 'creature-tangela.glb', 'creature-tentacruel.glb',
]);

/** Exhibiciones por generación (Museo A/B/C/D), ya ordenadas por Nº de Pokédex. */
export const EXHIBITS_BY_GEN: readonly ExhibitDef[][] = [
  EXHIBITS_GEN1, EXHIBITS_GEN2, EXHIBITS_GEN3, EXHIBITS_GEN4,
].map((list) => [...list]
  .filter((d) => !BROKEN_MODELS.has(d.url))
  .sort((a, b) => a.dex - b.dex));

/** Distancia a la cámara dentro de la cual se animan (más lejos: congeladas). */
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

/**
 * Planta criaturas como exhibición sobre los pedestales del museo: cada una
 * MIRA HACIA EL CENTRO de la avenida, reproduce su animación base (idle) y
 * tiene un cartel con su nombre sobre la base. Para rendir con muchos
 * Pokémon, solo se animan las que están cerca de la cámara.
 */
export class ExhibitManager {
  private readonly exhibits: Exhibit[] = [];
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly tmp = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly spots: ExhibitSpot[],
    private readonly defs: ExhibitDef[],
  ) {}

  async load(): Promise<void> {
    const cache = new Map<string, CachedModel>();

    for (let i = 0; i < this.spots.length; i++) {
      const def = this.defs[i];
      if (!def) break; // sin repetir: pedestales restantes quedan vacíos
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
        root.rotation.y = spot.facing; // mira al centro de la avenida
        this.scene.add(root);

        let mixer: AnimationMixer | undefined;
        if (base.clip) {
          mixer = new AnimationMixer(root);
          const action = mixer.clipAction(base.clip);
          action.time = Math.random() * (base.clip.duration || 1);
          action.play();
        }

        // Cartel con el nombre encima del Pokémon.
        const label = this.makeNameLabel(def.name);
        label.position.set(spot.x, spot.baseY + base.foot + base.height + 0.6, spot.z);
        this.scene.add(label);

        this.exhibits.push({ root, mixer, label });
      } catch {
        // Si un modelo falla, el resto del museo sigue.
      }
    }
  }

  /** Solo anima las exhibiciones cercanas a la cámara (resto: congeladas). */
  update(dt: number, cameraPos: Vector3): void {
    for (const ex of this.exhibits) {
      if (!ex.mixer) continue;
      this.tmp.copy(ex.root.position).sub(cameraPos);
      if (this.tmp.lengthSq() <= ANIM_CULL_DIST * ANIM_CULL_DIST) {
        ex.mixer.update(dt);
      }
    }
  }

  /** Sprite-billboard con el nombre dentro de una píldora oscura. */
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
    c.fillStyle = 'rgba(21,17,12,0.78)';
    c.beginPath();
    c.moveTo(r, 0);
    c.arcTo(canvas.width, 0, canvas.width, canvas.height, r);
    c.arcTo(canvas.width, canvas.height, 0, canvas.height, r);
    c.arcTo(0, canvas.height, 0, 0, r);
    c.arcTo(0, 0, canvas.width, 0, r);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffe89a';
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
