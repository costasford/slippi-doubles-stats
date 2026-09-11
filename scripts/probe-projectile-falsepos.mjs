// The denominator the first probe was missing.
//
// Probe 1 asked: when a projectile-special attacker WAS responsible, was an
// item of theirs near the victim? (164/206 yes.) That alone can't justify a
// rule. This asks the opposite: across labelled hits where someone ELSE was
// responsible, how often would "this player owns an item near the victim"
// have wrongly fingered an innocent player? That ratio is the rule's real
// precision ceiling.
import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

function walk(dir){const o=[];for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())o.push(...walk(f));else if(e.name.toLowerCase().endsWith(".slp"))o.push(f);}return o;}

const RADIUS = 20, MAX_DMG = 3.05;
let wouldFire = 0, fireCorrect = 0, fireWrong = 0;
let wouldFireGated = 0, gatedCorrect = 0, gatedWrong = 0;

for (const file of walk("D:/Slippi/doubles").slice(0,120)) {
  let g,s,frames; try{g=new SlippiGame(file);s=g.getSettings();if(!s?.players||s.players.length<3)continue;frames=g.getFrames();}catch{continue;}
  const idxs=s.players.map(p=>p.playerIndex);
  const cbi=new Map(s.players.map(p=>[p.playerIndex,p.characterId]));
  for (const k of Object.keys(frames).map(Number).sort((a,b)=>a-b)) {
    const f=frames[k], pv=frames[k-1]; if(!f?.players||!pv?.players) continue;
    for (const v of idxs) {
      const po=f.players[v]?.post, pp=pv.players[v]?.post; if(!po||!pp) continue;
      const dmg=calcDamageTaken(po,pp); if(!dmg) continue;
      const st=po.actionStateId; if(!(isDamaged(st)||isGrabbed(st)||isCommandGrabbed(st))) continue;
      const truth=po.lastHitBy; if(truth==null||!idxs.includes(truth)||truth===v) continue;

      // Who would a naive "owns an item near the victim" rule accuse?
      const accused=[];
      for (const o of idxs) {
        if (o===v) continue;
        const mine=(f.items??[]).filter(it=>it.owner===o);
        if(!mine.length) continue;
        const near=mine.some(it=>Math.hypot(it.positionX-po.positionX,it.positionY-po.positionY)<=RADIUS);
        if(near) accused.push(o);
      }
      if (accused.length===1) {
        wouldFire++;
        if (accused[0]===truth) fireCorrect++; else fireWrong++;
        // gated: needle-sized damage only, and victim on the side the owner faces
        const op=f.players[accused[0]].post;
        const facingOk=(po.positionX-op.positionX)*op.facingDirection>0;
        if (dmg<=MAX_DMG && facingOk) {
          wouldFireGated++;
          if (accused[0]===truth) gatedCorrect++; else gatedWrong++;
        }
      }
    }
  }
}
const pct=(a,b)=>b?((a/b)*100).toFixed(1)+"%":"n/a";
console.log(`ungated "owns nearby item" rule would fire on ${wouldFire} labelled hits`);
console.log(`   correct ${fireCorrect}  wrong ${fireWrong}   precision ${pct(fireCorrect,wouldFire)}`);
console.log(`gated (<=3% damage AND victim on facing side): fires on ${wouldFireGated}`);
console.log(`   correct ${gatedCorrect}  wrong ${gatedWrong}   precision ${pct(gatedCorrect,wouldFireGated)}`);
