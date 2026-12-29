# Two Choices

Eight people, eight tables, one light over each of you. The other seven change from game to game. Two of you will be left at the end.

1. A sentence is read out.
2. Everyone presses **Agree** or **Disagree**, in secret.
3. The **bigger side is safe**. The **smaller side is in danger**. If it's even, nobody is safe.
4. Everybody who is safe **points** at somebody in danger. The most pointed-at person is out.

Before you start, you take a test of fifteen short questions. The others read it. It decides who likes you, and which sentences the host picks.

Nobody at the tables speaks. Watch what they do: some nod or shake their heads after a sentence, and some of those are lying.

Your **notebook** (N) has a page for each person with a short bio, five things about their character, what they pressed and who they pointed at. It also has your own page and the rules.

There are five endings.

**To play:** open <https://ronir0613.github.io/two-choices/> on a computer. Use headphones.

To play without internet, run `npm install` and `npm run build` once, then double-click `Play Two Choices.cmd`. It needs Node.js.

| Key | Does |
| --- | --- |
| A / D | Agree / Disagree |
| 1–7 | answer the test, or pick a person from left to right |
| N | open your notebook |
| Space | skip a line |
| Up / Down, Enter | choose in the menu |
| Esc | pause, sound, text size, keep the camera still |

The game saves at the start of every round. Online mode is in the menu, but it's locked for now.

## Changing it

- `npm run dev` runs it while you edit. `npm run build` makes the version the launcher plays.
- The people, the test and which trait each sentence is about are in `src/people.ts`. What the host says is in `src/script.json`. The rules are in `src/rules.ts`. **They all spoil the game.**
- The taxi ride is a film, `public/m/taxi.mp4`. Its words are in `tools/taxi.json`, its pictures in `tools/taxi.ts` and its sound in `tools/ride.py`. To take it out of the game, remove `await taxi();` from `src/main.ts`.
- `node tools/sim.ts` plays thousands of games to check the balance.
- `tools/voices.py` re-records the host after a line changes, and `tools/sound.py` remakes the music and sounds. `tools/screams.py` cuts the screams from recordings and makes the breathing and the running.
- There are fourteen people, and seven of them turn up each game. All fourteen are made from three Renderpeople scans, reshaped and recoloured. Where they came from is in `docs/ASSET_SOURCES.md`.
