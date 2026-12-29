# Where things came from

| What | From |
| --- | --- |
| The fourteen people, the driver and the passenger (`public/m/*.glb`, `*.webp`) | Three Renderpeople scans: Carla, Claudia and Eric. `tools/people.py` and `tools/plates.py` cut them down; the game reshapes and recolours them. The packages had no licence text in them, so check Renderpeople's terms before you sell the game or share the models. |
| The host's voice (`public/v`) | Made with Kokoro, by `tools/voices.py`. |
| Sounds and music in the room, breathing and running (`public/a`) | Made from scratch by `tools/sound.py` and `tools/screams.py`. |
| The screams (`public/a/*_scream*.ogg`) | Real recordings, cut and pitched by `tools/screams.py`. From OpenGameArt: [Male Grunt/Yelling sounds](https://opengameart.org/content/male-gruntyelling-sounds) by HaelDB (OGA-BY 3.0 or CC0), [Female high-pitched scream SFX](https://opengameart.org/node/131040) by WuxiaScrub (CC0), [Female Scream 1](https://opengameart.org/node/147410) by AuraVoice (CC0), and only the CC0 files from [Female screams](https://opengameart.org/content/female-screams) (tcrocker68, pushkin, Archeos) and [Aargh!](https://opengameart.org/content/aargh-male-screams) (JohnsonBrandEditing). |
| The taxi ride (`public/m/taxi.mp4`) | Drawn by `tools/taxi.ts`. The song on the radio is "When I reach, you reach back". |
| The room, tables and everything on them | Drawn in code, in `src/stage.ts`. |
