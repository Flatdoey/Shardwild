/* Shardwild v32 placeholder art. Another artist can replace any object here.
 * Chests, the Haven pulpit, the loading splash, and vault props are raw sprites
 * (mkRaw / mkSprite in game.js). UT icons are 8x8, no outline, same as UT_ART_V31.
 * SW_UT_V32 is the drop table the game registers. Edit stats there; icons follow `shape` + `colors`.
 */
const SW_SHAPES={
  sword:['......BA','.....BA.','....BA..','...BA...','..CA....','.CA.....','DA......','D.......'],
  bow:['..AAAA..','.A....A.','A......A','A..BB..A','A......A','.A....A.','.D..D.A.','....D...'],
  staff:['.....BA.','.....BA.','.....B..','.....B..','..C..B..','..C.....','..C.....','DD......'],
  wand:['.....AB.','....AB..','...CB...','..CB....','.CB.....','CB......','D.......','D.......'],
  dagger:['.....BA.','....BA..','...BA...','..CA....','.CA.....','DA......','D.......','........'],
  katana:['......BA','.....BA.','....BA..','...CA...','..CA....','.DA.....','DA......','D.......'],
  robe:['.AAAAAA.','.ABBBBBA','AABBBBBAA','AABBABBAA','AABBBBAA','.AAAAAA.','..C..C..','..D..D..'],
  leather:['.AAAAA..','.ABBBBA.','.AABAAA.','AAABAAA.','DAAAAAAD','.CCCCCC.','..C..C..','..D..D..'],
  plate:['.BAAAAB.','.AAAAAA.','BAABBAAAB','BAABBAAB','.BAAAB..','.CCCCC..','..C..C..','..D..D..'],
  ring:['..AAAA..','.A....A.','.A.BB.A.','A.BBBB.A','A.BBBB.A','.A.BB.A.','.A....A.','..AAAA..'],
  tome:['.AAAAAA.','AABBBBBA','ABBBBBBA','ABBBABBA','ABBBBBBA','ABBBBBBA','ADDDDDDA','.AAAAAA.'],
  shield:['..AAAA..','.AABAAA.','AABBBAAA','AABCBAAA','AAABAAAA','.AAAAAA.','..AAAA..','...DD...'],
  quiver:['..AAA...','.ABBB.C.','ABBBBBC.','ABBBBBC.','ABBBBBC.','.ABBBBC.','..AAAAC.','.....DD.'],
  helm:['..AAAA..','.AABAAA.','.ABBBBA.','AABBBBAA','AABBBBAA','.ADDDDA.','........','........'],
  cloak:['.AAAAAA.','AABBBBBA','ABBBBBBA','ABBBABBA','ABBBBBBA','.ABBBBA.','..AAA...','...D....']
};
function swStamp(shape,colors,mark){
  const pal={A:colors[0],B:colors[1],C:colors[2]||colors[0],D:colors[3]||'#2a1408',M:colors[4]||'#ffffff'};
  const rows=(SW_SHAPES[shape]||SW_SHAPES.ring).map(function(r){return r;});
  if(mark){
    const y=mark[1]|0,x=mark[0]|0,row=rows[y].split('');
    if(row[x]&&row[x]!=='.')row[x]='M';
    rows[y]=row.join('');
  }
  return {rows:rows,pal:pal};
}
const SW_ART_V32={
  chestClosed:{
    rows:[
      '................','................','.....DDDDDD.....','....DCCCCCCCD...','...DCCCCCCCCD...','..DCCCBBBBCCCD..','..DCCBBBBBBCCD..','..DCBBBYYBBBCD..','..DCBBBYYBBBCD..','..DCBBBBBBBBCD..','..DCCCCCCCCCCD..','..DDDDDDDDDDDD..','...D........D...','...DD......DD...','................','................'
    ],
    pal:{D:'#6a3a14',C:'#c4882a',B:'#e6b04a',Y:'#fff1a8'}
  },
  chestOpen:{
    rows:[
      '................','..DCCCCCCCCCCD..','..DCCBBBBBBCCD..','.DDCCCCCCCCCCDD.','.D..YYYYYYYY..D.','.D..YOOOOOOY..D.','.D..YOOOOOOY..D.','.D..YYYYYYYY..D.','..DCCCCCCCCCCD..','..DCBBBYYBBBCD..','..DCBBBBBBBBCD..','..DCCCCCCCCCCD..','..DDDDDDDDDDDD..','...D........D...','...DD......DD...','................'
    ],
    pal:{D:'#6a3a14',C:'#c4882a',B:'#e6b04a',Y:'#fff1a8',O:'#3a2410'}
  },
  pulpit:{
    rows:[
      '............','..aaaaaaaa..','.addaaaaada.','.aaaaaaaaaa.','.aallllllaa.','.llllllllll.','..l......l..','...l....l...','....mmmm....','...mmmmmm...','..vvvvvvvv..','............'
    ],
    pal:{a:'#f0e0b8',d:'#c45a4a',l:'#6a3a20',m:'#8e5430',v:'#3a1e12'}
  },
  splash:{
    rows:[
      '................................','...........kk...................','..........kwwk...........yy.....','.........kwwwk..........yyyy....','........kwwwwk.........yywwyy...','.......kwwwwwk........yywwwwyy..','......kwwwwwwk.......yywwwwwwyy.','.....kwwwwwwwk......yywwwwwwwyy.','....ssssssssss.....bbwwwwwwwwbb.','...ssssssssssss...bbbbbbbbbbbbbb','..sssssssssssss..bbbbbbbbbbbbbbb','.ggggggggggggggggggggggggggggggg','gggggggggggggggggggggggggggggggg','wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww','wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
    ],
    pal:{k:'#c9b0ff',w:'#d8e8ff',y:'#ffd34a',s:'#e6d2a0',b:'#3a6ea8',g:'#3e8a48','.':'#120f1c'}
  },
  vaultPillar:{rows:['..YYYY..','.YAAAAy.','.YAAAAy.','.YAAAAy.','.YAAAAy.','.YBBBBy.','YYYYYYYY','DDDDDDDD'],pal:{Y:'#e6c878',A:'#8a8078',B:'#5a534c',D:'#2a241c'}},
  vaultBrazier:{rows:['...RR...','..ROOR..','.RYYYYR.','.YOOOOy.','..YYYY..','.DDDDDD.','D......D','DDDDDDDD'],pal:{R:'#ffd34a',O:'#ff8a28',Y:'#c4882a',D:'#3a2414'}},
  vaultBanner:{rows:['YYYYYYYY','YRRRRRRY','YRRYYRRY','YRRRRRRY','YRRYYRRY','YRRRRRRY','.YYYYYY.','.YYYYYY.'],pal:{Y:'#e6c878',R:'#8a2438'}}
};
/* where: dungeon id, event enemy id, 'mega', or 'king'.
 * tierEq follows the boss. Beginner and Coast bosses are T3–T5, mid bosses T5–T6.
 * Only Astromancer, Mega King, Heart of the Shard, Crystal Sentinel, and the
 * Highlands drop T7. The Heartshard is the standout, still inside one ring slot.
 * rate is this item's own drop chance, in line with the 0.10–0.14 UT rates already on bosses.
 */
const SW_UT_V32=[
  {id:'brinefang',name:'Brine Fang',boss:'Old Tideclaw',bossId:'tideclaw',where:'dungeon',slot:'Dagger',kind:'weapon',w:'dagger',tierEq:'T4',rate:0.07,group:'dungeons',shape:'dagger',colors:['#d8fff4','#7ee0c8','#2a6a62','#1a3030','#fff'],mark:[2,2],dmin:48,dmax:104,rateFire:1.2,range:76,fx:{slow:1},statLine:'48–104 damage. About a T4 dagger, and it Slows 1s',lore:'A claw that still drips the tide.'},
  {id:'mireweave',name:'Mireweave Robe',boss:'Hex Matriarch',bossId:'hexmire',where:'dungeon',slot:'Robe',kind:'armor',a:'robe',tierEq:'T4',rate:0.1,group:'dungeons',shape:'robe',colors:['#c48aff','#6a3a88','#241428','#120810','#e8d0ff'],mark:[3,3],def:10,mp:30,immune:['weak'],statLine:'+10 DEF, +30 MP, immune to Weak. About a T4 robe',lore:'Names stitched into the hem will not stick.'},
  {id:'cinderring',name:'Cinder Band',boss:'Magma Brood Queen',bossId:'cinderhive',where:'dungeon',slot:'Ring',kind:'ring',tierEq:'T5',rate:0.1,group:'dungeons',shape:'ring',colors:['#ffb060','#ff6a18','#6a2808','#2a1008','#fff6c0'],mark:[3,3],st:{spd:5,vit:4},statLine:'+5 SPD, +4 VIT. A T5 speed ring that also carries vitality',lore:'The hive kept a coal that never goes out.'},
  {id:'archonwand',name:'Archon Wand',boss:'Void Archon',bossId:'sanctum',where:'dungeon',slot:'Wand',kind:'weapon',w:'wand',tierEq:'T6',rate:0.1,group:'dungeons',shape:'wand',colors:['#e8e0ff','#d070ff','#4a2878','#140818','#fff'],mark:[5,1],dmin:70,dmax:104,pierce:true,range:146,fx:{weak:1.4},statLine:'70–104 piercing damage. About a T6 wand, and it Weakens',lore:'A sliver of the sanctum, still collapsing.'},
  {id:'kingscale',name:'King Scale',boss:'Serpent King',bossId:'coil',where:'dungeon',slot:'Leather armor',kind:'armor',a:'leather',tierEq:'T6',rate:0.1,group:'dungeons',shape:'leather',colors:['#c6e070','#3d8a28','#1a3010','#101808','#fff6c0'],mark:[2,2],def:19,hp:22,immune:['poison'],statLine:'+19 DEF, +22 HP, immune to Poison. About T6 leather',lore:'One scale from the last coil.'},
  {id:'frostlimb',name:'Frost Limb',boss:'Rime Lich',bossId:'rime',where:'dungeon',slot:'Bow',kind:'weapon',w:'bow',tierEq:'T6',rate:0.1,group:'dungeons',shape:'bow',colors:['#e8f8ff','#7ec8e8','#2a5070','#101820','#fff'],mark:[4,3],dmin:66,dmax:94,shots:2,spread:8,pierce:true,range:152,fx:{slow:2},statLine:'66–94 x2, pierces, Slows 2s. About a T6 bow, with a longer chill',lore:'A bow grown from the crypt ice.'},
  {id:'rivethelm',name:'Rivet Helm',boss:'Brass Colossus',bossId:'foundry',where:'dungeon',slot:'Warrior helm',kind:'ability',cls:'warrior',cast:'berserk',tierEq:'T5',rate:0.1,group:'dungeons',shape:'helm',colors:['#ffe090','#c4882a','#6a4010','#2a1808','#fff'],mark:[3,2],dex:36,dur:5.6,statLine:'Berserk +36 DEX for 5.6s. About a T5 helm',lore:'A gear the colossus wore as a face.'},
  {id:'ossuaryband',name:'Ossuary Band',boss:'Bone Mother',bossId:'ossuary',where:'dungeon',slot:'Ring',kind:'ring',tierEq:'T6',rate:0.1,group:'dungeons',shape:'ring',colors:['#f0d8c8','#a08060','#3a2820','#1a100c','#e8ffc0'],mark:[4,4],st:{def:6,hp:56},statLine:'+6 DEF, +56 HP. A T6 defense ring with a T5 life bonus',lore:'A finger-bone wrapped in living thorn.'},
  {id:'thornlance',name:'Thorn Lance',boss:'Thornback Queen',bossId:'warren',where:'dungeon',slot:'Katana',kind:'weapon',w:'katana',tierEq:'T5',rate:0.1,group:'dungeons',shape:'katana',colors:['#d8f080','#5a8a30','#2a4018','#141808','#fff'],mark:[5,2],dmin:72,dmax:102,rateFire:1.1,range:68,fx:{poison:1.4,pdmg:12},statLine:'72–102 damage. About a T5 katana, and it poisons lightly',lore:'A thorn long enough to be a blade.'},
  {id:'salttome',name:'Salt Tome',boss:'Tidebound Abbot',bossId:'reliquary',where:'dungeon',slot:'Priest tome',kind:'ability',cls:'priest',cast:'heal',tierEq:'T5',rate:0.1,group:'dungeons',shape:'tome',colors:['#f4f0e8','#d8e8f4','#8aa0b0','#3a4858','#fff'],mark:[4,3],heal:208,cleanse:'slow',statLine:'Heals 208. Just under a T5 tome, and it clears Slow',lore:'The abbot wrote the tide down and shut the book.'},
  {id:'starcloak',name:'Star Cloak',boss:'Astromancer',bossId:'observatory',where:'dungeon',slot:'Rogue cloak',kind:'ability',cls:'rogue',cast:'cloak',tierEq:'T7',rate:0.1,group:'dungeons',shape:'cloak',colors:['#c8d4ff','#4a6ad0','#1e2a6a','#0c1024','#fff'],mark:[2,2],invis:6.0,statLine:'Invisible for 6.0s. A T7 cloak, a touch under the Hollow cloak',lore:'A fold of sky that forgets you.'},
  {id:'heartshard',name:'Heartshard',boss:'Heart of the Shard',bossId:'core',where:'dungeon',slot:'Ring',kind:'ring',tierEq:'T7',rate:0.08,group:'dungeons',shape:'ring',colors:['#ffb8cc','#ff3a6a','#7a5ad0','#1a1028','#fff'],mark:[3,4],st:{hp:80,att:6,def:4},statLine:'+80 HP, +6 ATT, +4 DEF. Hardest drop.',lore:'Cut from the heart itself. One ring, three stats, and nothing else is set like it.'},
  {id:'crownbreaker',name:'Crownbreaker',boss:'Mega King',bossId:'mega',where:'mega',slot:'Sword',kind:'weapon',w:'sword',tierEq:'T7',rate:0.03,group:'dungeons',shape:'sword',colors:['#ffd34a','#ff4fa8','#6a2a4a','#1a0810','#fff'],mark:[3,1],dmin:100,dmax:136,range:60,fx:{para:0.5},statLine:'100–136 damage. Just under a T7 blade, Paralyzes 0.5s',lore:'The sword that was meant for the crown.'},
  {id:'hollowsignet',name:'Hollow Signet',boss:'Mega King',bossId:'mega',where:'mega',slot:'Ring',kind:'ring',tierEq:'T7',rate:0.03,group:'dungeons',shape:'ring',colors:['#ffd34a','#c46aff','#3a1858','#140818','#fff'],mark:[4,3],st:{att:6,def:5},statLine:'+6 ATT, +5 DEF. A T7 ring split between attack and defense',lore:'The court sealed it and then forgot.'},
  {id:'tidebow',name:'Tidebow',boss:'Saltwyrm',bossId:'saltwyrm',where:'event',slot:'Bow',kind:'weapon',w:'bow',tierEq:'T5',rate:0.1,group:'events',shape:'bow',colors:['#d8fff4','#3aa8a0','#1a4844','#0c201c','#fff'],mark:[3,3],dmin:64,dmax:90,shots:2,spread:8,pierce:true,range:150,fx:{slow:1.6},statLine:'64–90 x2, pierces, Slows 1.6s. About a T5 bow',lore:'Strung with a thread of the marsh.'},
  {id:'saltscale',name:'Salt Scale',boss:'Saltwyrm',bossId:'saltwyrm',where:'event',slot:'Leather armor',kind:'armor',a:'leather',tierEq:'T5',rate:0.08,group:'events',shape:'leather',colors:['#e6d2a0','#7ee0c8','#3a5a40','#1a2418','#fff'],mark:[2,4],def:16,hp:18,statLine:'+16 DEF, +18 HP. About T5 leather',lore:'A scale dried stiff in the sun.'},
  {id:'captainscutlass',name:"Captain's Cutlass",boss:'Drowned Captain',bossId:'drownedcaptain',where:'event',slot:'Dagger',kind:'weapon',w:'dagger',tierEq:'T5',rate:0.1,group:'events',shape:'dagger',colors:['#d0d8e8','#5aa8ff','#1a3058','#101820','#ffd34a'],mark:[2,1],dmin:54,dmax:112,rateFire:1.22,range:78,statLine:'54–112 damage, quick. About a T5 dagger',lore:'The captain kept it sharper than his ship.'},
  {id:'lanternring',name:'Lantern Ring',boss:'Drowned Captain',bossId:'drownedcaptain',where:'event',slot:'Ring',kind:'ring',tierEq:'T5',rate:0.08,group:'events',shape:'ring',colors:['#ffd34a','#5aa8ff','#2a4060','#101820','#fff'],mark:[3,2],st:{wis:4,hp:24},statLine:'+4 WIS, +24 HP. A T4 wisdom ring with a little life',lore:'The lantern light settled into the band.'},
  {id:'briarbow',name:'Briar Bow',boss:'Briar Stag',bossId:'briarstag',where:'event',slot:'Bow',kind:'weapon',w:'bow',tierEq:'T6',rate:0.1,group:'events',shape:'bow',colors:['#c6e070','#3d8a28','#1a3010','#101808','#fff'],mark:[5,4],dmin:66,dmax:94,shots:3,spread:10,pierce:true,range:148,fx:{slow:1.2},statLine:'66–94 x3, pierces, Slows 1.2s. A T6 bow with a shorter slow',lore:'The stag left a branch that still bends.'},
  {id:'staghide',name:'Stag Hide',boss:'Briar Stag',bossId:'briarstag',where:'event',slot:'Leather armor',kind:'armor',a:'leather',tierEq:'T6',rate:0.08,group:'events',shape:'leather',colors:['#c4a06a','#5a8a30','#2a4018','#141808','#fff'],mark:[3,2],def:18,hp:20,statLine:'+18 DEF, +20 HP. Just under T6 leather, a little less life',lore:'Bark and hide grown into one jerkin.'},
  {id:'heartroot',name:'Heartroot Staff',boss:'Elder Treant',bossId:'eldertreant',where:'event',slot:'Staff',kind:'weapon',w:'staff',tierEq:'T6',rate:0.1,group:'events',shape:'staff',colors:['#d8f080','#6aaa40','#3a2818','#1a140c','#fff'],mark:[4,1],dmin:54,dmax:82,shots:2,spread:4,range:108,fx:{slow:1.6},statLine:'54–82 x2. About a T6 staff, and it Slows',lore:'A root that still wants the ground.'},
  {id:'rootplate',name:'Rootplate',boss:'Elder Treant',bossId:'eldertreant',where:'event',slot:'Heavy armor',kind:'armor',a:'heavy',tierEq:'T6',rate:0.08,group:'events',shape:'plate',colors:['#c4a06a','#6a5030','#3a2818','#1a140c','#7ad048'],mark:[3,2],def:24,hp:52,statLine:'+24 DEF, +52 HP. About T6 plate',lore:'Bark plated over the chest like iron.'},
  {id:'ashentalon',name:'Ashen Talon',boss:'Ash Phoenix',bossId:'ashphoenix',where:'event',slot:'Dagger',kind:'weapon',w:'dagger',tierEq:'T6',rate:0.1,group:'events',shape:'dagger',colors:['#ffd060','#ff6a28','#6a2010','#2a0c08','#fff'],mark:[2,2],dmin:60,dmax:124,rateFire:1.22,range:78,statLine:'60–124 damage, quick. About a T6 dagger',lore:'A talon that is still warm.'},
  {id:'emberrobe',name:'Ember Robe',boss:'Ash Phoenix',bossId:'ashphoenix',where:'event',slot:'Robe',kind:'armor',a:'robe',tierEq:'T6',rate:0.08,group:'events',shape:'robe',colors:['#ffb060','#e0401c','#4a180c','#1a0c08','#fff6c0'],mark:[4,3],def:12,mp:48,statLine:'+12 DEF, +48 MP. T5 cloth, T6 mana',lore:'Cloth that remembers the fire and does not burn.'},
  {id:'golemplate',name:'Golem Plate',boss:'Obsidian Golem',bossId:'obsidiangolem',where:'event',slot:'Heavy armor',kind:'armor',a:'heavy',tierEq:'T6',rate:0.1,group:'events',shape:'plate',colors:['#6a646c','#ff8a2a','#2a2428','#100c10','#ffd060'],mark:[3,3],def:24,hp:54,statLine:'+24 DEF, +54 HP. About T6 plate',lore:'A slab of the golem, still warm in the middle.'},
  {id:'crackring',name:'Crack Ring',boss:'Obsidian Golem',bossId:'obsidiangolem',where:'event',slot:'Ring',kind:'ring',tierEq:'T5',rate:0.08,group:'events',shape:'ring',colors:['#3a3438','#ff9a2a','#1a1618','#0c0a0c','#fff'],mark:[4,4],st:{def:5,hp:20},statLine:'+5 DEF, +20 HP. A T5 defense ring with a little life',lore:'The crack in the stone still glows.'},
  {id:'sphinxwand',name:'Sphinx Wand',boss:'Marble Sphinx',bossId:'marblesphinx',where:'event',slot:'Wand',kind:'weapon',w:'wand',tierEq:'T6',rate:0.1,group:'events',shape:'wand',colors:['#f4f0e8','#ffd34a','#8a8478','#2a2824','#fff'],mark:[4,2],dmin:70,dmax:104,pierce:true,range:140,fx:{weak:1.4},statLine:'70–104 piercing. About a T6 wand, and it Weakens',lore:'The riddle, asked as a bolt of light.'},
  {id:'riddleseal',name:'Riddle Seal',boss:'Marble Sphinx',bossId:'marblesphinx',where:'event',slot:'Priest tome',kind:'ability',cls:'priest',cast:'heal',tierEq:'T5',rate:0.08,group:'events',shape:'tome',colors:['#f4f0e8','#ffd34a','#8a8478','#3a3428','#fff'],mark:[3,4],heal:200,statLine:'Heals 200. Just under a T5 tome',lore:'The answer was a blessing, said once.'},
  {id:'seraphbow',name:'Seraph Bow',boss:'Fallen Seraph',bossId:'fallenseraph',where:'event',slot:'Bow',kind:'weapon',w:'bow',tierEq:'T6',rate:0.1,group:'events',shape:'bow',colors:['#fff6c0','#ff4fa8','#6a3048','#1a1018','#fff'],mark:[2,3],dmin:66,dmax:96,shots:3,spread:8,pierce:true,range:152,statLine:'66–96 x3, pierces. About a T6 bow, and it does not slow',lore:'A bow strung with a fallen feather.'},
  {id:'haloring',name:'Halo Ring',boss:'Fallen Seraph',bossId:'fallenseraph',where:'event',slot:'Ring',kind:'ring',tierEq:'T6',rate:0.08,group:'events',shape:'ring',colors:['#fff6c0','#ffd34a','#a08040','#2a2010','#fff'],mark:[3,1],st:{spd:6,dex:4},statLine:'+6 SPD, +4 DEX. A T6 speed ring that also carries dexterity',lore:'The halo shrank until it fit a finger.'},
  {id:'rimeplate',name:'Rimeplate',boss:'Frost Wyrm',bossId:'frostwyrm',where:'event',slot:'Heavy armor',kind:'armor',a:'heavy',tierEq:'T6',rate:0.08,group:'events',shape:'plate',colors:['#e8f8ff','#7ec8e8','#3a5870','#141c24','#fff'],mark:[4,3],def:24,hp:48,statLine:'+24 DEF, +48 HP. About T6 plate',lore:'Scales of the wyrm, frozen into a cuirass.'},
  {id:'dustcloak',name:'Dust Cloak',boss:'Sand Leviathan',bossId:'sandleviathan',where:'event',slot:'Rogue cloak',kind:'ability',cls:'rogue',cast:'cloak',tierEq:'T5',rate:0.08,group:'events',shape:'cloak',colors:['#e6c48a','#a07848','#5a4030','#241810','#fff'],mark:[2,5],invis:5.4,statLine:'Invisible for 5.4s. About a T5 cloak',lore:'A cloak cut from the sand it left behind.'},
  {id:'juggernautband',name:'Juggernaut Band',boss:'Brass Juggernaut',bossId:'brassjuggernaut',where:'event',slot:'Ring',kind:'ring',tierEq:'T6',rate:0.08,group:'events',shape:'ring',colors:['#ffe090','#a06818','#4a3010','#1a1008','#fff'],mark:[5,5],st:{def:6,spd:-1},statLine:'+6 DEF, −1 SPD. A T6 defense ring that is heavy to wear',lore:'A bearing from the juggernaut\'s knee.'},
  {id:'heraldbow',name:"Herald's Bow",boss:'Bone Herald',bossId:'boneherald',where:'event',slot:'Bow',kind:'weapon',w:'bow',tierEq:'T6',rate:0.08,group:'events',shape:'bow',colors:['#f2ead6','#a040e0','#3a2048','#140c18','#ffd34a'],mark:[3,4],dmin:66,dmax:96,shots:2,spread:6,pierce:true,range:150,statLine:'66–96 x2, pierces. About a T6 bow, in two cleaner shots',lore:'The herald strung it with a hymn.'},
  {id:'inkstaff',name:'Ink Staff',boss:'Drowned Kraken',bossId:'drownedkraken',where:'event',slot:'Staff',kind:'weapon',w:'staff',tierEq:'T5',rate:0.08,group:'events',shape:'staff',colors:['#c8b0e8','#5a3080','#1a1030','#0c0818','#fff'],mark:[5,0],dmin:50,dmax:74,shots:2,spread:5,range:104,fx:{slow:1.6},statLine:'50–74 x2, Slows 1.6s. About a T5 staff',lore:'The staff drinks light the way the kraken drank ships.'},
  {id:'thornmail',name:'Thorn Mail',boss:'Thornwood Treant',bossId:'thornwoodtreant',where:'event',slot:'Leather armor',kind:'armor',a:'leather',tierEq:'T6',rate:0.08,group:'events',shape:'leather',colors:['#8fd16a','#6a2030','#2a4018','#140c08','#fff'],mark:[3,1],def:18,hp:22,statLine:'+18 DEF, +22 HP. About T6 leather',lore:'Mail of thorns that grew after the treant fell.'},
  {id:'ashwand',name:'Ash Wand',boss:'Ashen Phoenix',bossId:'ashenphoenix',where:'event',slot:'Wand',kind:'weapon',w:'wand',tierEq:'T6',rate:0.08,group:'events',shape:'wand',colors:['#fff0a0','#ff8a28','#a01c10','#2a0c08','#fff'],mark:[2,2],dmin:70,dmax:102,pierce:true,range:140,statLine:'70–102 piercing. About a T6 wand',lore:'A wand of cooled feather and ash.'},
  {id:'sentinelplate',name:'Sentinel Plate',boss:'Crystal Sentinel',bossId:'crystalsentinel',where:'event',slot:'Heavy armor',kind:'armor',a:'heavy',tierEq:'T7',rate:0.08,group:'events',shape:'plate',colors:['#e8f8ff','#c8b8ff','#4a68a0','#141828','#fff'],mark:[3,2],def:27,hp:60,statLine:'+27 DEF, +60 HP. One defense and ten life under T7 plate',lore:'Facets of the sentinel, worn as a chest.'},
  {id:'morvanevisor',name:"Morvane's Visor",boss:'Morvane, the Hollow Guard',bossId:'king',where:'king',slot:'Warrior helm',kind:'ability',cls:'warrior',cast:'berserk',tierEq:'T6',rate:0.1,group:'events',shape:'helm',colors:['#e0b0ff','#c46aff','#4a2868','#140818','#ffd34a'],mark:[3,3],dex:40,dur:6.0,statLine:'Berserk +40 DEX for 6.0s. About a T6 helm',lore:'The visor Morvane wore when he still had a king.'},
  {id:'guardsignet',name:'Guard Signet',boss:'Morvane, the Hollow Guard',bossId:'king',where:'king',slot:'Ring',kind:'ring',tierEq:'T6',rate:0.08,group:'events',shape:'ring',colors:['#ffd34a','#c46aff','#3a1858','#140810','#fff'],mark:[4,4],st:{def:6,hp:56},statLine:'+6 DEF, +56 HP. A T6 defense ring with a T5 life bonus',lore:'The seal of the gate he would not leave.'}
];
SW_UT_V32.forEach(function(u){u.icon=swStamp(u.shape,u.colors,u.mark);});
if(typeof module!=='undefined')module.exports={SW_ART_V32,SW_UT_V32,SW_SHAPES};
