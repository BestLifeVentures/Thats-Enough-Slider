# Worlds

The game and its worlds are kept apart so a change lands in one place.

- **The game** is `src/engine.mjs` and the files beside it: how a job's chance and time are worked out, deals, the bank, training, characters, the news, the AI's limits. A change here changes every world.
- **A world** is one file in `src/worlds/`. A change there changes only that world.
- `src/settings.mjs` lists the worlds and holds the few helpers they share.

## What every new world needs

`tests/worlds.test.mjs` checks this list. A world marked `soon: true` is exempt until it is switched on.

| # | What | Field | Notes |
|---|---|---|---|
| 1 | Name and label | `id`, `label`, `name`, `line`, `price` | Label format: `World: Theme-001`. `freeUntil` is optional. |
| 2 | Opening story | `story` | One to three sentences. |
| 3 | The goal, in one sentence | `goal` | What the table is trying to do. |
| 4 | How it is won | `outcome(room, roll, rules)` | Returns the set of players who made it. This is the world's own rule. |
| 5 | The things to get ready | `routes` | Two or more. Each: `id`, `name`, `description`, `npc`, `required`, `assist`. |
| 6 | The people | `npcs`, `visible` | Each: `id`, `role`, `interest`, plus a face: `name`, `kind` (an animal or an object, never a human), `manner`, and `wont` (the one thing they will not do). Every route is run by someone on the list. |
| 7 | What can be found | `alternatives` | Each points at a route (`source`) and a person (`npc`). |
| 8 | What goes wrong | `conditions` | Each: `source`, `delta`, `text`. |
| 9 | Starting leads | `leads` | At least one per route. |
| 10 | What a place is | `passes` | One per route: `name`, `hand` (can it change hands), optional `why`, `growsWith`. |
| 11 | Typed words | `hints` | Words a player might type that mean each route. |
| 12 | Its own words | `words` | Every world after the first replaces each of the first world's own words (`vocabulary` in `island.mjs`). The test fails if one is left on screen. |
| 13 | The AI's setting | `ai` | What the place is, what is real there, and what each route id means. |
| 14 | Who trades what | `stockFloor` | Optional. Who always has a little to trade. |
| 15 | What each place needs | `shape` on each route | How much of each of the six kinds of work the place needs. It also decides where a character's ability starts. |
| 16 | Abilities | `abilities` | One name per route: what a character gets better at there. |
| 17 | Private offers | `offers` | A local pays one player to set a place back. |
| 18 | Troubles | `troubles` | What goes wrong at a place, which talents fix it, and what is lost if nobody does. |
| 19 | Open or private | `open` | `true` when everyone may see who is doing what. Left out, the world is private. |
| 20 | How it ended for one person | `fate(room, p)` | Optional. One short clause read aloud at the end, with the reason. |
| 21 | Leveling pace | `xpPace` | Optional. Scales XP so a game here pays about what an Island game pays. |
| 22 | Its own tab names | `tabs` | Optional. `{board, character, agreements, actions}`: the words on the phone's top row. Left out, they read World · Character · Deals · Act. |

How the shared rules work is in `docs/HOW_THE_GAME_WORKS.md`. Read it first.

## Known limits

- The shared rules' messages are written in the first world's words, and other worlds replace them on screen (item 12). The test guards against leaks; the messages themselves are not yet written per world.
- The AI's base instructions describe the first world. A world's `ai` text is placed before and after them to override the setting.
- The shared rules assume a world is made of things to get ready, each run by someone, each with limited room. A world with a different shape needs its own `outcome` and, if the shape differs a lot, changes to the shared rules first.
