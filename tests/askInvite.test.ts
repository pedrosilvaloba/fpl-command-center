import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import { issueInvite, pairSeconds, redeemInvite, transferSeconds } from "../lib/askInvite";
import {carry,lastKey,receive,receiveActive,resume,saveLast,scopeFor} from "../lib/askResume";
import type {AskSnapshot} from "../lib/askSnapshot";
import type {getRedis} from "../lib/kv";
import {approve,claim,connectDevice,cookieSeconds,pendingSeconds,pickupSeconds,waiting} from "../lib/askDevice";
import {deviceSession,hash,nonce} from "../lib/askSession";

const now = 1800000000;
const lifetime = 180 * 86400;
const secret = () => randomBytes(32).toString("hex");
const stamp = secret();
const device = () => ({ key: "fpl:ask:v1:device:" + secret(), stamp });
const setup = (value: string) => createHash("sha256").update(value).digest("hex") + "." + now;

type StoreType=NonNullable<ReturnType<typeof getRedis>>;

// Model Redis' atomic EVAL boundary and EX lifetime without network access.
class Store {
  data = new Map<string, { value: string; until: number }>();
  clock = now;
  getValue(key: string) {
    const found = this.data.get(key);
    return found && found.until > this.clock ? found.value : null;
  }
  async get(key: string) { return this.getValue(key); }
  async eval(script: string, keys: string[], args: (string | number)[]) {
    const [from, to, sender] = keys;
    const [stamp, ttl, retain] = args;
    if (this.getValue(to)) return 0;
    if (args.length === 2) {
      assert.match(script, /KEYS\[1\].*~= ARGV\[1\]/);
      if (this.getValue(from) !== stamp) return 0;
      this.data.set(to, { value: from, until: this.clock + Number(ttl) });
      return 1;
    }
    assert.match(script, /"NX"/);
    if (sender) {
      if (this.getValue(from) !== sender || this.getValue(sender) !== stamp) return 0;
      this.data.delete(from);
    } else {
      if (this.getValue(from)) return 0;
      this.data.set(from, { value: "used", until: this.clock + Number(retain) });
    }
    this.data.set(to, { value: String(stamp), until: this.clock + Number(ttl) });
    return 1;
  }
}

test("a ligação inicial só pode ser usada uma vez, mesmo com dois pedidos simultâneos", async () => {
  const db = new Store(), value = secret(), seed = setup(value);
  const devices = [device(), device()];
  const claims = await Promise.all(devices.map(d => redeemInvite(db, value, d, lifetime, seed, now)));
  assert.equal(claims.filter(Boolean).length, 1);
  assert.equal(devices.filter(d => db.getValue(d.key) === stamp).length, 1);
  assert.equal(JSON.stringify([...db.data]).includes(value), false);
  assert.equal(await redeemInvite(db, value, device(), lifetime, seed, now + 86400), false);
});

test("rejeita convites desconhecidos, incompletos, expirados ou emitidos no futuro", async () => {
  const db = new Store(), value = secret(), seed = setup(value);
  for (const [candidate, config, at] of [
    [secret(), seed, now], [value.slice(1), seed, now], [value, "", now],
    [value, seed, now - 1], [value, seed, now + 7 * 86400], [value, seed + "0", now]
  ] as const) {
    assert.equal(await redeemInvite(db, candidate, device(), lifetime, config, at), false);
  }
  assert.equal(db.data.size, 0);
});

test("o emparelhamento exige uma sessão válida, expira em dez minutos e não sobrevive ao bloqueio", async () => {
  const db = new Store(), owner = device(), value = secret();
  assert.equal(await issueInvite(db, owner), null);
  assert.ok(await redeemInvite(db, value, owner, lifetime, setup(value), now));
  const expired = await issueInvite(db, owner);
  assert.ok(expired);
  assert.equal(pairSeconds, 600);
  db.clock += pairSeconds;
  assert.equal(await redeemInvite(db, expired, device(), lifetime, "", db.clock), false);
  const once = await issueInvite(db, owner);
  assert.ok(once);
  assert.equal(JSON.stringify([...db.data]).includes(once), false);
  const claims = await Promise.all([device(), device()].map(d => redeemInvite(db, once, d, lifetime, "", db.clock)));
  assert.equal(claims.filter(Boolean).length, 1);
  const pending = await issueInvite(db, owner);
  assert.ok(pending);
  assert.equal(await redeemInvite(db, pending, { ...device(), stamp: secret() }, lifetime, "", db.clock), false);
  db.data.delete(owner.key);
  assert.equal(await redeemInvite(db, pending, device(), lifetime, "", db.clock), false);
});

test("uma ligação para continuar é independente da ligação inicial e só funciona uma vez",async()=>{
  const db=new Store(),value=secret(),owner=device(),alternate=secret();
  const original=process.env.FPL_CHAT_LAUNCH;
  process.env.FPL_CHAT_LAUNCH=setup(alternate);
  try{
    assert.ok(await redeemInvite(db,alternate,owner,lifetime,setup(value),now));
    assert.ok(await redeemInvite(db,value,device(),lifetime,setup(value),now));
    const invite=await issueInvite(db,owner,true);
    assert.ok(invite);
    db.clock+=pairSeconds+5;
    assert.ok(await redeemInvite(db,invite,device(),lifetime,"",db.clock));
    assert.equal(await redeemInvite(db,invite,device(),lifetime,"",db.clock),false);
    const expired=await issueInvite(db,owner,true);
    assert.ok(expired);
    db.clock+=transferSeconds;
    assert.equal(await redeemInvite(db,expired,device(),lifetime,"",db.clock),false);
  }finally{
    if(original===undefined)delete process.env.FPL_CHAT_LAUNCH;
    else process.env.FPL_CHAT_LAUNCH=original;
  }
});

test("só uma transferência explícita leva a última resposta, com nova conversa e na mesma jornada",async()=>{
  const cache=new Map<string,unknown>();
  const db={get:async(k:string)=>cache.get(k),set:async(k:string,v:unknown)=>cache.set(k,v),
    getdel:async(k:string)=>{const v=cache.get(k);cache.delete(k);return v;}} as unknown as StoreType;
  const from=secret(),to=secret(),other=secret(),link=secret(),thread=secret().slice(0,48);
  const event={event:19,team:"test",deadline:new Date(Date.now()+3600000).toISOString()};
  const item={...event,until:Date.now()+600000,request:{question:"E o banco?",allowHit:false,selected:[]},
    answer:{thread,headline:"Teste",text:"Banco",counter:"",watch:"",follow:"",pick:0,
      plans:[],players:[],sources:[],options:[],reviewed:true,at:Date.now()},
    memory:[{question:"E o banco?",answer:"Banco",focus:[],buy:[],sell:[],keep:[],moves:[],pairs:[]}]};
  await saveLast(db,from,item);
  assert.ok(cache.has(lastKey(from)));
  assert.equal(await carry(db,from,link,"wrong"),false);
  assert.equal(await carry(db,other,link,thread),false);
  assert.equal(await carry(db,from,link,thread),true);
  await receive(db,secret(),other);
  assert.equal(cache.has(lastKey(other)),false);
  await receive(db,link,to);
  await receive(db,link,other);
  assert.equal(cache.has(lastKey(other)),false);
  assert.equal(await resume(db,to,{...event,event:20} as AskSnapshot,"new"),null);
  const turn=await resume(db,to,event as AskSnapshot,"new");
  assert.equal(turn?.answer.headline,"Teste");
  assert.notEqual(turn?.answer.thread,thread);
  assert.deepEqual(cache.get(scopeFor(to,"new")+"memory:"+turn?.answer.thread),item.memory);
  cache.set(lastKey(to),{...item,until:Date.now()-1});
  assert.equal(await resume(db,to,event as AskSnapshot,"old"),null);
});

test("um pedido sobrevive à recarga e a aprovação mantém uma janela própria de 24 horas",async()=>{
  const owner=nonce(),session=deviceSession(owner);
  let pending="",until=0,granted=false,grantedUntil=0;
  let clock=Date.now();
  const db={
    zscore:async(_key:string,id:string)=>pending===id?until:null,
    get:async(key:string)=>granted&&grantedUntil>clock&&key.endsWith(pending)?session.key:null,
    eval:async(code:string,keys:string[],args:(string|number)[])=>{
      if(keys.length===1){
        pending=String(args[0]);until=Number(args[1]);
        return 1;
      }
      if(code.includes("ZSCORE")){
        assert.match(code,/EX",ARGV\[5\]/);
        assert.equal(args[3],pendingSeconds*1000);
        assert.equal(args[4],pickupSeconds);
        if(session.key!==keys[1]||pending!==args[1]||until<=clock||granted)return 0;
        granted=true;grantedUntil=clock+Number(args[4])*1000;until=0;return 1;
      }
      if(!granted||keys[1]!==session.key||args[0]!==session.stamp)return 0;
      granted=false;return 1;
    }
  } as unknown as StoreType;
  const request=await connectDevice(db);
  assert.equal(pending,hash(request.secret));
  assert.deepEqual(await waiting(db,request.secret),{phrase:request.phrase,until:request.until});
  assert.equal(await waiting(db,nonce()),undefined);
  assert.equal(await claim(db,request.secret),undefined);
  assert.equal(await approve(db,pending,nonce()),false);
  clock=request.until-10;
  assert.ok(await approve(db,pending,owner));
  assert.equal(await approve(db,pending,owner),false);
  assert.equal(await waiting(db,request.secret),undefined);
  clock+=23*3600000;
  assert.ok(cookieSeconds>=pendingSeconds+pickupSeconds);
  assert.equal(await claim(db,nonce()),undefined);
  assert.ok(await claim(db,request.secret));
  assert.equal(await claim(db,request.secret),undefined);
});

test("a continuação numa janela já ligada preserva a sessão e não consome convites normais",async()=>{
 const sender=nonce(),dest=nonce(),invite=secret(),owner=deviceSession(sender),receiver=deviceSession(dest);
 const values=new Map<string,unknown>([[owner.key,owner.stamp],[receiver.key,receiver.stamp]]);
 const link="fpl:ask:v1:invite:pair:"+hash(invite),payload="fpl:ask:v1:continue:"+hash(invite);
 values.set(link,owner.key);
 const db={get:async(key:string)=>values.get(key),eval:async(lua:string,keys:string[],args:string[])=>{
   assert.deepEqual(keys,[link,owner.key,receiver.key,payload,lastKey(dest)]);
   assert.match(lua,/PTTL/);assert.match(lua,/DEL/);
   if(values.get(keys[0])!==keys[1]||values.get(keys[1])!==args[0]||values.get(keys[2])!==args[0]||!values.has(payload))return 0;
   values.set(keys[4],JSON.parse(args[1]));values.delete(link);values.delete(payload);return 1;
 }} as unknown as StoreType;
 assert.equal(await receiveActive(db,invite,dest),false);
 assert.equal(values.get(link),owner.key);
 const thread=nonce(),item={answer:{thread,headline:"Teste"},until:Date.now()+60000,deadline:new Date(Date.now()+3600000).toISOString()};
 values.set(payload,item);
 assert.equal(await receiveActive(db,invite,sender),false);
 values.delete(owner.key);
 assert.equal(await receiveActive(db,invite,dest),false);
 values.set(owner.key,owner.stamp);
 const attempts=await Promise.all([receiveActive(db,invite,dest),receiveActive(db,invite,dest)]);
 assert.equal(attempts.filter(Boolean).length,1);
 const result=values.get(lastKey(dest)) as typeof item;
 assert.notEqual(result.answer.thread,thread);
 assert.equal(result.answer.headline,"Teste");
 assert.equal(values.get(receiver.key),receiver.stamp);
 assert.equal(values.has(link)||values.has(payload),false);
});

import {directKey,directScope,isQuestionAction,openDirect,verifyDirect} from "../lib/askDirect";
test("o acesso pessoal para perguntas funciona em janelas isoladas sem dar poderes de gestão",async()=>{
 const data=new Map<string,string>();
 const db={get:async(k:string)=>data.get(k),set:async(k:string,v:string,opts:{nx:boolean;ex:number})=>{
  assert.ok(opts.nx);assert.equal(opts.ex,lifetime);if(data.has(k))return null;
  data.set(k,v);return "OK";
 }} as unknown as StoreType;
 const address=secret(),scope=hash(address);
 assert.equal(await openDirect(db,secret(),scope),undefined);
 assert.equal(await openDirect(db,address,""),undefined);
 assert.equal(await openDirect(db,address,scope+"."+(Date.now()-1)),undefined);
 const id=await openDirect(db,address,scope),other=await openDirect(db,address,scope);
 assert.ok(id&&other&&other!==id);
 assert.equal(await verifyDirect(db,id,scope),id);
 assert.equal(await verifyDirect(db,id,secret()),undefined);
 assert.equal(await verifyDirect(db,other,scope),other);
 assert.notEqual(lastKey(directScope(id)),lastKey(id));
 assert.notEqual(lastKey(directScope(id)),lastKey(directScope(other)));
 assert.equal(data.has(deviceSession(id).key),false);
 assert.equal(JSON.stringify([...data]).includes(address),false);
 assert.equal(isQuestionAction({question:"E o banco?"}),true);
 for(const op of ["devices","pair","approve","claim","connect","probe","code","invite"]){
  assert.equal(isQuestionAction({[op]:true,question:"teste"}),false);
 }
 data.delete(directKey(id));
 assert.equal(await verifyDirect(db,id,scope),undefined);
 assert.equal(await verifyDirect(db,other,scope),other);
});

import {findPlayers} from "../lib/askPlayers";
test("uma pergunta de banco distingue o nome FPL de um apelido apenas civil",()=>{
 const a={id:1,name:"Silva",full:"Alex Silva",club:"BOU",owned:false,price:5,pos:2};
 const b={...a,id:2,name:"Emersonn",full:"Emersonn Silva",club:"IPS"};
 const q="Porque comprar Silva se fica no banco? E se esperar?";
 assert.deepEqual(findPlayers(q,[a,b]),{ids:[1],ambiguous:[]});
 assert.deepEqual(findPlayers(q,[a,b],[2]).ids,[2]);
 assert.equal(findPlayers("Silva?",[a,b]).ambiguous.length,1);
 assert.equal(findPlayers(q,[a,{...b,name:"B.Silva"}]).ambiguous.length,1);
 assert.deepEqual(findPlayers("Comprar Silva do Ipswich para o banco?",[a,b]).ids,[2]);
});
