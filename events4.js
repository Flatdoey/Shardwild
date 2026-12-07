/* Shardwild v31 event placeholders (Sprites will replace these rows).
 * EVENT_FRAMES_4: four world events, 24x24, drawn at 27px (scale 27/24).
 *   drownedkraken, thornwoodtreant, ashenphoenix, crystalsentinel.
 * Install: SPR[k]=mkAnim(frames,pal,1).
 */
const EVENT_FRAMES_4={
  drownedkraken:sw31Blob(24,24,{dk:'#1a3058',hi:'#7ad0ff'},'m','c'),
  thornwoodtreant:sw31Blob(24,24,{dk:'#2a4018',hi:'#c8e070'},'m','g'),
  ashenphoenix:sw31Blob(24,24,{dk:'#8a2010',hi:'#ffd060'},'m','y'),
  crystalsentinel:sw31Blob(24,24,{dk:'#2a2068',hi:'#e8f8ff'},'m','w')
};
