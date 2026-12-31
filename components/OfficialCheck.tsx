"use client";
import {useEffect,useState} from "react";
import {isDecision} from "@/lib/localjournal";
export default function OfficialCheck({team,event,captain,moves,chip}:{team:number;event:number;captain:string; moves:string[];chip:string|null}){
 const [status,setStatus]=useState("");
 useEffect(()=>{
 try{
 const raw=JSON.parse(localStorage.getItem("fpl:confirmed:"+team+":"+event)??"null");
 if(!isDecision(raw,team)||!("proposal" in raw))return;
 const norm=(a:string[])=>a.map(v=>v.replace(/->/g,"→").toLowerCase().replace(/\s/g,"")).sort().join("|");
 const matches=norm(raw.transfers)===norm(moves);
 const cap=raw.captain?norm([raw.captain])===norm([captain]):null;
 const result="J"+event+" · Trocas "+(matches?"coincidem":"a rever")+" · capitão "+(cap===null?"não declarado":cap?"coincide":"a rever");
 setStatus(result);
 }catch{return}
 },[team,event,captain,moves]);
 return <details className="my-3 rounded-xl border border-border p-3 text-sm"><summary>FPL oficial · J{event} · {status||"última equipa publicada"}</summary>
 <p>Capitão · {captain} · {chip||"sem chip"}</p><p>{moves.join(" · ")||"Sem trocas publicadas"}</p>
 <p className="text-xs">Comparação por nome com o registo deste dispositivo. Uma troca escrita de outra forma pode exigir revisão.</p></details>;
}
