// Profile what the grab-pairing branch gets wrong.
//
// `paired` carries 673 of the 714 real broken hits, so it is the highest
// leverage method in the resolver — and at 89.8% it is now also the least
// accurate meaningful one. precision-errors.json only records states and
// distances, which is enough to spot a pattern but not enough to go and
// look at a case. This records file, frame and the full candidate picture
// for every paired mis-attribution, so the failures can be inspected
// directly the way the "partner hits the held victim" one was.
//
// Usage: node scripts/profile-paired-errors.mjs <folder> [--limit N]
import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const root = process.argv[2] ?? "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 200;
const INVALID = 6;

function walk(dir){const o=[];for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())o.push(...walk(f));else if(e.name.toLowerCase().endsWith(".slp"))o.push(f);}return o;}

const errors = [];
for (const file of walk(root).slice(0, LIMIT)) {
  let g,s,frames; try{g=new SlippiGame(file);s=g.getSettings();if(!s?.players||s.players.length<3)continue;frames=g.getFrames();}catch{continue;}
  const idxs=s.players.map(p=>p.playerIndex);
  const cbi=new Map(s.players.map(p=>[p.playerIndex,p.characterId]));
  for (const k of Object.keys(frames).map(Number).sort((a,b)=>a-b)) {
    const f=frames[k], pv=frames[k-1]; if(!f?.players||!pv?.players) continue;
    if(!idxs.every(i=>f.players[i]?.post&&pv.players[i]?.post)) continue;
    for (const v of idxs) {
      const po=f.players[v].post, pp=pv.players[v].post;
      const dmg=calcDamageTaken(po,pp); if(!dmg) continue;
      const st=po.actionStateId; if(!(isDamaged(st)||isGrabbed(st)||isCommandGrabbed(st))) continue;
      const truth=po.lastHitBy; if(truth==null||!idxs.includes(truth)||truth===v) continue;
      const orig=po.lastHitBy; po.lastHitBy=INVALID;
      let got=null; try{got=resolveAttacker(f,v,idxs,cbi,frames,k);}finally{po.lastHitBy=orig;}
      if(!got||got.method!=="paired"||got.index===truth) continue;
      const d=(a,b)=>Math.hypot(a.positionX-b.positionX,a.positionY-b.positionY);
      errors.push({
        file: path.basename(file), frame: k,
        victim: `P${v}(${characters.getCharacterInfo(cbi.get(v))?.name})`, victimSt: st, dmg: Number(dmg.toFixed(2)),
        guess: `P${got.index}(${characters.getCharacterInfo(cbi.get(got.index))?.name}) st=${f.players[got.index].post.actionStateId} d=${d(f.players[got.index].post,po).toFixed(1)}`,
        truth: `P${truth}(${characters.getCharacterInfo(cbi.get(truth))?.name}) st=${f.players[truth].post.actionStateId} d=${d(f.players[truth].post,po).toFixed(1)}`,
      });
    }
  }
}
const byVictimSt={}, byTruthSt={};
errors.forEach(e=>{byVictimSt[e.victimSt]=(byVictimSt[e.victimSt]||0)+1;const t=e.truth.match(/st=(\d+)/)[1];byTruthSt[t]=(byTruthSt[t]||0)+1;});
console.log(`paired mis-attributions: ${errors.length}`);
console.log("victim states:", JSON.stringify(Object.entries(byVictimSt).sort((a,b)=>b[1]-a[1])));
console.log("true attacker states:", JSON.stringify(Object.entries(byTruthSt).sort((a,b)=>b[1]-a[1]).slice(0,10)));
console.log();
errors.slice(0,15).forEach(e=>console.log(`${e.file} f${e.frame} ${e.victim} st=${e.victimSt} dmg=${e.dmg}\n   guessed ${e.guess}\n   truth   ${e.truth}`));
fs.writeFileSync("paired-errors.json", JSON.stringify(errors,null,2),"utf8");
console.log(`\nwrote paired-errors.json (${errors.length})`);
