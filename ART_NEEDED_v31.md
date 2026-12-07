# Art still needed for Shardwild v31

Item icons, dungeon keys, and the loot-log book are already in the game (`items_v31.js`, `lootlog_ui.js`). The rows below are placeholders. Drop final art in under the same keys and the install in `game.js` will pick it up.

Placeholder generators live in `regions31.js`, `events4.js`, and `dungeons31.js`. Each frame list is `{pal, frames:[idle, idle, windup, fire]}`. Tiles use the v30 `WORLD_TILES` / `REGION_TILES` shape. Paint creatures 1:1 through `mkAnim`. Do not add a bob or a status box.

On-screen sizes already set in `game.js`: coast enemies 12px, highland enemies 16px, events 27px, Thornback Queen 24px, Tidebound Abbot 28px, Astromancer 30px, Heart of the Shard 32px. Mega King stays 32px. The player stays 10px.

## Regions (`REGION_TILES_31`)

`drownedcoast` — beach and shallows on the outer rim.

- ground: `shallow`, `beach`
- edges: `shallow`, `beach` (n, s, w, e, n2, s2, w2, e2, nw, ne, sw, se)
- details: `foam`, `shell`
- props: `wreck`, `kelp`
- wall: `wallTop`, `wallTop2`, `wallFace`, `wallFace2`, `wallDeep`, `edgeN`, `edgeL`, `edgeR`, `faceEdgeL`, `faceEdgeR`, `cornerNW`, `cornerNE`, `cornerSW`, `cornerSE`, `shadowN`, `shadowW`

`shardhighlands` — crystal plateau just outside the center arena.

- ground: `crystal`
- edges: `crystal`
- details: `facet`, `glow`
- props: `spire`, `cluster`
- wall: same keys as drownedcoast

## Overworld enemies (`REGION_ENEMY_FRAMES_31`, 12×12)

Drowned Coast: `coastcrab`, `brineeel`, `drownedsailor`, `kelpurchin`, `foamskipper`, `wrackling`

Shard Highlands: `crystalstalker`, `prismwarden`, `shardmoth`, `geodebrute`, `lensseer`, `spireknight`

## Events (`EVENT_FRAMES_4`, 24×24, drawn at 27px)

- `drownedkraken`
- `thornwoodtreant`
- `ashenphoenix` (the phoenix revives once; a second pose can be frame 3)
- `crystalsentinel`

## Dungeon bosses (`DUNGEON_BOSS_FRAMES_31`, 24×24)

- Thornback Queen: `thornbackqueen_p1`, `thornbackqueen_p2` (p2 is the burrow)
- Tidebound Abbot: `tideboundabbot_p1`, `tideboundabbot_p2`, `tideboundabbot_p3`
- Astromancer: `astromancer_p1`, `astromancer_p2`, `astromancer_p3`, `astromancer_p4`
- Heart of the Shard: `heartoftheshard_p1`, `heartoftheshard_p2`, `heartoftheshard_p3`, `heartoftheshard_p4`, `heartoftheshard_p5`

## Dungeon minions (`DUNGEON_MINION_FRAMES_31`, 12×12)

- `barkbiter`, `vineling` (Mossbark Warren)
- `tideacolyte`, `reliquarycrab` (Sunken Reliquary)
- `starscholar`, `meteorling` (Starfall Observatory)
- `shardecho` (Shatterheart Core)

## Portals

`portalMossbark`, `portalReliquary`, `portalObservatory`, `portalShatterheart`

Same 16×16 four-frame shape as `PORTAL_ART`. The game currently tints `portalTide` until these exist as their own frame sets.

## Clear bar

`CLEAR_BAR_16` in `clearbar16.js`. Same pieces as the 12-step bar, with `segments: 16`. A final pass can redraw the pips if 16 of them feel cramped.

## Already supplied (do not redraw)

`UT_ART_V31`: `thornbackhide`, `abbotcenser`, `starchartstaff`, `krakenink`, `phoenixfeather`, `heartwoodshield`, `prismwardenbow`, `shardboundedge`, `shardboundaegis`, `shardboundplate`, `shardboundring`

`KEYS_V31`: `keyDungeon`, `keyMossbark`, `keyReliquary`, `keyObservatory`, `keyShatterheart`

`LOOTLOG_UI`: `bookCover`, `bookPageL`, `bookPageR`, `bookGutter`, `ribbonOn`, `ribbonOff`, `lootSlotFound`, `lootSlotMissing`, icons `pageL`, `pageR`, `found`, `missing`, and `book` (the Haven lectern).
