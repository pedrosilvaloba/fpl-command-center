import assert from "node:assert/strict";
import {permanent,remainingThisHalf} from "../lib/permanent";
const sample=(event:number,active_chip:string|null)=>({active_chip,entry_history:{event},
 picks:Array.from({length:15},(_,i)=>({element:event*100+i}))});
async function run(){
 const prior=sample(17,null),fh=sample(18,"freehit");
 const resolved=await permanent(18,fh,[],async gw=>{assert.equal(gw,17);return prior});
 assert.equal(resolved.gw,17);
 assert.deepEqual(resolved.week.picks,prior.picks);
 assert.equal(resolved.chips[0].name,"freehit");
 assert.equal((await permanent(18,sample(18,null),[{event:18,name:"freehit"}],async()=>prior)).gw,17);
 assert.equal((await permanent(18,sample(18,"wildcard"),[],async()=>prior)).gw,18);
 await assert.rejects(permanent(18,fh,[],async()=>{throw Error("offline")}));
 await assert.rejects(permanent(18,fh,[],async()=>fh));
 await assert.rejects(permanent(18,fh,[],async()=>({...prior,picks:[]})));
 assert.equal(remainingThisHalf("freehit",[18],19),0);
 assert.equal(remainingThisHalf("freehit",[19],20),0);
 assert.equal(remainingThisHalf("freehit",[18],20),1);
 assert.equal(remainingThisHalf("wildcard",[4],19),0);
 assert.equal(remainingThisHalf("3xc",[3,22],23),0);
 console.log("Permanent squad tests passed");
}
run().catch(e=>{console.error(e);process.exitCode=1});
