# Throne arena

Three small heroes with rocket launchers against one giant boss. When the boss falls, the heroes fight each other for the throne, and the winner becomes the next boss. First to 90 seconds of rule wins.

A static site with no build step and no server code.

## Layout

| Path | What it holds |
| --- | --- |
| `public/js/sim.js` | Rules, physics, bots. No drawing. Tuning numbers are in `T`, `BOSS` and `HERO` |
| `public/js/game.js` | 3D scene, effects, sound, input, HUD |
| `public/js/net.js` | Online play: the host runs the match, the others predict their own movement |
| `public/js/main.js` | Start-up |
| `public/vendor/` | Three.js r128 and PeerJS 1.5.4 (both MIT) |
| `tests/` | Rule tests and bot balance runs |

## Commands

    npm run dev        # play at http://localhost:3000
    npm test           # rule tests
    npm run balance    # 60 bot matches: wins per hero, reign length

## Working on it

`main` is the live site. Vercel deploys every push to it, and gives each pull request its own preview link. Work on a branch, play the preview, then merge.

## Online play

The player who creates the invite link runs the match; friends' browsers connect to it over WebRTC. The public PeerJS server introduces them and relays traffic when a network blocks direct connections. To use your own (`npx peer --port 9000`), set `PEER` in `public/js/net.js`.

Directly connected players can see each other's IP address.
