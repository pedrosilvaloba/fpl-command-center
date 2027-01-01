import assert from "node:assert/strict";
import {test} from "node:test";
import {corroborated,initiative,landscape,leagueOptions,projectRunIn} from "../lib/liveStrategy";
import {readLiveJudge,validStrategy,type BlindReport} from "../lib/duelLive";
import {leagueLens} from "../lib/leagueLens";
import {makePlan,planTransfers,type TransferPlan} from "../lib/transferplan";
import {reusablePlanner} from "../lib/planningCache";
import {EMPTY_SQUAD_STATE} from "../lib/squadstate";
import type {ScoredPlayer} from "../lib/recommend";
import {snapshotId,type AskSnapshot} from "../lib/askSnapshot";
import {analyse} from "../lib/askContext";
import {DEFAULT_TEAM_ID} from "../lib/constants";
import {id} from "../lib/strategy26";
import type {FixtureExpectation} from "../lib/matchmodel";

const pool=[1,1,2,2,2,2,2,3,3,3,3,3,4,4,4,2].map((element_type,n)=>({
  element:{id:n+1,element_type,team:n+1,web_name:"Jogador"+n,first_name:"Nome",second_name:"Apelido"+n,
    status:"a",chance_of_playing_next_round:100,minutes:1200,selected_by_percent:"11"},
  team:{id:n+1,short_name:"C"+n},priceM:6,pPlay:1,expectedPoints:20,expectedPointsNext:4,
  formNum:3,fixtureAvgDifficulty:3,expectedGoalsFor:1.5,cleanSheetProbability:.3,ceilingGI:1,floorGI:0,
  ownershipPct:10,individualExpectedGI:.4,modelTrust:1,expectedMinutesNext:85
}) as unknown as ScoredPlayer);
const members=pool.slice(0,15);
const state={...EMPTY_SQUAD_STATE,available:true,entryName:"Confidencial",fromEvent:17,squadValueM:90,
  totalBudgetM:90,bankM:0,freeTransfers:2,
  owned:members.map(p=>({elementId:id(p),priceM:6,sellingPriceM:6,wasStarter:false,wasCaptain:false,wasViceCaptain:false}))};
const make=(ps:ScoredPlayer[])=>makePlan(ps===members?"manter":"gratuitas","Teste",ps,members,state,
  new Map(members.map(p=>[id(p),6])),0,new Set(),new Set());
const hold=make(members);
const move=make(members.map(p=>id(p)===3?pool[15]:p));
const run={event:19,steps:7,points:Object.fromEntries(pool.map(p=>[id(p),Array(7).fill(4) as number[]]))};
const me={rank:2,totalPoints:101,isMe:true,xi:hold.xi.map(id),captainId:id(hold.captain!)};
const rival={...me,rank:1,isMe:false,totalPoints:106};
const source:AskSnapshot={team:String(DEFAULT_TEAM_ID),event:19,previous:18,deadline:"2027-01-01T18:30:00Z",
  at:Date.parse("2027-01-01T16:00:00Z"),pool,state,hold,plan:move,chip:null,calendar:[],elite:null,rivals:[me,rival],run};

test("refaz o onze e o capitão, desconta o hit uma única vez e limita o Free Hit à primeira jornada",()=>{
  const future=structuredClone(run);
  future.points[16]=[0,6,6,6,6,6,6];
  const compare=landscape(hold,future,null);
  const after=compare({...move,hitCost:4});
  assert.deepEqual(after.horizontes.map(x=>x.jornadas),[1,3,5,8]);
  // The blank is covered by the bench, the +2 upgrade is captained six times.
  assert.deepEqual(after.horizontes.map(x=>x.ganho),[-4,0,8,20]);
  assert.equal(compare(move,"freehit").horizontes.length,1);
  assert.equal(compare(move,"3xc").extraChipAgora,4);
  assert.equal(compare(move,"bboost").extraChipAgora,16);
  assert.equal(landscape(hold,undefined,null)(move).horizontes.length,1);
  delete future.points[16];
  assert.equal(landscape(hold,future,null)(move).horizontes.length,1);
});
test("calendário termina na J38, respeita duplas e brancas e não propaga uma ausência pontual",()=>{
  const fixture=(event:number)=>({event,expectedGoalsFor:1.5,cleanSheetProbability:.35} as FixtureExpectation);
  const fx=new Map(pool.map(p=>[p.team.id,[fixture(36),fixture(38),fixture(38)]]));
  const data=projectRunIn(pool,36,fx);
  assert.deepEqual(data.points[1],[0,8]);
  assert.equal(projectRunIn(pool,38,fx).steps,0);
  assert.deepEqual(landscape(hold,data,null)(move).horizontes.map(x=>x.jornadas),[1,3]);
  assert.deepEqual(landscape(hold,run,null)({...move,xi:move.xi.map(p=>({...p,expectedPointsNext:3}))})
    .horizontes.map(x=>x.ganho),[-11,-11,-11,-11]);
});
test("notícias individuais exigem interpretação, fonte independente, data e sentido coerentes",()=>{
  const t=source.at;
  const s={xi:false,source:"FFScout"};
  const news={id:3,ref:1,estado:"Possível baixa",fonte:"BBC",data:new Date(t).toISOString()};
  const read={player:3,ref:1,direction:"menos" as const};
  const check=(a=news)=>corroborated(3,-.4,[s],false,[a],[read],t);
  assert.equal(check(),"FFScout + BBC");
  assert.equal(check({...news,fonte:"Fantasy Football Scout"}),"");
  assert.equal(check({...news,id:4}),"");
  assert.equal(check({...news,estado:"Possível regresso"}),"");
  assert.equal(check({...news,data:new Date(t+1).toISOString()}),"");
  assert.equal(check({...news,data:new Date(t-36*3600000).toISOString()}),"");
  assert.equal(corroborated(3,-.4,[s],false,[news],[],t),"");
  assert.equal(corroborated(3,-.4,[s,s],false,[],[],t),"");
  assert.equal(corroborated(3,-.4,[s,{...s,source:"RotoWire"}],true,[],[],t),"");
  assert.ok(corroborated(3,-.4,[s,{...s,source:"RotoWire"}],false,[],[],t));
  const memo={minutes:[read],refs:[1],league:"Proteger",roadmap:"Esperar pela dupla"} as BlindReport;
  assert.ok(validStrategy(memo,[news]));
  assert.equal(validStrategy(memo,[{...news,id:4}]),false);
  assert.equal(validStrategy({...memo,refs:[]},[news]),false);
});
test("iniciativa do analista em decisões próximas, sem ultrapassar os limites de chip, penalização ou perda",()=>{
  const compare=landscape(hold,run,null);
  const a=compare(hold),b=compare(move);
  assert.match(initiative(a,b,hold,move,[],true),/preserva/);
  assert.equal(initiative(a,b,hold,move,[],false),"");
  assert.equal(initiative(a,b,{...hold,hitCost:4},move,[],true),"");
  assert.equal(initiative({...a,horizontes:a.horizontes.map(x=>({...x,ganho:-2}))},b,hold,move,[],true),"");
  assert.equal(initiative(b,a,move,hold,[],true),"");
  assert.equal(readLiveJudge({side:"A",reason:"forma",counterargument:"minutos"}),null);
  assert.ok(readLiveJudge({side:"B",reason:"forma",counterargument:"minutos",margem:"curta"}));
  const tied={...hold,captain:hold.viceCaptain,viceCaptain:hold.captain} as TransferPlan;
  assert.equal(initiative(compare(tied),a,tied,hold,[],true),"");
  const chase=landscape(hold,run,leagueLens([me,rival],37));
  assert.match(initiative(chase(tied),chase(hold),tied,hold,[],true),/rivais/);
  assert.match(initiative(compare(tied),a,tied,hold,[{id:id(tied.captain!),delta:.4,source:"fonte"}],true),/minutos/);
});
test("a conversa respeita a reversão do Free Hit e invalida o contexto com alterações na liga e no calendário",()=>{
  const fh={...rival,temporary:true,xi:Array.from({length:11},(_,i)=>200+i),captainId:204,projectionXi:rival.xi};
  const s={...source,rivals:[me,fh]};
  const {facts,plans}=analyse(s,{mode:"estrategia",buy:[],sell:[],focus:[],keep:[],clarify:""},false);
  assert.equal(facts.aposFreeHit,true);
  assert.equal(facts.ligaPrivada?.gap,5);
  assert.equal(facts.ligaPrivada?.captainSample,0);
  assert.equal(facts.escolhasPublicas.capLiga,0);
  assert.equal(plans[0].estrategia.horizontes.at(-1)?.jornadas,8);
  assert.ok(!JSON.stringify(facts).includes("Confidencial"));
  assert.notEqual(snapshotId(s),snapshotId({...s,rivals:[me,{...fh,totalPoints:109}]}));
  assert.notEqual(snapshotId(s),snapshotId({...s,run:undefined}));
});
test("uma pergunta sobre recuperação na liga gera alternativas reais sem um pedido de compra",()=>{
  const rivals=[{...me,rank:3},rival,{...rival,rank:2,totalPoints:104}];
  const better=pool.map(p=>id(p)===16?{...p,expectedPointsNext:6,expectedPoints:28}:p);
  const lab={pool:better,event:19,hold,state,tilt:0,consensus:{}};
  assert.deepEqual(leagueOptions(null,lab),[]);
  const lens=leagueLens(rivals,19);
  const options=leagueOptions(lens,lab);
  assert.ok(options.some(p=>!p.moves.length&&id(p.captain!)!==id(hold.captain!)));
  assert.ok(options.some(p=>p.moves.length===1&&id(p.moves[0].in)===16&&!p.hitCost));
  assert.ok(leagueOptions(lens,{...lab,state:{...state,freeTransfers:0}}).every(p=>!p.moves.length));
  const {plans}=analyse({...source,plan:hold,pool:better,rivals},
    {mode:"estrategia",buy:[],sell:[],focus:[],keep:[],clarify:""},false);
  assert.ok(plans.some(p=>p.label==="Diferencial da liga"&&p.moves.length===1));
});
test("o planeador reutiliza só entradas idênticas antes do fecho e devolve cópias independentes",()=>{
  let calls=0;
  const cache=reusablePlanner(()=>{calls++;return {available:true,hold:structuredClone(hold)} as ReturnType<typeof planTransfers>});
  const end=Date.now()+60000;
  cache(end,pool,state,{}).hold!.bankAfterM=99;
  assert.notEqual(cache(end,pool,state,{}).hold!.bankAfterM,99);
  assert.equal(calls,1);
  cache(end,pool,{...state,bankM:1},{});
  cache(end,pool,{...state,bankM:1},{beta:.1});
  cache(end,[{...pool[0],expectedPointsNext:9},...pool.slice(1)],{...state,bankM:1},{beta:.1});
  cache(0,pool,state,{});
  cache(0,pool,state,{});
  assert.equal(calls,6);
});
