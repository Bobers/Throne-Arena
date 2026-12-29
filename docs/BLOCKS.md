# Blocks

What each block offers. Anything not listed is private and may change.

## bus

`Bus.on(event, fn)`, `Bus.emit(event, data)`. Handlers run at once, in the order they were added.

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
| `seating([{id, want, ready, host}])` | Four ids or nulls. Null is a bot |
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

## screens

Draws what it is given. Decides nothing. Sends the `ui:*` events.

| Call | Draws |
| --- | --- |
| `heading(title, text)` | Top of the menu |
| `mode('start' or 'results', inRoom)` | Which parts are visible |
| `results(rows)` | Table. Locks its buttons for 0.7 s, so a player still pressing keys does not start a rematch |
| `again(label, note)` | Rematch button and the line below it |
| `gains(xp, lines)` | XP and what it earned |
| `party(view)`, `profile(view)` | Lobby panel, level panel. Redrawn only when the data changed |

## game

| Call | Does |
| --- | --- |
| `begin(hero, bossSeat)` | Solo match. `bossSeat` null = a random bot |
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
  players: [{ name, you, score, crowns, dealt, kills, slain, swats, best }] }
```

`players` shows the whole seat. `mine` counts only what this player did, without the bot that held the seat before.

## net

| Call | Does |
| --- | --- |
| `netLobby()` | Null outside a party, else `{hub, connected, why, link, live, countdown, wins, people}` |
| `netCreate()`, `netLeave()` | Make a party, leave it |
| `netWant(hero)`, `netReady(bool)` | Tell the others |
| `netShare(object)` | Share extra keys. Null removes one |
| `netHost(want, seats, bossSeat)` | Host starts the match |
| `netJoin()` | Guest enters a running match |

`people` holds `{id, name, want, ready, host, me}`.
