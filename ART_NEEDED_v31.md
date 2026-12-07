# Shardwild v31 art

Final art is installed. Nothing in this list is still a placeholder.

- Regions and enemies: `regions31.js` (`REGION_TILES_31`, `REGION_ENEMY_FRAMES_31`)
- Events, lairs, arrows: `events4.js`
- Dungeons: `warren.js`, `reliquary.js`, `observatory.js`, `shatterheart.js`
- Clear bar: `clearbar16.js` (`CLEAR_BAR_16.toCanvas(120, kills)`, kills 0..16)
- Items and keys: `items_v31.js`
- Loot log: `lootlog_ui.js`

Tiles are `T_SHALLOWS` 104, `T_TIDESAND` 105, `T_PLATEAU` 106, `T_SHARDFIELD` 107, `T_GLASS` 108. Zone 6 is the Drowned Coast and zone 7 is the Shard Highlands. The event id is `ashenphoenix` (the older enemy `ashphoenix` is unchanged). The phoenix egg frames are idle, glow, cracking, hatch. Echoes are `tintFrames` copies drawn at alpha 0.7 over `ECHO_AURA`.

On-screen sizes: events 27px, Thornback Queen 24px, Tidebound Abbot 28px, Astromancer 30px, Heart of the Shard 32px. No bob.
