/* Shardwild v31 overworld placeholders (Sprites will replace these rows).
 * REGION_TILES_31: drownedcoast, shardhighlands. Same shape as REGION_TILES / WORLD_TILES sets.
 * REGION_ENEMY_FRAMES_31: 12 overworld enemies, 12x12, {pal,frames:[idle,idle,windup,fire]}.
 * Install: Object.assign(WORLD_TILES, REGION_TILES_31); SPR[k]=mkAnim(frames,pal,1).
 */
function sw31Rows(w,h,fn){
  const o=[];
  for(let y=0;y<h;y++){let s='';for(let x=0;x<w;x++)s+=fn(x,y,w,h);o.push(s);}
  return o;
}
function sw31Fill(ch){return sw31Rows(8,8,()=>ch);}
function sw31Speckle(a,b){return [0,1,2,3].map(s=>sw31Rows(8,8,(x,y)=>((x*3+y*5+s*7)%11===0)?b:a));}
function sw31Edge(ch){
  const p=(pred)=>sw31Rows(8,8,(x,y)=>pred(x,y)?ch:'.');
  return {n:p((x,y)=>y<2),s:p((x,y)=>y>5),w:p((x,y)=>x<2),e:p((x,y)=>x>5),
    n2:p((x,y)=>y<3),s2:p((x,y)=>y>4),w2:p((x,y)=>x<3),e2:p((x,y)=>x>4),
    nw:p((x,y)=>x+y<4),ne:p((x,y)=>x>3&&y<3),sw:p((x,y)=>x<3&&y>4),se:p((x,y)=>x>4&&y>4)};
}
function sw31Wall(top,face,deep,sh){
  const line=(pred,ch)=>sw31Rows(8,8,(x,y)=>pred(x,y)?ch:'.');
  return {wallTop:sw31Fill(top),wallTop2:sw31Fill(top),wallFace:sw31Fill(face),wallFace2:sw31Fill(face),wallDeep:sw31Fill(deep),
    edgeN:line((x,y)=>y===0,deep),edgeL:line((x,y)=>x===0,deep),edgeR:line((x,y)=>x===7,deep),
    faceEdgeL:line((x,y)=>x===0,deep),faceEdgeR:line((x,y)=>x===7,deep),
    cornerNW:line((x,y)=>!x&&!y,deep),cornerNE:line((x,y)=>x===7&&!y,deep),
    cornerSW:line((x,y)=>!x&&y===7,deep),cornerSE:line((x,y)=>x===7&&y===7,deep),
    shadowN:line((x,y)=>y<2,sh),shadowW:line((x,y)=>x<2,sh)};
}
function sw31Blob(w,h,pal){
  const frames=[];
  for(let f=0;f<4;f++){
    frames.push(sw31Rows(w,h,(x,y,W,H)=>{
      const cx=W/2-0.5,cy=H/2-0.5,dx=(x-cx)/(W*0.36),dy=(y-cy)/(H*0.40);
      if(dx*dx+dy*dy>1)return '.';
      if(f>=2&&y<3&&Math.abs(x-cx)<1.2)return 'a';
      if(y<H*0.22&&Math.abs(x-cx)<1.5)return 'l';
      return (dx*dx+dy*dy>0.7)?'d':'m';
    }));
  }
  return {pal:{d:pal.dk,m:pal.mid||pal.hi,l:pal.hi,a:'#ffd34a',k:'#120c18'},frames};
}
const REGION_TILES_31={
  drownedcoast:{
    pal:{a:'#e6d2a4',b:'#c8b080',c:'#7ec8c0',d:'#3a8a96',e:'#f4e6c4',f:'#8a6840',g:'#2a6a58',h:'#d8eee8',s:'#1a3040',k:'#102028'},
    ground:{shallow:sw31Speckle('c','d'),beach:sw31Speckle('a','e')},
    edges:{shallow:sw31Edge('h'),beach:sw31Edge('b')},
    details:{foam:sw31Rows(8,8,(x,y)=>((x+y)%9===0)?'e':'.'),shell:sw31Rows(8,8,(x,y)=>(y===4&&x>2&&x<6)?'f':'.')},
    props:{wreck:sw31Rows(8,8,(x,y)=>y>5?'f':(y>2&&x>2&&x<5)?'b':'.'),kelp:sw31Rows(8,8,(x,y)=>x===3||x===5?'g':'.')},
    wall:sw31Wall('b','f','k','s')
  },
  shardhighlands:{
    pal:{a:'#c8e8ff',b:'#7a6ad8',c:'#f4fbff',d:'#3a3070',e:'#ff8ab8',f:'#9a8ae8',g:'#ffffff',s:'#1a1430',k:'#0c0818'},
    ground:{crystal:sw31Speckle('a','b')},
    edges:{crystal:sw31Edge('e')},
    details:{facet:sw31Rows(8,8,(x,y)=>((x*y)%13===1)?'c':'.'),glow:sw31Rows(8,8,(x,y)=>(x===4&&y===4)?'g':'.')},
    props:{spire:sw31Rows(8,8,(x,y)=>Math.abs(x-4)<(6-y)/2?'b':'.'),cluster:sw31Rows(8,8,(x,y)=>((x-3)*(x-3)+(y-4)*(y-4)<6)?'a':'.')},
    wall:sw31Wall('f','d','k','s')
  }
};
const REGION_ENEMY_FRAMES_31={
  coastcrab:sw31Blob(12,12,{dk:'#a86830',hi:'#f0d0a0'},'m'),
  brineeel:sw31Blob(12,12,{dk:'#1a6058',hi:'#9ae0c8'},'m'),
  drownedsailor:sw31Blob(12,12,{dk:'#3a4868',hi:'#d0d8e8'},'m'),
  kelpurchin:sw31Blob(12,12,{dk:'#2a5040',hi:'#c8e070'},'m'),
  foamskipper:sw31Blob(12,12,{dk:'#c8a060',hi:'#fff4d0'},'m'),
  wrackling:sw31Blob(12,12,{dk:'#4a3828',hi:'#d8c0a0'},'m'),
  crystalstalker:sw31Blob(12,12,{dk:'#2a2060',hi:'#d0f4ff'},'m'),
  prismwarden:sw31Blob(12,12,{dk:'#403080',hi:'#ffffff'},'m'),
  shardmoth:sw31Blob(12,12,{dk:'#6040a0',hi:'#ffe0ff'},'m'),
  geodebrute:sw31Blob(12,12,{dk:'#1a1840',hi:'#9ad0ff'},'m'),
  lensseer:sw31Blob(12,12,{dk:'#303868',hi:'#fff6c0'},'m'),
  spireknight:sw31Blob(12,12,{dk:'#282050',hi:'#c8b8ff'},'m')
};
