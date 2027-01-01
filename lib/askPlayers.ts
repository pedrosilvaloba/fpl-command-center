/** Shared by the chat and its server. Matching uses the supplied FPL pool only. */
export type AskPlayer={id:number;name:string;full:string;club:string;pos:number;price:number;owned:boolean};

const fold=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
  .replace(/[ø]/g,"o").replace(/[ł]/g,"l").replace(/[đð]/g,"d").replace(/ı/g,"i")
  .replace(/æ/g,"ae").replace(/œ/g,"oe").replace(/ß/g,"ss").replace(/þ/g,"th")
  .replace(/['’‘ʼ`]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const words=(s:string)=>fold(s).split(" ").filter(Boolean);
const common=new Set(("a as e o os ou ao aos de da do das dos di del la le du van von em no na nos nas para por com sem se um uma " +
  "que como qual quem quando mais menos tem fica sai joga sim nao ele ela este essa esse meu minha eu tu pelo pela " +
  "boa bom bem mal capitao banco titular equipa liga pontos ponto custo preco troca medio defesas defesa avancado " +
  "jogo jogos semana esta proxima jornada forma alto baixo livre livres casa fora saldo falta faltas canto " +
  "ja foi faz sao ser mau mas teu tua ter vou vem dar vai ver diz mim " +
  "new sub top is in on and or the for to at will can may all best from of out vs gk fpl gw ft").split(" "));
const particles=new Set("de da do das dos di del la le du van von der den el al bin".split(" "));
const clubs=[
  "ars arsenal","avl aston villa|villa","bou bournemouth","bre brentford","bha brighton|brighton and hove albion",
  "bur burnley","che chelsea","cry crystal palace|palace","eve everton","ful fulham","hul hull city|hull",
  "ips ipswich town|ipswich","lee leeds united|leeds","lei leicester city|leicester","liv liverpool",
  "mci manchester city|man city|city","mun manchester united|manchester utd|man utd|man united|united",
  "new newcastle united|newcastle","nfo nottingham forest|forest","sou southampton","sun sunderland",
  "tot tottenham hotspur|tottenham|spurs","whu west ham united|west ham","wol wolverhampton wanderers|wolverhampton|wolves",
  "cov coventry city|coventry","mid middlesbrough","shu sheffield united|sheffield utd","wat watford",
];
const clubNames=new Map<string,string[]>();
for(const row of clubs){
  const names=[row.slice(0,3),...row.slice(4).split("|")];
  for(const name of names)clubNames.set(name,names);
}
const clubOf=(p:AskPlayer)=>clubNames.get(fold(p.club))??[fold(p.club)];

function aliases(p:AskPlayer){
  const display=words(p.name),full=words(p.full),keys=new Set<string>();
  const add=(a:string[])=>{
    if(!a.length||a.length===1&&(a[0].length<2||common.has(a[0])))return;
    keys.add(a.join(" "));
    if(a.length>1)keys.add(a.join(""));
  };
  add(display);
  add(full);
  const family=display[0]?.length===1?display.slice(1):display;
  add(family);
  const first=full[0],last=full[full.length-1];
  if(first&&last&&full.length>1){
    let start=full.length-1;
    while(start>1&&particles.has(full[start-1]))start--;
    const surname=full.slice(start);
    add(surname);
    add([first,...surname]);
    add([first[0],...surname]);
    add([first,last]);
    add([first[0],last]);
    if(first.length>=3&&!particles.has(first))add([first]);
    if(last.length>=3)add([last]);
    if(full.length===3&&full.every(w=>w.length>=2))add([full.map(w=>w[0]).join("")]);
  }
  if(family.length>1){
    add([family[family.length-1]]);
    add([family[0][0],...family.slice(1)]);
  }
  if(first&&family.length&&first!==family[0]){
    add([first,...family]);
    add([first[0],...family]);
    if(family.length===2)add([first[0]+family[0][0]+family[1][0]]);
  }
  return keys;
}
const unique=(list:AskPlayer[])=>Array.from(new Map(list.map(p=>[p.id,p])).values());
const compare=(a:AskPlayer,b:AskPlayer)=>Number(b.owned)-Number(a.owned)||a.name.localeCompare(b.name,"pt")||a.id-b.id;

function nearbyClub(tokens:string[],start:number,end:number,group:AskPlayer[]){
  const tail=end+Number(["do","da","dos","das","de","no","na","pelo","pela"].includes(tokens[end]));
  const matches=(p:AskPlayer,right:boolean)=>clubOf(p).some(club=>{
    const n=club.split(" ").length;
    return !!club&&(right?tokens.slice(tail,tail+n).join(" ")===club:
      start>=n&&tokens.slice(start-n,start).join(" ")===club);
  });
  const after=group.filter(p=>matches(p,true));
  return after.length?after:group.filter(p=>matches(p,false));
}
export function findPlayers(text:string,players:AskPlayer[],selected:number[]=[]):{ids:number[];ambiguous:AskPlayer[][]}{
  const byId=new Map(players.map(p=>[p.id,p]));
  const chosen=[...new Set(selected.filter(id=>byId.has(id)))];
  const tokens=words(text.replace(/\b([eao])\.\s*(?=[a-zÀ-ž])/gi,"$1"));
  if(!tokens.length)return {ids:chosen,ambiguous:[]};
  const index=new Map<string,AskPlayer[]>();
  const wanted=new Set(tokens);
  let length=1;
  for(const p of byId.values())for(const key of aliases(p)){
    const parts=key.split(" ");
    if(!wanted.has(parts[0]))continue;
    length=Math.max(length,parts.length);
    const group=index.get(key);
    if(group)group.push(p);else index.set(key,[p]);
  }
  const found=new Set<number>(),specified=new Set<number>(),unresolved=new Map<string,AskPlayer[]>();
  for(let i=0;i<tokens.length;i++){
    for(let n=Math.min(length,tokens.length-i);n>0;n--){
      const key=tokens.slice(i,i+n).join(" ");
      const group=index.get(key);
      if(!group)continue;
      // "Palmer e Silva" does not name E. Silva. A dotted initial does.
      if(n>1&&["e","a","o"].includes(tokens[i]))continue;
      const club=nearbyClub(tokens,i,i+n,group);
      if(!club.length&&n===1){
        if(key==="dias"&&(/^(?:[0-9]+|uns|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|quantos|alguns|varios|estes|nos|os|proximos|ultimos|mais|menos|tantos|poucos|muitos|ha|faltam|restam)$/.test(tokens[i-1])||tokens[i+1]==="de"))continue;
        if(["cash","young","long","white","king","sol","marco","mata"].includes(key)&&
            !["o","do","ao","pelo"].includes(tokens[i-1])&&!new RegExp("\\b"+key[0].toUpperCase()+key.slice(1)+"\\b").test(text)&&!group.some(p=>chosen.includes(p.id)))continue;
      }
      const candidates=club.length?club:group;
      const explicit=candidates.filter(p=>chosen.includes(p.id));
      // A repeated bench prompt can refer to an earlier recommendation.
      // Prefer the sole exact FPL display name over an unrelated legal
      // surname. Do not guess if two actual short names share that surname.
      const display=candidates.filter(p=>fold(p.name)===key);
      if(!chosen.length&&!club.length&&n===1&&display.length===1&&
         /\bbanco\b/i.test(text)&&/(?:comprar|contratar|trazer|suger|recomend|propost|plano)/i.test(text)&&
         candidates.every(p=>p.id===display[0].id||!words(p.name).includes(key)))explicit.push(display[0]);
      for(const p of group)specified.add(p.id);
      if(candidates.length===1)found.add(candidates[0].id);
      else if(explicit.length)for(const p of explicit)found.add(p.id);
      else unresolved.set(candidates.map(p=>p.id).sort((a,b)=>a-b).join(","),candidates.slice().sort(compare));
      i+=n-1;
      break;
    }
  }
  for(const id of chosen)if(!specified.has(id))found.add(id);
  return {ids:[...found],ambiguous:[...unresolved.values()]};
}

// An approximate match is only a suggestion; it cannot bind a chat message.
function oneEdit(a:string,b:string){
  if(Math.abs(a.length-b.length)>1)return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
  return a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
}
export function suggestPlayers(text:string,players:AskPlayer[]):AskPlayer[]{
  const query=words(text);
  if(!query.length)return [];
  const q=query.join(" "),compact=query.join("");
  if(compact.length<2||common.has(q))return [];
  const ranked:{p:AskPlayer;score:number}[]=[];
  for(const p of unique(players)){
    const club=clubOf(p);
    const term=club.reduce((a,name)=>a.endsWith(" "+name)?a.slice(0,-name.length-1).replace(/ (?:do|da|de)$/,""):a,q);
    const key=term.replace(/ /g,"");
    const display=fold(p.name);
    let score=display===term?0:display.startsWith(term)?2:99;
    for(const alias of aliases(p)){
      if(alias===term)score=Math.min(score,1);
      else if(alias.startsWith(term)||alias.replace(/ /g,"").startsWith(key))score=Math.min(score,3);
      else if(key.length>=4&&oneEdit(alias,key))score=Math.min(score,4);
    }
    if(score<99)ranked.push({p,score});
  }
  return ranked.sort((a,b)=>a.score-b.score||compare(a.p,b.p)).slice(0,8).map(x=>x.p);
}
