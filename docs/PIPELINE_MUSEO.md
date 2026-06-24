# Pipeline Museo A — Pokémon Gen 1 animados (Biochao)

Cómo poblar el **Museo A** (`/world`) con los Pokémon de Gen 1 **animados** (idle real),
con texturas y ojos correctos, cada uno con su tamaño, en orden de Pokédex.

> Los scripts del pipeline viven **fuera del repo**, en `~/Downloads/pkm-pipeline/`.
> No se versionan acá; este doc es solo la guía de uso.

## Cómo funciona (resumen)

Fuente: `.blend` de Biochao (modelo SCVI rigged + animaciones), en
`/Users/facundosoria/Desktop/gen 1/Gen1` (151 base + formas mega/gmax/regionales).

Por cada Pokémon, `museum_pipeline.py` hace:

1. `blend_to_glb.py` (Blender headless): elige el clip **idle** (`defaultwait01`),
   reconecta el Base Color del cuerpo directo a la `_alb` (evita el blanco tipo
   "cola de Charmander"), **hornea el ojo** (saca las capas gris/blancas que tapan
   el iris → ojo con color real) y fuerza materiales opacos.
2. `dedup → resize 1024 → webp` (gltf-transform). **NO** usa `optimize`/`prune`
   (borraba la textura del ojo).
3. `force_opaque.cjs`: garantiza `alphaMode: OPAQUE` en el GLB.
4. `verify_glb.py` (**QA gate**): chequea animación, opacidad, baseColorTexture y
   ojos/texturas casi planas. Si **PASA** → copia el glb al repo + commit. Si
   **falla** → lo manda a `needs_review.txt` y **no** lo mete al museo.

Scripts en uso: `museum_pipeline.py`, `blend_to_glb.py`, `verify_glb.py`,
`dex_meta.py`, `force_opaque.cjs`.
Obsoletos (NO usar): `bake_pokemon.py`, `bake_pokemon_pbr.py`, `add_pokemon.sh`,
`bake_tmr_dae.py`, `download_all_tmr.sh`.

## Prompt para sesión de cowork

```
Contexto: poblar el "Museo A" (Gen 1) del mundo 3D con Pokémon animados. El pipeline
YA está armado y validado; NO lo reinventes ni cambies los scripts, solo ejecutalo.
Rama de trabajo: feat/world-gen1-pokemon (sale de develop, que ya tiene la base).
El push y el PR los hago YO. Vos solo COMMITEÁS en local (NO pushees).

Rutas (absolutas):
- Repo: /Users/facundosoria/Dev/Utn/Programacion-3/Proyecto_Pokemon/tpi-pokemon-2w2-08
- Scripts: ~/Downloads/pkm-pipeline/  (USAR SOLO: museum_pipeline.py, blend_to_glb.py,
  verify_glb.py, dex_meta.py, force_opaque.cjs)
- Fuente .blend (Biochao, con animación): "/Users/facundosoria/Desktop/gen 1/Gen1"
- Modelos: FE/src/assets/models/creature-<slug>.glb
- Registro museo: FE/src/app/features/world-3d/engine/exhibits.ts (array EXHIBITS_GEN1)
NO USES (obsoletos): bake_pokemon.py, bake_pokemon_pbr.py, add_pokemon.sh,
bake_tmr_dae.py, download_all_tmr.sh.

Verificá primero que estás en la rama correcta:
  cd <repo> && git checkout feat/world-gen1-pokemon && git pull

OBJETIVO: generar TODO Gen 1 (223 modelos: base + megas/gmax/regionales) en orden de
Pokédex, cada uno con su tamaño, pasando por el QA gate, y registrarlos en el museo.
(En develop hoy hay ~30 estáticos viejos; el pipeline los regenera ANIMADOS y agrega
el resto. Está OK sobrescribirlos.)

PASOS:
1) Generar + commitear de a uno (RESUMIBLE: si se corta, volvés a correr y sigue):
     cd ~/Downloads/pkm-pipeline
     python3 museum_pipeline.py 2>&1 | tee /tmp/museo.log
   Hace por Pokémon: bake -> dedup/resize/webp -> force_opaque -> verify_glb (QA);
   si PASA copia el glb al repo + git add + commit; si NO, lo manda a needs_review.txt.
   (Para ir por tandas: python3 museum_pipeline.py --only <dex>)

2) Revisar QA al terminar:
     cat ~/Downloads/pkm-pipeline/needs_review.txt
   Reportá los REVIEW/FAIL con el motivo. NO metas modelos rotos ni inventes arreglos.

3) Verificar 2-3 al azar:
     cd "<repo>/FE/src/assets/models" && npx --yes http-server -p 4321 -c-1 --cors &
   abrí http://localhost:4321/_preview.html?m=creature-<slug>.glb&clip=0
   Confirmá: parado (no acostado), texturas ok, ojos con color (no blancos), anims:1.

4) Registrar en el museo (UNA vez, al final): reemplazá el CONTENIDO del array
   EXHIBITS_GEN1 en exhibits.ts por TODAS las líneas de
   ~/Downloads/pkm-pipeline/exhibits_gen1.txt (en orden de dex). Reemplazá el bloque
   entero, no edites una por una. Formato ya listo:
     { dex: 10, url: 'creature-caterpie.glb', name: 'Caterpie', targetHeight: 1.8 },

5) Pedestales: si el museo no alcanza para ~220, AVISÁ antes de tocar scene-builder.

6) Commit final del registro (NO pushear):
     git add FE/src/assets/models/creature-*.glb FE/src/app/features/world-3d/engine/exhibits.ts
     git commit -m "feat(world): Museo A Gen 1 completo animado (Biochao)"

REGLAS: commits SIN "Co-Authored-By"; NO hagas git push (lo hago yo); modelo que
falla QA queda afuera y avisás; no toques los scripts del pipeline.
```
