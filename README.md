# Throne arena

Three small heroes against one giant boss. Seven heroes with different weapons, three bosses with different core mechanics. When the boss falls, the heroes fight each other for the throne, and the winner becomes the next boss. First to 90 seconds of rule wins.

A static site with no build step, plus one small function that helps browsers find each other.

## Layout

The code is split into blocks. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how they fit together and [docs/BLOCKS.md](docs/BLOCKS.md) for what each one offers.

| Path | What it holds |
| --- | --- |
| `public/js/sim/engine.js` | Rules, physics, bots. No drawing. Match rules are in `T` |
| `public/js/sim/heroes.js` | Heroes: numbers and what each weapon does |
| `public/js/sim/bosses.js` | Bosses: numbers and moves |
| `public/js/sim/upgrades.js` | Upgrades: which numbers each one replaces |
| `public/js/game.js` | 3D scene, effects, sound, input, HUD |
| `public/js/sim/escapes.js` | Escapes: one strong way out per life for every hero and boss |
| `public/js/arsenal.js` | Draws tracers, beams, husks and what sets the bosses apart |
| `public/js/numbers.js` | Floating damage and healing numbers |
| `public/js/net.js` | Online play: the host runs the match, the others predict their own movement |
| `public/js/blocks/` | Small independent blocks: `bus`, `bank`, `cosmetics`, `party`, `progress`, `screens` |
| `public/js/main.js` | Connects the blocks. The only file that knows all of them |
| `api/signal.mjs`, `lib/signal.mjs` | Passes the first handshake between two browsers |
| `public/vendor/` | Three.js r128 and PeerJS 1.5.4 (both MIT) |
| `tests/` | Rule tests, block tests and bot balance runs |

## Commands

    npm run dev        # play at http://localhost:3000
    npm test           # rule, block and handshake tests
    npm run balance    # 60 bot matches: wins per hero, reign per boss
    npm run balance -- upgrades 120 h4   # upgrades of hero 4 against standard gear; leave out h4 for all

## Working on it

`main` is the live site. Vercel deploys every push to it, and gives each pull request its own preview link. Work on a branch, play the preview, then merge.

## Version

The top right corner shows version, commit and build time. `scripts/version.mjs` writes them on every deployment. Raise `version` in `package.json` for each release. Test deployments say `(preview)`.

## Online play

The player who creates the invite link runs the match; friends' browsers connect to it over WebRTC. Two routes introduce them, and the first that works wins:

1. `/api/signal` on this site. It keeps each handshake for a minute in Vercel's Runtime Cache, so there is no database to set up.
2. The public PeerJS server. To use your own (`npx peer --port 9000`), set `PEER` in `public/js/net.js`.

The PeerJS TURN servers relay traffic when a network blocks direct connections.

Directly connected players can see each other's IP address.
