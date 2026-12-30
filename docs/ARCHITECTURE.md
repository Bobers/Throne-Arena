# Architecture

## The rule

A block does one job and does not know the others. Blocks report what happened as events. `main.js` listens, asks the right block, and tells the screens what to show.

So a change stays in one file:

| To change | Edit |
| --- | --- |
| A hero's numbers or weapon | `sim/heroes.js` |
| A boss's numbers, moves or bot | `sim/bosses.js` |
| What an escape does | `sim/escapes.js` |
| What an upgrade does | `sim/upgrades.js` |
| How upgrades are earned and saved | `blocks/bank.js` |
| Floating damage numbers | `numbers.js` |
| Match rules, physics, hero bots | `sim/engine.js` |
| How a beam, tracer, husk or boss body looks | `arsenal.js` |
| How something looks or sounds in 3D, controls, HUD | `game.js` |
| Connections, what is sent between players | `net.js` |
| Who gets which seat, who opens a rematch, win counting | `blocks/party.js` |
| XP, levels, bounties, records | `blocks/progress.js` |
| Trails, armours, unlock levels | `blocks/cosmetics.js` |
| Menu, lobby, results, profile | `blocks/screens.js`, `index.html`, `style.css` |
| What happens after what | `main.js` |

## Who may use whom

| File | May use |
| --- | --- |
| `blocks/bus.js`, `bank.js`, `cosmetics.js`, `party.js`, `progress.js` | Nothing |
| `blocks/screens.js` | `Bus`, element ids in `index.html` |
| `sim/engine.js`, `heroes.js`, `bosses.js`, `upgrades.js`, `escapes.js` | Each other, nothing else |
| `arsenal.js`, `numbers.js` | `sim`, and the drawing helpers and sounds of `game.js` |
| `game.js` | `sim`, `Cosmetics`, `Bus`, and the `net.js` functions listed under "Known weak spot" |
| `net.js` | `sim`, `game`, `Bus` |
| `main.js` | Everything |

`tests/blocks.test.mjs` loads `bank`, `party`, `progress` and `cosmetics` in an empty context. If one starts to need another file, the test fails.

**Known weak spot:** `game.js` and `net.js` still depend on each other. `game.js` owns the variable `net` and its main loop calls `hostInputs`, `hostLog`, `hostSend`, `joinTick`, `joinView`, `joinUnview`, `netEnd` and `netAbandon`. This is older code. Replacing it is the same job as moving matches to a server, so do both together.

## Loading

There is no build step. `index.html` loads plain scripts that share one global scope. The order matters:

`bus, bank, cosmetics, party, progress` → `sim/engine, heroes, bosses, upgrades, escapes` → `three, peerjs` → `game` → `arsenal, numbers` → `net` → `screens` → `main`

A new block needs a script tag before the files that use it. Its file must create one global object and keep everything else private.

## Seats, heroes, bosses

Three different numbers. Mixing them up is the easiest mistake to make here.

| Field of a player | Meaning |
| --- | --- |
| `p.i` | Seat, 0 to 3. Used for scores, names, looks, network |
| `p.k` | Hero, a position in `HERO`. No two seats have the same |
| `p.b` | Boss this player turns into when they take the throne |
| `p.form` | Boss they are right now |
| `p.gear` | Upgrade per hero, then per boss. -1 = standard |
| `p.fm` | Upgrade of the boss they are right now |
| `p.esc`, `p.et` | Escape still unused; seconds its effect still lasts |

`hs(p)` gives the hero's numbers, `bs(p)` the boss's, both with the upgrade included. Always use these two. Reading `HERO[...]` or `BOSSES[...]` directly skips upgrades.

## Events

| Event | Sent by | Data | Meaning |
| --- | --- | --- | --- |
| `match:start` | game | none | A match is on screen |
| `match:end` | game | match result, see BLOCKS.md | Someone won |
| `match:stop` | game | `{why}` | The match broke off. `why` is empty if this player left |
| `lobby:change` | net | none | Read `netLobby()` again. Comes about once a second |
| `ui:hero`, `ui:boss` | screens | none | Start a solo match |
| `ui:party` | screens | none | Main party button: create, start, ready or join |
| `ui:again` | screens | none | Rematch, by button or R |
| `ui:pick` | screens | none | Another hero card was chosen |
| `ui:look` | screens | `{slot, index}` | Slot 0 = trail, 1 = armour |
| `ui:upgrade` | screens | upgrade id | One of the three offered upgrades was taken |
| `ui:gear` | screens | `{key, id}` | Put on an owned upgrade; empty id = standard |
| `ui:home`, `ui:leave`, `ui:quit` | screens | none | Back to menu, leave party, leave match |

## The flows

**Lobby.** The creator is the host. Guests pick a hero and press Ready. `Party.seating` turns the list into four seats: host first, then ready players, then the rest. If a hero is taken, the player gets the first free one and is told so. Bots fill the rest with random heroes, and keep them in a rematch. When the host starts, ready guests enter by themselves.

**Rematch.** The party survives the match.

1. The host presses Rematch.
2. If every guest is ready, the match starts at once. Otherwise 10 seconds count down on all screens.
3. It starts early when the last guest gets ready. Whoever is not ready can still drop in later.
4. A guest who presses first is shown to the host as wanting a rematch. Only the host can start.

Last place opens the rematch as the boss. This is a deliberate catch-up rule: in 520 bot matches the opening boss won about 50%, against 25% for an even chance. To drop it, pass `null` as the opener in `hostGo` and in the `ui:again` handler in `main.js`.

**Reasons to return.** A finished match gives XP. Levels open looks. Three bounties a day are the same for everyone on that local date. Matches that break off give nothing.

**Upgrades.** Every second of rule is banked. 90 seconds open a pick of three, and a win always opens one. The offer has one upgrade for the hero just played, one for the chosen boss, one for another hero. One upgrade per hero and per boss can be in use. Bots carry random upgrades once the player owns one.

## What travels between players

Each browser shares one small object. The latest version wins.

| Key | From | Content |
| --- | --- | --- |
| `n`, `h`, `b`, `c` | all | Name, chosen hero, chosen boss, look |
| `g` | all | Upgrade numbers, per hero, then per boss |
| `r` | guest | 1 = ready |
| `j`, `in` | guest | In the match, current input |
| `cd`, `tl` | host | Countdown seconds, wins as `[[playerId, count]]` |
| `hs` | host | Match state. Added for this work: `lk` looks per seat; at the end `st` stats per seat and `bs` stats at the moment each player took the seat. `U` husks, `A` pools |

To add a key a guest sends, add it to `clean` in `net.js`. If other guests must see it too, also add it to the `L` list in `push`. Treat every value from another player as hostile: clamp numbers, clean names with `nm`, look up indexes.

## Known limits

- Progress and upgrades live in one browser. Clearing site data deletes them, and a player can unlock everything by editing them. That is acceptable while upgrades are trade-offs and friends play friends. Do not build public leaderboards or paid items on it.
- Win counts live in the host's tab and reset when it reloads.
- If the host closes the tab, the party ends.
- Nothing measures whether players come back.
