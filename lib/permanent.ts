type Picks={active_chip?:string|null;entry_history:{event:number};picks:{element:number}[]};
type Chip={name:string;event:number};

export async function permanent<T extends Picks>(last:number,latest:T,history:Chip[],fetchWeek:(gw:number)=>Promise<T>){
  let gw=last,week=latest;
  const chips=history.slice();
  while(gw>0){
    if(week.entry_history?.event!==gw)throw Error("Jornada incorreta");
    const chip=week.active_chip?.toLowerCase();
    if(chip&&!chips.some(c=>c.event===gw&&c.name.toLowerCase()===chip))chips.push({event:gw,name:chip});
    if(!chips.some(c=>c.event===gw&&c.name.toLowerCase()==="freehit")){
      if(week.active_chip===undefined&&!chips.some(c=>c.event===gw))throw Error("Chip desconhecido");
      const ids=week.picks.map(p=>p.element);
      if(ids.length!==15||new Set(ids).size!==15||ids.some(x=>!Number.isInteger(x)||x<=0))throw Error("Plantel inválido");
      return {gw,week,chips};
    }
    if(--gw>0)week=await fetchWeek(gw);
  }
  throw Error("Sem plantel permanente");
}

export function remainingThisHalf(name:string,used:number[],next:number){
  if(name==="freehit"&&used.includes(next-1))return 0;
  return Number(!used.some(gw=>gw<next&&(gw<=19)===(next<=19)));
}
