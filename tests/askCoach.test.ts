import assert from "node:assert/strict";
import {consult,parseAdvice,parseIntent,type Provider} from "../lib/askCoach";
import {type AskSnapshot,readySource,snapshotId,cleanSource} from "../lib/askSnapshot";
import {analyse,type Intent} from "../lib/askContext";
import {validCode,hash} from "../lib/askSession";
import {DEFAULT_TEAM_ID} from "../lib/constants";
import type {ScoredPlayer} from "../lib/recommend";
import {EMPTY_SQUAD_STATE} from "../lib/squadstate";
import {makePlan} from "../lib/transferplan";
import {Busy,Temporary} from "../lib/askProvider";

const names=["Rui","Miguel","Timber","Afonso","Nuno","Silva","Andrade","Rogers","Neto","José","Fernando","Rodrigo","Erling","Pedro","Ronaldo","Mateus","Ødegaard","Isak","Silva"];
const pool=[1,1,2,2,2,2,2,3,3,3,3,3,4,4,4,2,3,4,4].map((element_type,j)=>({
  element:{id:j+1,element_type,team:j+1,web_name:names[j],first_name:"Z"+j,second_name:names[j],status:"a",
   chance_of_playing_next_round:100,minutes:1200,selected_by_percent:"11"},
  team:{id:j+1,short_name:"C"+j},priceM:6,pPlay:1,expectedPoints:j>14?27:19,expectedPointsNext:j>14?6:4,
  formNum:3,fixtureAvgDifficulty:3,expectedGoalsFor:1.5,cleanSheetProbability:.3,ceilingGI:1,floorGI:0,
  ownershipPct:10,individualExpectedGI:.4,modelTrust:1,expectedMinutesNext:85
}) as unknown as ScoredPlayer);
const members=pool.slice(0,15);
const state={...EMPTY_SQUAD_STATE,available:true,entryName:"Private",fromEvent:17,squadValueM:90,totalBudgetM:90,bankM:0,freeTransfers:2,
 owned:members.map(p=>({elementId:p.element.id,priceM:6,sellingPriceM:6,wasStarter:false,wasCaptain:false,wasViceCaptain:false}))};
const hold=makePlan("manter","Manter",members,members,state,new Map(),0,new Set(),new Set());
const source:AskSnapshot={team:String(DEFAULT_TEAM_ID),event:19,previous:18,deadline:"2027-01-01T18:30:00Z",
 at:Date.parse("2027-01-01T16:00:00Z"),pool,state,hold,plan:hold,chip:null,calendar:[],elite:null,rivals:[]};
const req={thread:"abc",question:"Quero meter Odegaard, o que achas?",selected:[],allowHit:false};
const verdict={pick:1,headline:"Sim. Troca direta.",text:"Melhora o onze.",counter:"Amostra de minutos curta.",watch:"Confirma a convocatória.",follow:"E se sair o Rogers?",refs:[]};
const intent:Intent={mode:"transferir",buy:[17],sell:[],keep:[],focus:[17],clarify:""};
const run=async()=>{
 assert.equal(validCode("ABCD-1234-EFGH-5678",hash("ABCD1234EFGH5678")),true);
 assert.equal(validCode("ABCD-1234-efgh-5670",hash("ABCD1234EFGH5678")),false);
 assert.equal(validCode("",""),false);
 assert.ok(readySource(source,source.at+1000));
 assert.ok(!readySource(source,source.at+50*60000));
 assert.ok(!readySource(source,Date.parse(source.deadline)));
 assert.ok(!readySource({...source,team:"other"},source.at));
 assert.ok(!readySource({...source,state:{...state,owned:state.owned.slice(1)}},source.at));
 assert.equal(cleanSource(source).state.entryName,null);
 assert.notEqual(snapshotId(source),snapshotId({...source,state:{...state,bankM:1}}));
 assert.equal(parseIntent(intent,new Set([5])),null);
 assert.equal(parseAdvice(verdict,[-1,0],1),null);
 assert.equal(parseAdvice({...verdict,refs:[2]},[1],1),null);
 assert.equal(parseAdvice({...verdict,watch:"https://bad.example"},[1],0),null);
 const phases:string[]=[];
 const answer:Provider=async(phase,_system,data)=>{
  phases.push(phase);
  assert.ok(!JSON.stringify(data).includes("Private"));
  return phase==="intent"?intent:verdict;
 };
 const ambiguous=await consult(source,{...req,question:"Quero meter Silva"},[],answer);
 assert.equal(ambiguous.answer.options.length,2);
 assert.equal(phases.length,0);
 const start=await consult(source,req,[],answer);
 assert.deepEqual(phases,["intent","analyst","review"]);
 assert.equal(start.answer.reviewed,true);
 assert.ok(start.answer.plans[1].moves.some(m=>m.endsWith("Ødegaard")));
 assert.ok(start.answer.plans[1].xi.length===11&&start.answer.plans[1].bench.length===4);
 assert.equal(start.answer.plans[1].hit,0);
 const recovered:string[]=[];
 const reliable=await consult(source,req,[],async phase=>{
    recovered.push(phase);
    if(phase==="intent")return intent;
    if(recovered.length===2)throw new Temporary("rede");
    return {...verdict,headline:"Plano 1"};
 });
 assert.equal(reliable.answer.reviewed,true);
 assert.equal(reliable.answer.headline,reliable.answer.plans[1].label);
 assert.deepEqual(recovered,["intent","analyst","analyst","review"]);
 const attempts:string[]=[];
 const conflicting=await consult(source,req,[],async phase=>{
   attempts.push(phase);
   if(phase==="intent")return intent;
   if(phase==="analyst")return verdict;
   return {...verdict,headline:"Sim, mas com três trocas.",text:"Bom jogador. Eu esperaria, salvo vontade de fazer mais trocas."};
 });
 assert.deepEqual(attempts,["intent","analyst","review","review"]);
 assert.equal(conflicting.answer.reviewed,false);
 assert.equal(conflicting.answer.text,verdict.text);
 let calls=0;
 await assert.rejects(consult(source,req,[],async()=>{calls++;throw new Busy()}),Busy);
 assert.equal(calls,1);
 calls=0;
 await assert.rejects(consult(source,req,[],async phase=>{
   calls++;return phase==="intent"?intent:{...verdict,refs:[99]};
 },false),/inválida/);
 assert.equal(calls,2);
 const second=await consult(source,{...req,question:"E se sair o Rogers?"},[start.turn!],async phase=>{
   if(phase==="intent")return {...intent,focus:[8,17],sell:[8]};
   if(phase==="review")throw Error("interrupção");
   return verdict;
 });
 assert.equal(second.answer.reviewed,false);
 assert.deepEqual(second.answer.plans[1].moves,["Rogers → Ødegaard"]);
 assert.deepEqual(second.turn?.pairs,[[8,17]]);
 const follow=await consult(source,{...req,question:"E se eu o mantiver?"},[second.turn!],async (phase,_s,ctx)=>{
   if(phase==="intent"){
     const refs=(ctx as {referencias:{id:number}[]}).referencias;
     assert.ok(refs.some(p=>p.id===8)&&refs.some(p=>p.id===17));
     return {...intent,focus:[17,8],keep:[8]};
   }
   return verdict;
 });
 assert.ok(follow.answer.plans.every(p=>!p.moves.some(m=>m.startsWith("Rogers"))));
 const undecided=await consult(source,{...req,question:"Isak e Odegaard?"},[],async()=>({...intent,mode:"esclarecer",clarify:"Juntos ou separados?"}));
 assert.ok(undecided.turn?.focus.includes(17)&&undecided.turn?.focus.includes(18));
 assert.equal(undecided.answer.options.length,0);
 const together=await consult(source,{...req,question:"Os dois juntos."},[undecided.turn!],async phase=>
   phase==="intent"?{...intent,focus:[17,18],buy:[17,18]}:verdict);
 assert.equal(together.answer.plans[1].moves.length,2);
 const noFH=analyse(source,{...intent,focus:[18],buy:[],sell:[18]},false);
 assert.ok(noFH.notes[0].includes("permanente"));
 assert.ok(noFH.plans.every(p=>!p.moves.length));
 const held=analyse(source,{...intent,keep:[8]},false);
 assert.ok(held.plans.slice(1).every(p=>![...p.moves].some(m=>m.startsWith("Rogers"))));
 const sameXI={...hold,xi:[...hold.xi].reverse()};
 const reordered=analyse({...source,plan:sameXI},intent,false);
 assert.equal(reordered.plans.filter(p=>p.moves.length===0).length,1);
 const sold=analyse(source,{...intent,sell:[8]},false);
 const soldPlan=sold.facts.opcoes.find(o=>o.moves.some(m=>m.startsWith("Rogers")))!;
 assert.ok(soldPlan);
 const weekly=makePlan("gratuitas","Semanal",pool.filter(p=>[...soldPlan.onze,...soldPlan.banco].includes(p.element.id)),members,state,new Map(),0,new Set(),new Set());
 const protectedTeam=analyse({...source,plan:weekly},{...intent,keep:[8]},false);
 assert.ok(protectedTeam.plans.every(p=>!p.moves.some(m=>m.startsWith("Rogers"))));
 const compare=analyse(source,{...intent,mode:"comparar",buy:[16,17],focus:[16,17]},false);
 assert.ok(compare.plans.some(p=>p.moves.length===1&&p.moves[0].endsWith("Mateus")));
 assert.ok(compare.plans.some(p=>p.moves.length===1&&p.moves[0].endsWith("Ødegaard")));
 console.log("Coach chat: session, source freshness, blind spots, real solver, conversation and peer review passed");
};
run().catch(e=>{console.error(e);process.exitCode=1;});
