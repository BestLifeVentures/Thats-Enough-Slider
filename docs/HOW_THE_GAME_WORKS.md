# How Jive Life works

The game as it is built, 2026-12-28. Read this before building a world or changing a rule.
`GAME_DESIGN.md` is the older record of how the design got here; where the two differ, this file and the code win.
What is agreed but not built lives in the BLV repo: `specs/OPEN_LIST.md`, section "Jive Life".

## What the game is for

- The people at the table are the game. Phones and the TV only carry it.
- Players decide. The character changes how well and how fast it goes. The engine settles cost, time, chance and result. The AI reads what was typed, plays the locals and tells the story.
- The question every world asks: look after yourself, or do the greater good.
- No violence, weapons, stealing, intimidation, confinement or harm. Lying, withholding, refusing and breaking a promise are allowed. One world, Last One Standing, will allow challenging another player; nobody is hurt.
- Locals are animals or objects, never people.

## Model and world

- **The model** is `src/engine.mjs` and the files beside it. A change there changes every world.
- **A world** is one file in `src/worlds/`. A change there changes only that world. `WORLDS.md` lists what a world file holds.
- Decide which one a change belongs to before building it.

## The character

One character is the same in every world.

| Part | What it is | Where |
|---|---|---|
| Talents | Six, 0 to 100. They set the chance. Never called skills. | `character.capabilities` |
| Personality | Traits of temperament, 0 to 100. Each kind of work leans on one talent and one trait together. | `character.personality` |
| Motivation | What the character wants. The same in every world; a world turns it into that game's personal goals. | `character.motivations`, `objectives` |
| Work style | How fast each kind of work goes. It sets time, never chance. | `character.workStyles` |
| Level | One level everywhere. XP to leave a level: 25, 30, 40, 50, 75, 100, 150, then 200 each. | `XP_STEPS` |
| Abilities | Per world. See below. | `character.abilities[world][place]` |

**Chance of a job** = the talent and trait that kind of work leans on (60%) plus the talents the player's own way of doing it leans on (40%), then: how realistic the AI judged the way (likely +10 to remote −30), −8 for each kind of work that should have come first, help from people who joined, an open trouble (−8), learned ability (+1.5 a point), goods, standing with the local.

**Time of a job** = the kind of work, the character's work style for it, and how long the AI judged the chosen way (short ×0.8, long ×1.3).

**Six kinds of work**, each with its own talent, trait and work style: Investigate, Persuade, Gather, Design, Build, Organize. A place needs some of each (its `shape`). They can be done in any order; doing one before what it needs is harder.

## Abilities

- A world has one list, about four, one per place.
- One number = where the character starts + what was learned here.
- **Start** (0 to 5) is a reading of the talents and traits that place's work leans on. It is the same strength the chance already counts, so it adds nothing by itself. A level 5 new to a world starts above a level 1.
- **Learned** (0 to 10): +1 for each job that works at that place, +0.5 for helping on one. It stays with the character in that world only.

## Growth

- A talent or trait that a job leaned on grows; in a live game it grows 2.5 times as fast as it first did.
- What was never used fades by up to 10 a game, never below 30, and all fading together stays under 80% of what grew. A character always ends ahead.
- Training: 400 Coin from the bank for +1, two per level.

## Coin and what a character carries

- **Carrying** (this game only): Coin, supplies, equipment, and any place that is theirs. Starts fresh every game from the character's own starting Coin.
- **The bank** belongs to the player, across every character and world. A character who gets out banks the Coin they hold; one left behind banks nothing and loses nothing. Bank Coin never comes into a game. It opens characters (100, 200, 400, 1,000, 2,500), training and worlds.

## A game

- Live play runs on one clock (10 to 60 minutes; a short game is the same game on a faster clock). It is split into chapters for news, troubles and offers.
- A player types what they want to do. They see the chance and the time first, then Do it, Not now or Hand off.
- **Deals** between players: Coin, supplies, equipment, what you know, a place, work. Accept, counter or decline. A promise can be broken, and that is remembered.
- **Hand off**: send a job to another player as a deal, with or without pay.
- **Team up**: join someone's job to raise its chance (up to +22, two helpers). In a private world you must be asked first.
- **Troubles**: something goes wrong at a place; it drags that place until someone sees to it, and it costs the place a step if nobody does.
- **Private offers**: a local offers one player Coin to set a place back. The table is told what happened, never who.
- **Privacy**: a world is private unless its file says `open`. In a private world the news says "Someone" unless a player chose to put their name on their work. When the game ends, the story names everyone.

## How it ends

- Who wins is each world's own rule (`outcome`). Island: be on a way out that is finished and has room. Christmas: the table's delivery score reaches the floor, so everyone wins or loses together.
- Score = personal goals + getting out + standing with others, raised by useful work, plus up to 20 for how much the person helped.
- XP = 5 + score, raised by up to half again when the table does well, then the world's `xpPace` so every world levels a character at about the same pace.
- The ending read aloud is short: how it went, then one line each saying what the person did and how it ended for them and why. The whole story is on the screen.

## Balance, as measured

Practice players only, seed 7, 2026-12-27 and 28. Do not re-measure on every build.

- Island wins about half the time at 30 minutes and most of the time at 45.
- Christmas with 5 or more silent players rarely wins. Known and accepted.
- An Island game pays about 107 XP; a Christmas game about 103.
- Real games cost $0.50 to $2 of AI.

## Money for playing

- A game started on a phone by someone signed in charges its AI text and narrator voice to that person's O credits. Started signed out, nobody is charged.
- Who may start a game: someone with the host code, or someone signed in on their own phone with O credits left. A game started on a TV still needs the host code.
- When the starter's O credits reach zero the game pauses for everyone, with nothing lost, until there are more. It is checked when someone types, at most once a minute.
- Call minutes are Bubble's own minutes, charged by the room to each person.

## Playing apart

- Bubble's games room holds Jive Life, up to 8 on one call. Each person plays on their own screen; the game tells the room its join link and has a Talk tab.
- Any TV or computer can show the main screen: open `/tv`, then in the game tap World, Show on a TV, and type the four letters.

## Worlds

| World | State | Tabs |
|---|---|---|
| Island Storm | live, private | World · Character · Deals · Act |
| Toys, Toys, Toys (Christmas) | live, open | the same |
| School of Wizardry | designed | School · Character · Deals · Act |
| Last One Standing | designed | Arena · Character · Deals · Your move |
| Under Cover | designed | Venue · Cover · Deals · Act |
| The Draft | designed | League · Team · Trades · Manager |

A world names its own tabs with `tabs` in its file. The four designed worlds are listed on the start screen as coming soon; none is built.
