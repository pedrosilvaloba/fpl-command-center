import assert from "node:assert/strict";
import {test} from "node:test";
import {benchImpact} from "../lib/benchImpact";
import type {ScoredPlayer} from "../lib/recommend";
import {EMPTY_SQUAD_STATE} from "../lib/squadstate";
import {id} from "../lib/strategy26";
import {makePlan} from "../lib/transferplan";
import {consult,type Provider} from "../lib/askCoach";
import type {AskSnapshot} from "../lib/askSnapshot";
import type {analyse} from "../lib/askContext";

function setup(free=3,cash=.9,silva=5.5,vuskovic=5.9){
  const names:Record<number,string>={3:"Timber",4:"Ajayi",16:"Silva",17:"Vuskovic"};
  const prices:Record<number,number>={3:7,4:4.5,16:silva,17:vuskovic};
  const pool=[1,1,2,2,2,2,2,3,3,3,3,3,4,4,4,2,2].map((element_type,i)=>{
    const k=i+1;
    return {element:{id:k,element_type,team:k,web_name:names[k]??"P"+k,status:"a",
      minutes:1200,chance_of_playing_next_round:100,selected_by_percent:"10"},
      team:{id:k,short_name:"C"+k},priceM:prices[k]??6,pPlay:1,expectedPoints:20,
      expectedPointsNext:k===16?1:k===17?9:4,formNum:3,fixtureAvgDifficulty:3,
      expectedGoalsFor:1.5,cleanSheetProbability:.3,ceilingGI:1,floorGI:0,
      ownershipPct:10,individualExpectedGI:.4,modelTrust:1,expectedMinutesNext:85} as unknown as ScoredPlayer;
  });
  const squad=pool.slice(0,15);
  const owned=squad.map(p=>({elementId:id(p),priceM:p.priceM,sellingPriceM:id(p)===3?6.5:p.priceM,
    wasStarter:false,wasCaptain:false,wasViceCaptain:false}));
  const state={...EMPTY_SQUAD_STATE,available:true,fromEvent:17,bankM:cash,freeTransfers:free,owned,
    totalBudgetM:cash+owned.reduce((n,p)=>n+p.sellingPriceM,0)};
  const pricesById=new Map(owned.map(p=>[p.elementId,p.sellingPriceM]));
  const hold=makePlan("manter","Manter",squad,squad,state,pricesById,0,new Set(),new Set());
  const next=squad.map(p=>id(p)===3?pool[15]:id(p)===4?pool[16]:p);
  const plan=makePlan(free<2?"com-hit":"gratuitas","Trocas",next,squad,state,pricesById,0,new Set(),new Set());
  const run={event:19,steps:7,points:Object.fromEntries(pool.map(p=>[id(p),Array(7).fill(4) as number[]]))};
  run.points[16]=[8,1,6,1,1,1,1];
  run.points[4]=[4,6,4,4,4,4,4];
  return {plan,hold,state,run,pool};
}

test("a pergunta sobre Silva compara só Vuskovic, sem atribuir ao suplente os pontos do onze",async()=>{
  const {plan,hold,state,run,pool}=setup();
  const second={...pool[15],element:{...pool[15].element,id:18},team:{...pool[15].team,id:18}};
  const s:AskSnapshot={team:"1",event:19,previous:18,deadline:"2027-01-01T18:30:00Z",
    at:Date.parse("2027-01-01T12:00:00Z"),plan,hold,state,run,pool:[...pool,second],chip:null,calendar:[],elite:null,rivals:[]};
  const phases:string[]=[];
  const provider:Provider=async(phase,system,context)=>{
    phases.push(phase);
    if(phase==="intent"){
      assert.deepEqual((context as {identificados:number[]}).identificados,[16]);
      return {mode:"informar",focus:[16],buy:[],sell:[],keep:[],clarify:""};
    }
    assert.match(system,/impactoBanco/);
    const {opcoes}=(context as {factos:ReturnType<typeof analyse>["facts"]}).factos;
    const full=opcoes.find(o=>o.label==="Plano semanal")!;
    const alt=opcoes.find(o=>o.label==="Adiar Silva e manter Ajayi")!;
    assert.deepEqual(alt.trocasPorId,[[3,17]]);
    assert.deepEqual(alt.onze,full.onze);
    assert.equal(alt.capitao,full.capitao);
    assert.equal(alt.nextFT,3);
    assert.equal(alt.deltaComCapSemChip,full.deltaComCapSemChip);
    assert.equal(full.impactoBanco[0].alternative?.horizons[0].ganho,0);
    return {pick:alt.indice,headline:"Compra apenas Vuskovic",text:"Silva seria suplente.",
      counter:"Pode entrar por substituição.",watch:"Confirma os onzes.",follow:"Quem é o capitão?",refs:[]};
  };
  const {answer}=await consult(s,{question:"Estás a sugerir o Silva e depois ele fica no banco?",
    selected:[],thread:"abc",allowHit:false},[],provider);
  assert.deepEqual(phases,["intent","analyst","review"]);
  assert.deepEqual(answer.plans[answer.pick].moves,["Timber → Vuskovic"]);
});

test("mantém o onze e considera conservar Ajayi mesmo quando Silva aparece emparelhado com Timber",()=>{
  const {plan,hold,state,run}=setup();
  assert.equal(plan.moves.find(m=>id(m.in)===16)?.out.element.web_name,"Timber");
  assert.equal(plan.bankAfterM,.5);
  const before=JSON.stringify(plan);
  const rows=benchImpact(plan,hold,state,run);
  assert.deepEqual(rows.map(({id,player,projected,starts,alternative})=>({id,player,projected,starts,alternative})),[{id:16,player:"Silva",projected:true,starts:[20,22],
    alternative:{keepId:4,keep:"Ajayi",bank:1.5,freeNext:3,hit:0,horizons:[
      {jornadas:1,ganho:0},{jornadas:3,ganho:4},{jornadas:5,ganho:8},{jornadas:8,ganho:8}]}}]);
  assert.equal(JSON.stringify(plan),before);
});

test("entre duas opções válidas escolhe o melhor plantel, antes de comparar o saldo",()=>{
  const {plan,hold,state,run}=setup(3,2);
  run.points[3][1]=8;
  const alt=benchImpact(plan,hold,state,run)[0].alternative;
  assert.equal(alt?.keep,"Timber");
  assert.equal(benchImpact(plan,hold,state,run)[0].other?.[0].keep,"Ajayi");
  assert.equal(alt?.bank,.6);
  assert.equal(alt?.horizons.at(-1)?.ganho,4);
});

test("desconta o hit evitado uma vez e limita a acumulação de livres",()=>{
  for(const [free,freeNext,hit,now] of [[0,1,4,-4],[1,1,0,-4],[5,5,0,0]]){
    const {plan,hold,state,run}=setup(free);
    const alt=benchImpact(plan,hold,state,run)[0].alternative;
    assert.equal(alt?.hit,hit);
    assert.equal(alt?.freeNext,freeNext);
    assert.equal(alt?.horizons[0].ganho,now);
    assert.equal(alt?.horizons.at(-1)?.ganho,8+now);
  }
});

test("exclui as alternativas que ultrapassam o orçamento ou o limite por clube",()=>{
  const costly=setup(3,.9,4,7.7);
  assert.equal(benchImpact(costly.plan,costly.hold,costly.state,costly.run)[0].alternative,null);
  const {plan,hold,state,run}=setup();
  for(const p of [...plan.squad,...hold.squad])if([4,8,9,17].includes(id(p)))p.team.id=4;
  assert.equal(benchImpact(plan,hold,state,run)[0].alternative,null);
});

test("não atribui pontos de futuro sem calendário íntegro nem confunde chips com o banco normal",()=>{
  const {plan,hold,state,run}=setup();
  for(const chip of ["bboost","freehit","wildcard","3xc"])assert.deepEqual(benchImpact(plan,hold,state,run,chip),[]);
  run.points[16][1]=NaN;
  for(const calendar of [run,undefined]){
    const row=benchImpact(plan,hold,state,calendar)[0];
    assert.equal(row.projected,false);
    assert.deepEqual(row.starts,[]);
    assert.deepEqual(row.alternative?.horizons,[{jornadas:1,ganho:0}]);
  }
  assert.deepEqual(benchImpact(hold,hold,state,run),[]);
  assert.deepEqual(benchImpact({...plan,bankAfterM:1},hold,state,run),[]);
  state.owned[3].sellingPriceM=NaN;
  assert.deepEqual(benchImpact(plan,hold,state,run),[]);
});

test("no seguimento, só Vuskovic permite escolher Timber sem obrigar à segunda transferência",async()=>{
 const {plan,hold,state,run,pool}=setup();
 const s:AskSnapshot={team:"1",event:19,previous:18,deadline:"2027-01-01T18:30:00Z",
   at:Date.parse("2027-01-01T12:00:00Z"),plan,hold,state,run,pool,chip:null,calendar:[],elite:null,rivals:[]};
 const provider:Provider=async(phase,system,context)=>{
   if(phase==="intent")return {mode:"transferir",focus:[17],buy:[17],sell:[4],keep:[],clarify:""};
   const {factos,umaUnicaTroca} = context as {factos:ReturnType<typeof analyse>["facts"],umaUnicaTroca:{opcoesValidadas:{livresDepois:number}[]}};
   assert.ok(factos.opcoes.every(o=>o.trocasPorId.length<=1));
   const one=factos.opcoes.find(o=>o.trocasPorId.some(([a,b])=>a===3&&b===17))!;
   assert.equal(one.nextFT,3);
   assert.ok(umaUnicaTroca.opcoesValidadas.length);
   assert.ok(umaUnicaTroca.opcoesValidadas.every(o=>o.livresDepois===3));
   assert.match(system,/UMA ÚNICA troca/);
   return {pick:one.indice,headline:"Três livres",text:"Apenas Timber por Vuskovic.",
     counter:"Risco de rotação.",watch:"Confirma os onzes.",follow:"E o capitão?",refs:[]};
 };
 const {answer}=await consult(s,{question:"E se fizer só a troca para Vuskovic, quantas transferências livres fico a ter na próxima jornada?",
   selected:[],thread:"abc",allowHit:false},[{focus:[16],buy:[],sell:[],keep:[],moves:[],pairs:[[3,17]],
     answer:"Adia Silva.",question:"E se esperar?"}],provider);
 assert.equal(answer.reviewed,true);
 assert.deepEqual(answer.plans[answer.pick].moves,["Timber → Vuskovic"]);
});
