# Blocks

What each block offers. Anything not listed is private and may change.

## bus

`Bus.on(event, fn)`, `Bus.emit(event, data)`. Handlers run at once, in the order they were added.

## bank

`Bank.create(storage, {h: [upgrades per hero], b: [upgrades per boss]})`. An id such as `h41` means hero 4, upgrade 1; `b10` means boss 1, upgrade 0. The key is the id without its last digit.

| Call | Does |
| --- | --- |
| `view()` | `{bank, need, picks, owned, used, offer, total}` |
| `earn(seconds, won, hero, boss)` | Banks a finished match and deals an offer |
| `pick(id, hero, boss)` | Takes an offered upgrade and puts it on. False if it was not offered |
| `use(key, id)` | Puts on an owned upgrade; empty id = standard |
| `gear()` | Upgrade number per hero, then per boss. Goes into `picks.gear` and to other players |

Ids hold one digit each: at most ten heroes, ten bosses, ten upgrades each. More needs a new id format.

## cosmetics

| Call | Returns |
| --- | --- |
| `Cosmetics.trails`, `Cosmetics.armours` | Lists of `{name, level, colors}` |
| `clean(anything)` | A valid look `[trail, armour]`; unknown values become 0 |
| `openedBetween(from, to)` | Items opened after level `from`, up to `to` |
| `next(level)` | Next item to open, or null |

**Add a trail or armour:** add a line at the end of its list. Never reorder: saved profiles store positions. A trail takes any number of colours; an armour takes three (main, dark, light).

## party

| Call | Does |
| --- | --- |
| `seating([{id, want, ready, host}])` | Four entries: `{id, hero}`, or null for a bot |
| `heroes(seats, before)` | Hero per seat for the next match. Null means any free hero |
| `opener(scores, seatsBefore, seatsNow)` | Seat that opens the rematch, or null |
| `series()` | `{add(id), list()}`. Counts wins, ignores bots |
| `countdown(seconds, tick, done)` | Starts it, returns a function that stops it |

## progress

`Progress.create(storage, now)` returns a profile. `storage` needs `getItem` and `setItem`; `now` returns a `Date`. Both can be faked in tests.

| Call | Does |
| --- | --- |
| `view()` | Level, XP, bounties, records, look |
| `add(match)` | Saves a finished match. Returns `{xp, matchXp, done, bests, from, to}` |
| `setLook([trail, armour])` | Saves the choice |

`match` is `{hero, won, score, crowns, dealt, kills, slain, swats, best}`: the `mine` part of a match result.

- **XP per match:** 40, plus seconds ruled, 15 per crown, 3 per takedown, 10 per final blow on a boss, 60 for a win. Change `xpFor`.
- **Next level:** 50 + 75 × level. Change `need`.
- **Add a bounty:** one line in `BOUNTIES` with a new `id`. This also changes which bounties are drawn on each day.
- **Bot averages per player and match,** for setting goals: 49 s ruled, 1.2 crowns, 3544 damage, 8.6 takedowns, 1 final blow, 8.7 rockets batted back, longest reign 37 s. People will differ.

## sim

`newGame(opener, mySeat, {heroes, bosses, gear, botGear})` starts a match; `step(dt, inputs)` moves it on. The lists have one entry per seat. Null = random hero, random boss, standard gear. `botGear: true` gives seats without gear random upgrades. A seat without input is played by a bot. `G` is the match, `G.fx` the list of effects to draw.

### Heroes

| Hero | Idea | Weak spot |
| --- | --- | --- |
| Rocket | Hard, straight splash damage | Slow reload |
| Swarm | Homing missiles | Weak single hits |
| Mender | Same blast hurts and heals | Low damage |
| Mortar | Wide lobbed blast, shield dome | Slow shells |
| Gunner | Machine gun, faster the longer you hold | Slow start, spread |
| Railgun | Exact shot through everything, 70% goes through the Warden's shield | Visible charge, no splash |
| Channeler | Lock-on beam, damage climbs from 14 to 58 a second in 3.5 s | 60 m range with half damage at the end, resets when it lets go |

**Add a hero:** one entry at the end of `HERO` in `heroes.js`; the fields are explained at the top of that file. Then a weapon shape in `makeHero` in `game.js`, a name in the hero bounties in `progress.js`, and, for a new kind of effect, a drawing in `arsenal.js` and its name at the end of `FK` in `net.js`. New state on the player must be sent in `hostSend` and read in `take`.

### Bosses

| Boss | Core mechanic | How heroes beat it |
| --- | --- | --- |
| Colossus | Timing: smash bats rockets back, rings to jump | Read the wind-up, dodge, then fire |
| Warden | Facing: the front shield lets 43% through and stores the rest; Release returns it | Go around, it turns slowly; use the Railgun |
| Broodmother | Numbers: husks hunt, the fallen rise as two more, Burst sets off all of them | Shoot husks early, stay spread out, leave the pools |

**Add a boss:** one entry at the end of `BOSSES` in `bosses.js` with four moves, then its body in `dress` in `arsenal.js`.

### Headshots

A shot is a headshot when its line runs through the head (`headOf`) and it touched the upper body first (`onHead`). The factor is `head` in `heroes.js`: 1.6 for the Railgun, 1.5 Gunner, 1.4 rockets and shells on a direct hit, 1.35 Channeler while the crosshair stays on the head. Splash, homing missiles and bosses never land headshots. The Warden's head shows above its shield, so a headshot goes past it.

### Escapes

One per hero in `HESC`, one per boss in `BESC`, in the same order as `HERO` and `BOSSES`. Used once per life: back after a respawn and whenever a new boss rises, not when the throne falls empty. While an effect lasts, that hero does not gain time on the throne.

| Hero | Escape | Boss | Escape |
| --- | --- | --- | --- |
| Rocket | Blast off: launched high and far | Colossus | Stone skin: 20% damage for 3 s, bats rockets back |
| Swarm | Blink: 22 m teleport | Warden | Full guard: shield on every side for 4 s |
| Mender | Lifeline: cannot die for 3 s, then heals 50 | Broodmother | Slip away: teleport, 8% healing, 4 husks stay |
| Mortar | Bunker: 25% damage for 3 s, no shoves | | |
| Gunner | Mirror: 60% of a hit goes back, for 2.5 s | | |
| Railgun | Rewind: place and health of 3 s ago | | |
| Channeler | Phase: untouchable and fast for 2 s, cannot attack | | |

The hooks (`use`, `step`, `guard`, `end`) are explained at the top of `escapes.js`. Damage thrown back is marked `echo`, so two mirrors cannot bounce it forever. A new hero or boss needs an entry here.

### Upgrades

Two per hero, four for the Colossus, two for each other boss: 22. An upgrade replaces numbers and always costs something. **Add one:** a line at the end of its list in `upgrades.js`. If it needs a number that does not exist yet, add it to the hero or boss with a value that changes nothing.

A new hero or boss also needs an entry in `HMOD` or `BMOD`, even an empty list.

### Balance

`npm run balance 400` after every change of numbers. Four of the seven heroes play in each match, so 25% wins is even. With 400 matches a result can be off by about 6 points either way. Bots aim well and never talk to each other, so treat this as a first filter, not as proof.

- Wins too often: lower `duel` first. It only affects fights at the throne, not damage to bosses.
- Damage to bosses too high or low: change `dmg`.
- A boss reigns too long: lower `hp`, then `feed`.

## screens

Draws what it is given. Decides nothing. Sends the `ui:*` events.

| Call | Draws |
| --- | --- |
| `heading(title, text)` | Top of the menu |
| `mode('start' or 'results', inRoom)` | Which parts are visible |
| `results(rows)` | Table. Locks its buttons for 0.7 s, so a player still pressing keys does not start a rematch |
| `again(label, note)` | Rematch button and the line below it |
| `gains(xp, lines)` | XP and what it earned |
| `reward(choices, note)` | The offered upgrades, or a line of text |
| `gear(view)` | Upgrade list for the chosen hero and boss |
| `party(view)`, `profile(view)` | Lobby panel, level panel. Redrawn only when the data changed |

## game

| Call | Does |
| --- | --- |
| `begin(opener, picks)` | Solo match, you sit in seat 0. `opener` = seat that starts as the boss, null = a random bot |
| `leaveMatch(why)` | Breaks off the match, sends `match:stop` |
| `myLook`, `setLook(seat, look)` | Own look, look of a seat |
| `run` | True while a match is on |

Result sent with `match:end`:

```
{ winner,                    // seat 0..3
  seconds,
  reigns: { count, longest },
  seats,                     // four player ids or nulls; null in a solo match
  mine: { hero, won, score, crowns, dealt, kills, slain, swats, best },
  players: [{ name, hero, you, score, crowns, dealt, kills, slain, swats, best }] }
```

`players` shows the whole seat. `mine` counts only what this player did, without the bot that held the seat before.

## net

| Call | Does |
| --- | --- |
| `netLobby()` | Null outside a party, else `{hub, connected, why, link, live, countdown, wins, people}` |
| `netCreate()`, `netLeave()` | Make a party, leave it |
| `netWant(hero, boss)`, `netReady(bool)` | Tell the others |
| `netShare(object)` | Share extra keys. Null removes one |
| `netHost(seats, opener, picks)` | Host starts the match |
| `netJoin()` | Guest enters a running match |

`people` holds `{id, name, want, boss, ready, host, me}`.
