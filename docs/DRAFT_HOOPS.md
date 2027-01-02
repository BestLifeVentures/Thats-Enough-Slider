# Draft Hoops: proposal, version 1

2026-12-29. A proposal for Miles to react to. Nothing here is built. Numbers are first guesses to be tested, not settled.
What is agreed is in the BLV repo, `specs/OPEN_LIST.md`, section "Jive Life". How the shared game works is in `HOW_THE_GAME_WORKS.md`.

## What it is

A made-up version of basketball that a group plays as a league. One sitting is one season. A league is its own thing: a franchise never leaves it. Everything carries over by franchise, so the same people are not needed every time.

A franchise holds 13 cards: 8 athletes, 1 city, 1 head coach, 3 house rules. The manager is one of the 20 characters. Every card has a contract of 1 to 3 seasons.

## 1. Money

- **Cap: 100** for every franchise, covering all 13 cards.
- **Price tags** (free agents and re-signing), by overall:

| Overall | 90+ | 85–89 | 80–84 | 75–79 | 70–74 | 65–69 | under 65 |
|---|---|---|---|---|---|---|---|
| Price | 22 | 17 | 13 | 9 | 6 | 4 | 2 |

  An athlete aged 31 or more costs one step less.
- **Rookies cost by pick**, not by tag: pick 1 costs 8 · picks 2–3 cost 7 · picks 4–6 cost 6 · picks 7–12 cost 5 · second round 3 · later 2.
- **City** 5 to 10 · **head coach** 3 to 8 · **house rule** 2 to 4.
- A contending franchise spends about 76 on athletes and 24 on its city, coach and rules. So a strong city or a rare rule costs you an athlete.

## 2. The twelve house rules

Four copies of each. Home plays two of its three, away brings one. Both teams play by all three.

| Rule | What it does |
|---|---|
| Fast Break | Athleticism counts double toward scoring |
| Slow It Down | IQ counts double; Athleticism counts half |
| Hot Hand | Your best scorer counts double; your fourth and fifth do not count |
| Everybody Eats | All five's Scoring count the same |
| Lockdown | Defense counts half again as much |
| Run the Offense | Your best two playmakers count half again as much |
| Deep Bench | Six play instead of five |
| Iron Five | Nobody rests: the side with less Athleticism fades at the end |
| Home Cooking | The crowd counts double |
| Quiet Gym | The crowd counts for nothing |
| Old Heads | Athletes 28 and over get +3 IQ; under 23 get −3 |
| Young Legs | Athletes under 24 get +3 Athleticism; 30 and over get −3 |

## 3. The twelve cities

Made-up places. Each is drafted with its stadium.

| City | Line | Floor | Crowd | Trains | Price |
|---|---|---|---|---|---|
| Port Halden | Far | Wide | Loud | Scoring | 10 |
| Ember Falls | Near | Tight | Fierce | Defense | 10 |
| Highmoor | Usual | Wide | Loud | Athleticism | 8 |
| Cinder Bay | Far | Usual | Quiet | Playmaking | 7 |
| Ironvale | Usual | Tight | Fierce | IQ | 8 |
| Larkspur | Near | Wide | Quiet | Scoring | 6 |
| Saltmarsh | Far | Tight | Loud | Defense | 8 |
| Dunmere | Usual | Usual | Fierce | Playmaking | 7 |
| Westerly | Near | Usual | Loud | IQ | 6 |
| Thornfield | Usual | Wide | Quiet | Athleticism | 5 |
| Maris Point | Far | Wide | Quiet | IQ | 6 |
| Copperhead | Near | Tight | Loud | Athleticism | 7 |

- **Line:** Far = only your best two scorers count, and count 15% more. Near = your best four count. Usual = your best three.
- **Floor:** Tight = Defense counts 10% more. Wide = Athleticism counts 10% more.
- **Crowd:** Quiet +1, Loud +2, Fierce +3 points to the home side. A Fierce crowd also takes 2 IQ from each visiting athlete under 75 IQ.
- **Trains:** +1 a season to that attribute for athletes whose home it is.

## 4. How a game is settled

Only the five on the floor count.

1. Work out each side's five needs:
   - **Scoring** = average of the best three scorers (or as the Line says).
   - **Playmaking** = average of the best two.
   - **Defense**, **Athleticism**, **IQ** = average of all five.
2. **Attack** = half Scoring, a quarter Playmaking, 15% Athleticism, 10% IQ.
   **Stop** = 60% Defense, 25% Athleticism, 15% IQ.
3. Apply the city, the three house rules in play, and each head coach (+3% to the one attribute they are known for).
4. **Fit** multiplies a side by 0.90 to 1.10: +1% for each point of average Synergy on the five (up to +5%), and up to 3% either way for personalities that click or clash.
5. **Points** = 100 + (your Attack − their Stop) × 1.2 + crowd + luck. Luck is about 8 points either way.
6. The higher score wins. The win chance shown afterward is how often that game would be won if replayed.

A five that is 5 better across the board wins about two games in three. A weaker side at home with the right rule wins often enough to matter.

## 5. Growth and aging

Per season, for an athlete who starts. A reserve gets half. Nothing rises past their potential.

| Age | Scoring | Playmaking | Defense | Athleticism | IQ |
|---|---|---|---|---|---|
| 19–22 | +3 | +3 | +3 | +2 | +3 |
| 23–26 | +1 | +1 | +1 | 0 | +2 |
| 27–29 | 0 | 0 | 0 | −1 | +1 |
| 30–32 | 0 | 0 | −1 | −3 | +1 |
| 33 and over | −1 | −1 | −2 | −4 | 0 |

- **Longevity.** Built to last: every loss is halved, and they play to 38. Burns bright: +1 more to everything until 24, and the table runs three years early. Usual: as shown, retiring at 36.
- **The city's training:** +1 to its attribute.
- **Playing well:** an athlete who rated above what was expected gets +1 to the attribute they used most.
- **The manager's points:** 3 a season to place anywhere, one more with high Development.
- **Shift points:** 1 for each win by 10 or more, at most 6 a season. Each moves one point between two attributes on one athlete.
- **Synergy:** two athletes on the same franchise gain 1 with each other each season, up to 5. An athlete's Synergy number is their average with the teammates they have now.
- An athlete retires by age, or after a whole season unsigned.

## 6. The cast

- 120 athletes when a league is founded, ages 19 to 34, spread evenly, average overall about 70.
- Made by a fixed recipe from name lists, not by the AI, so it costs nothing and a league can be rebuilt exactly. First names are mixed; surnames are made up.
- Each has a "known for" line from what they do best, one personality word, and a one-line story.
- About 20 rookies a season, aged 19 to 21, true overall 60 to 78. Their numbers show as ranges about 6 wide either way.

## 7. Local-run franchises

- Each has one habit that everyone can see: overpays for the young · sells before the end · never trades with a franchise above it · loves scorers · hoards cap room · keeps a core together.
- **Drafting:** takes the best card it can afford for what it lacks, bent by its habit.
- **Playing time:** by overall, with its habit.
- **Trades:** says yes when what it gets is worth more to it than what it gives, by price tag and its habit. It never proposes a trade to a person.

## 8. Trades

- Any card for any cards, between two franchises: athletes, a city, a coach, a house rule.
- The contract travels with the card.
- Both franchises must fit the cap and hold a legal 13 afterward.
- Windows open after each of the three stretches, about three minutes.
- Between two people: out loud, then both tap to confirm. With a local-run franchise: on the phone.
- A finished trade is announced to the league.

## 9. Screens

Mock: BLV repo, `design/jive-life/draft-hoops-v1-2026-12-29.html`.

Athlete card · franchise sheet · draft board · a stretch's results. Still to mock: the Final, the league book, starting or joining a league.

## 10. What is in the first version

**In:** start a league, join it or take over a franchise · the founding draft and the yearly draft with a timer · three stretches and the Final · cities, house rules, head coaches · contracts, price tags, re-signing · growth, aging, Longevity, Synergy, Shift points · scouting looks · trades · the league book (results, trades, how picks turned out, champions) · a short story of each stretch.

**Later:** calls about other managers · a partner each season · rumors from untaken offers · the table's three awards · a look at next year's rookies · the collecting world.

## 11. Keeping a league

Today a game lives for a day inside the game's own server. A league has to last for months and belong to people.

- **Where:** the BLV database, reached through the game's existing server-to-server link. Not the game's day-long store.
- **What is kept:** one record per league (its name, settings, season number, all 12 franchises with their cards and contracts, the free-agent list, the league book), and a list of who runs which franchise.
- **Who:** running a franchise across seasons needs a BLV sign-in, so the franchise is yours next time. Someone not signed in can sit in for a local-run franchise for one night.
- **A sitting:** the league is loaded when a season starts and saved after every step, so a dropped connection loses nothing.
- **Owed with it:** a row in the security policy for league names and franchise ownership, and a rule for a league nobody has opened in a year.

## Still open

- The name Draft Hoops has to be checked against existing games before it is public.
- The attack and stop weights, luck, and the growth table are guesses until a few hundred seasons are simulated.
- How the six personality traits make two athletes click or clash.

## Apart and "We're all here" (2027-01-02)

A shared league runs **apart** unless the host taps **We're all here** (`L.set.pace = 'here'`; missing = apart).

- **Apart:** no timers (`secs()` is 0). The league stops before each stretch: every person taps **I'm set** (`L.ok = { at: 'season:round', ids }`), and the phone of the last one to set plays the rest of the stretch in one save (`apartRun`). A five chosen for one head-to-head game of the stretch is in `L.vsFives[team][round]`; otherwise the lineup plays. After round 22 the same stop starts the playoffs. Any phone picks for computer teams in a draft, runs the lottery once every person has saved, and opens the summer and the draft.
- **Waiting on:** `waitingOn()` names who the league waits on in every phase; `L.wait[team] = { k, t }` is when that wait began. After `WAIT_DAYS` (3) the host gets a button to let the computer make that one choice.
- **Results:** after a stretch each phone shows that manager's own games first (`draft-hoops-saw:<code>:<sport>` in localStorage), then the standings.
- **We're all here:** the earlier way: draft timers, the host runs the games one at a time, playoff games are shown to the room.
- Not built: watching a regular-season game together on two phones (the live route lets only the host's phone broadcast).
- **Lined-up picks:** `team.queue = [card ids]`. On that manager's turn the first one still on the board and allowed is taken (`qNext`, `qTake`), by any open phone when apart, by their own phone otherwise.
- **Watch together (season games):** no live line. `L.wt = { key, idx, at, by, home, away }` is saved; both phones play the game off the clock (`step = floor((now - at) / 1500)`), so they match. Pause, speed or Skip leaves the shared clock.
- **Your-turn notice:** the database sends it (BLV repo `sql/2027-01-02-hoops-turn-notice.sql`, `fn_hoops_notify` inside `fn_hoops_save`): a NEW entry in `state.wait` (or `state.more.<sport>.wait`) notifies that team's manager through the BLV app, type `game_turn`. Never the person who saved, never when the league says "here". `pace` lives on the ROOT state's `set`.
- **Share to your group:** `gshare` (wait · game:idx · trade:id) opens the share sheet with a ready line and the league link. No chat in the game.
- **Leaving a league:** `/api/hoops/leave` → `jive-hoops` op `leave` → `fn_hoops_leave` (BLV repo `sql/2027-01-02-hoops-leave.sql`): the member row is removed, the team becomes the computer's in the league and every sport, host passes to the longest-standing manager left. The button is a quiet link at the foot of the League page.
