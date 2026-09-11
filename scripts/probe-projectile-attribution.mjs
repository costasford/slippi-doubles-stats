// For labelled hits whose TRUE attacker was using a projectile special,
// check whether an item owned by that attacker was near the victim at the
// hit frame — i.e. whether item data alone can explain hits that frame
// data never can.
import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

function walk(dir){const o=[];for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())o.push(...walk(f));else if(e.name.toLowerCase().endsWith(".slp"))o.push(f);}return o;}

let checked=0, itemNear=0, noItem=0;
const dists=[]; const types=new Map();
for (const file of walk("D:/Slippi/doubles").slice(0,120)) {
  let g,s,frames; try{g=new SlippiGame(file);s=g.getSettings();if(!s?.players||s.players.length<3)continue;frames=g.getFrames();}catch{continue;}
  const idxs=s.players.map(p=>p.playerIndex);
  const cbi=new Map(s.players.map(p=>[p.playerIndex,p.characterId]));
  for (const k of Object.keys(frames).map(Number).sort((a,b)=>a-b)) {
    const f=frames[k], pv=frames[k-1]; if(!f?.players||!pv?.players) continue;
    for (const v of idxs) {
      const po=f.players[v]?.post, pp=pv.players[v]?.post; if(!po||!pp) continue;
      if(!calcDamageTaken(po,pp)) continue;
      const st=po.actionStateId; if(!(isDamaged(st)||isGrabbed(st)||isCommandGrabbed(st))) continue;
      const truth=po.lastHitBy; if(truth==null||!idxs.includes(truth)||truth===v) continue;
      const ap=f.players[truth]?.post; if(!ap) continue;
      const info=characters.getCharacterInfo(cbi.get(truth));
      // projectile-special states seen as frequent truths with no frame data
      const isProjState = (info?.name==="Sheik" && (ap.actionStateId===344||ap.actionStateId===348))
                       || (info?.name==="Fox"   && (ap.actionStateId===342||ap.actionStateId===345))
                       || (info?.name==="Falco" && (ap.actionStateId===342||ap.actionStateId===345));
      if(!isProjState) continue;
      checked++;
      const mine=(f.items??[]).filter(it=>it.owner===truth);
      if(!mine.length){noItem++;continue;}
      let best=Infinity, bt=null;
      for(const it of mine){const d=Math.hypot(it.positionX-po.positionX,it.positionY-po.positionY);if(d<best){best=d;bt=it.typeId;}}
      dists.push(best); types.set(bt,(types.get(bt)||0)+1);
      if(best<=20) itemNear++;
    }
  }
}
dists.sort((a,b)=>a-b);
console.log(`projectile-special labelled hits checked: ${checked}`);
console.log(`  attacker had NO item on screen at all: ${noItem}`);
console.log(`  attacker had an item within 20 units:  ${itemNear}`);
console.log(`  nearest-item distance  median=${dists[Math.floor(dists.length/2)]?.toFixed(1)}  p25=${dists[Math.floor(dists.length*0.25)]?.toFixed(1)}  p75=${dists[Math.floor(dists.length*0.75)]?.toFixed(1)}`);
console.log(`  item types involved: ${JSON.stringify([...types.entries()])}`);
