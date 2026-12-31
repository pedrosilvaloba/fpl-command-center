import {pickBestXI,orderBench,isValidSquad,type ScoredPlayer as P} from "./recommend";
import type {LastSeasonTable} from "./lastseason";
import type {FplFixture} from "./types";
import type {EventProjection} from "./chipschedule";
export const id=(p:P)=>p.element.id;
const bound=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
export const rnd=(n:number)=>Math.round(n*100)/100;
export const total=(a:P[],f:(p:P)=>number)=>a.reduce((n,p)=>n+f(p),0);
export const xp=(p:P)=>p.expectedPointsNext;
export const min=(p:P)=>p.expectedMinutesNext??90*p.pPlay;
export const expiry=(g:number)=>g<=19?19:38;
export function refine(p:P,g:number,history:number[],table:LastSeasonTable,fixtures:FplFixture[],factor=1):P{
 const e=p.element,prior=table.get(id(p)),pos=e.element_type;
 if(!p.pPlay||e.chance_of_playing_next_round===0||["i","s","u"].includes(e.status)&&!e.chance_of_playing_next_round)return p;
 const recent=history.slice(-5).map(x=>bound(x,0,90));
 const games=fixtures.filter(f=>f.event===g&&(f.team_h===p.team.id||f.team_a===p.team.id));
 if(!games.length||games.length>1||!recent.length)return {...p,pStart:Math.min(p.pStart??p.pPlay,p.pPlay),pPlay60:Math.min(p.pPlay60??p.pPlay,p.pPlay)};
 const congested=fixtures.some(f=>f.event!==g&&(f.team_h===p.team.id||f.team_a===p.team.id)&&f.kickoff_time&&games[0].kickoff_time&&Math.abs(Date.parse(f.kickoff_time)-Date.parse(games[0].kickoff_time))<80*3600000);
 const last=recent.reduce((n,x,i)=>n+x*(i+1),0)/Math.max(1,recent.length*(recent.length+1)/2);
 const opening=prior?bound(prior.minutes/38,35,86):bound(45+(p.priceM-5)*6,25,78);
 const evidence=Math.min(1,recent.length/4);
 const availability=(e.chance_of_playing_next_round??100)/100;
 const target=(last*evidence+opening*(1-evidence))*availability;
 const weight=recent.every(x=>!x)&&recent.length>=4?.8:.42;
 const m=bound(((1-weight)*min(p)+weight*target)*(congested&&last<76?.94:1),0,90*availability);
 const skill=prior?prior.xg90*([0,10,6,5,4][pos])+3*prior.xa90+prior.bonus90:0;
 const priorPts=bound(1.7+.47*(p.priceM-[0,4,4,4.5,4.5][pos])+.38*skill+(pos<=2?.65:0),1,8.5)*bound(m/75,.1,1.1);
 const w=bound((g-1)/8,0,1)*.84+.16;
 const scale=bound((m+15)/(min(p)+15),.53,1.36);
 const next=rnd(Math.max(0,(xp(p)*scale*w+priorPts*(1-w))*factor));
 const window=Math.min(5,39-g);
 const forecast=rnd(Math.max(0,(p.expectedPoints*(.55+.45*scale)*w+priorPts*window*(1-w))*factor));
 const play=bound((1-weight)*p.pPlay+weight*Math.min(1,m/60),m/90,availability);
 return {...p,expectedPointsNext:next,expectedPoints:forecast,score:forecast,expectedMinutesNext:rnd(m),
 pStart:Math.min(play,p.pStart??play,m/45),pPlay:play,pPlay60:bound(.64*(p.pPlay60??p.pPlay)+.36*bound((m-10)/70,0,1),0,Math.min(play,m/60))};
}
export function arm(p:P,tilt=0,consensus=0){
 const e=p.element,role=e.penalties_order===1?.26:e.corners_and_indirect_freekicks_order===1?.09:0;
 const sd=bound(p.risk?.sdIfPlays??2.5,1.4,6);
 const attack=Math.max(0,Number(e.expected_goals_per_90)||0);
 const lambda=bound((attack*e.minutes+270*([0,0,.065,.185,.34][e.element_type]??0))/(e.minutes+270)*min(p)/90*bound((p.goalEnvironmentNext??p.expectedGoalsFor)/1.45,.65,1.55),0,2);
 const multi=1-(1+lambda)*Math.exp(-lambda);
 const haul=p.pPlay/(1+Math.exp(1.7*(9.5-xp(p)/Math.max(.35,p.pPlay))/sd));
 const reliability=bound(min(p)/78,0,1);
 const value=xp(p)*(.74+.26*reliability)+role+multi*1.6+haul*(1.6+tilt)+
   bound(consensus/100,0,1)*(.55-.28*tilt);
 return {value:rnd(value),multi:rnd(multi),haul:rnd(haul)};
}
export function leaders(xi:P[],tilt=0,consensus:Record<string,number>={}){
 const captains=xi.filter(p=>p.pPlay>0&&p.element.chance_of_playing_next_round!==0).sort((a,b)=>arm(b,tilt,consensus[id(b)]).value-arm(a,tilt,consensus[id(a)]).value);
 const safe=captains.filter(p=>min(p)>=60&&p.pPlay>=.7);
 const list=safe.length>=2?safe:captains;
 return list.map(c=>({captain:c,vice:list.filter(v=>v!==c).sort((a,b)=>arm(b).value*b.pPlay-arm(a).value*a.pPlay)[0]})).filter(x=>x.vice);
}
export function formation(squad:P[],style=0,force=0){
 const modified=squad.map(p=>({...p,expectedPointsNext:xp(p)+(style===1?.018*min(p):style===2?arm(p,1).haul*4+Math.min(1,p.formNum*.1):0)+(id(p)===force?100:0)}));
 const set=new Set(pickBestXI(modified).map(id));
 const xi=squad.filter(p=>set.has(id(p))),bench=orderBench(squad.filter(p=>!set.has(id(p))));
 return {xi,bench};
}
export function singles(pool:P[],owned:P[],bank:number,price:(p:P)=>number,bonus:(p:P)=>number=()=>0){
 const ids=new Set(owned.map(id));
 const now=total(pickBestXI(owned),xp);
 const changes:{a:P[];value:number;gain:number;out:P;incoming:P}[]=[];
 for(const pos of [1,2,3,4]){
 const candidates=pool.filter(x=>x.element.element_type===pos&&!ids.has(id(x))&&x.pPlay>=.65&&min(x)>=52&&x.element.chance_of_playing_next_round!==0)
 .sort((a,b)=>b.expectedPoints-a.expectedPoints+bonus(b)-bonus(a)).slice(0,35);
 for(const out of owned.filter(x=>x.element.element_type===pos))for(const incoming of candidates){
 if(Math.round(incoming.priceM*10)>Math.round((bank+price(out))*10))continue;
 const a=owned.map(p=>p===out?incoming:p);
 if(!isValidSquad(a,1000))continue;
 const gain=total(pickBestXI(a),xp)-now;
 const value=.55*(incoming.expectedPoints-out.expectedPoints)+1.4*gain+bonus(incoming);
 if(value>0&&gain>=-.35)changes.push({a,value,gain,out,incoming});
 }}
 const picked:typeof changes=[];
 for(const list of [changes.slice().sort((a,b)=>b.value-a.value),changes.slice().sort((a,b)=>b.gain-a.gain),changes.slice().sort((a,b)=>arm(b.incoming).value-arm(a.incoming).value)]){
 const best=list.find(c=>!picked.some(x=>x.incoming===c.incoming));
 if(best)picked.push(best);
 }
 return picked;
}
export function wcSafe(event:number,bankM:number,gain:number,moves:number,missing:number){
 return bankM>=0&&bankM<=Math.max(4,missing)&&moves>=3&&gain>=(event<=4?22:event<=8?14:8)&&
 (event>4||missing>=4||gain>30&&moves<=7);
}
export function schedule(g:number,available:string[],projections:EventProjection[],wildcard=false){
 const end=expiry(g),weeks=projections.filter(x=>x.event>=g&&x.event<=end);
 const result:{chip:string;event:number;score:number}[]=[];
 const utility=(chip:string,p:EventProjection)=>chip==="3xc"?p.tripleCaptain:chip==="bboost"?p.benchBoost:
 chip==="freehit"?p.blanking*4+(p.maxFixtures>1?4:0)+Math.max(0,5-p.benchBoost)*.2:chip==="wildcard"?
 (p.event===g?(wildcard?8:0):Math.max(0,2*p.blanking+(6-p.benchBoost)*.5)):0;
 // Assign each slot at most once by dynamic programming over the remaining chips.
 const cache=new Map<string,{sum:number;rows:typeof result}>();
 function solve(i:number,mask:number):{sum:number;rows:typeof result}{
 if(i>=weeks.length||!mask)return {sum:0,rows:[]};
 const key=i+":"+mask,old=cache.get(key);if(old)return old;
 let best=solve(i+1,mask);
 for(const [j,chip] of available.entries()){
 if(!(mask&(1<<j)))continue;
 const score=utility(chip,weeks[i]),rest=solve(i+1,mask^(1<<j));
 if(score+rest.sum>best.sum||(score+rest.sum===best.sum&&rest.rows.length+1>best.rows.length))best={sum:score+rest.sum,rows:[{chip,event:weeks[i].event,score:rnd(score)},...rest.rows]};
 }
 cache.set(key,best);return best;
 }
 return solve(0,(1<<available.length)-1).rows;
}
