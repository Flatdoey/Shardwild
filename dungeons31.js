/* Shardwild v31 dungeon placeholders (Sprites will replace these rows).
 * Boss frames are 24x24. On-screen size is the EN scale (Queen 24, Abbot 28, Astromancer 30, Heart 32).
 * Keys: thornbackqueen_p1/_p2, tideboundabbot_p1/_p2/_p3, astromancer_p1.._p4, heartoftheshard_p1.._p5.
 * Minions, portals and tile-set names are listed so final rows can drop in under the same keys.
 */
function sw31Phase(w,pal){
  const blob=sw31Blob(w,w,pal);
  blob.pal.a=(pal&&pal.mark)||'#ffd34a';
  return blob;
}
const DUNGEON_BOSS_FRAMES_31={
  thornbackqueen_p1:sw31Phase(24,{dk:'#3a2810',hi:'#d8e080'},'g'),
  thornbackqueen_p2:sw31Phase(24,{dk:'#1a1008',hi:'#8aaa40'},'r'),
  tideboundabbot_p1:sw31Phase(24,{dk:'#3a4860',hi:'#f0e6d0'},null),
  tideboundabbot_p2:sw31Phase(24,{dk:'#204858',hi:'#d0e8f0'},'c'),
  tideboundabbot_p3:sw31Phase(24,{dk:'#102030',hi:'#ffffff'},'y'),
  astromancer_p1:sw31Phase(24,{dk:'#201848',hi:'#d0d8ff'},null),
  astromancer_p2:sw31Phase(24,{dk:'#281860',hi:'#ffe0a0'},'y'),
  astromancer_p3:sw31Phase(24,{dk:'#301040',hi:'#ffd0ff'},'w'),
  astromancer_p4:sw31Phase(24,{dk:'#180818',hi:'#ff8060'},'r'),
  heartoftheshard_p1:sw31Phase(24,{dk:'#2a1848',hi:'#d0f4ff'},null),
  heartoftheshard_p2:sw31Phase(24,{dk:'#301850',hi:'#ffd0e0'},'h'),
  heartoftheshard_p3:sw31Phase(24,{dk:'#381040',hi:'#ff90b0'},'r'),
  heartoftheshard_p4:sw31Phase(24,{dk:'#400820',hi:'#ffd060'},'y'),
  heartoftheshard_p5:sw31Phase(24,{dk:'#200010',hi:'#ffffff'},'w')
};
const DUNGEON_MINION_FRAMES_31={
  barkbiter:sw31Blob(12,12,{dk:'#4a3018',hi:'#c8a060'},'m'),
  vineling:sw31Blob(12,12,{dk:'#1a4010',hi:'#b0e060'},'m'),
  tideacolyte:sw31Blob(12,12,{dk:'#304858',hi:'#e8f0f8'},'m'),
  reliquarycrab:sw31Blob(12,12,{dk:'#806040',hi:'#f0d8b0'},'m'),
  starscholar:sw31Blob(12,12,{dk:'#282060',hi:'#e0e8ff'},'m'),
  meteorling:sw31Blob(12,12,{dk:'#602010',hi:'#ffb060'},'m'),
  shardecho:sw31Blob(12,12,{dk:'#301848',hi:'#ffd0e8'},'m')
};
const DUNGEON_PORTAL_KEYS_31=['portalMossbark','portalReliquary','portalObservatory','portalShatterheart'];
