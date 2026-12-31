import assert from "node:assert/strict";
import {findPlayers,suggestPlayers,type AskPlayer} from "../lib/askPlayers";
const p=(id:number,name:string,full:string,club:string,owned=false):AskPlayer=>
  ({id,name,full,club,owned,pos:3,price:7});
const pool=[
  p(1,"J.Timber","Jurriën Timber","ARS",true),p(2,"Vušković","Luka Vušković","BHA"),
  p(3,"Haaland","Erling Braut Haaland","MCI",true),p(4,"João Pedro","João Pedro Junqueira de Jesus","CHE"),
  p(5,"Pedro Neto","Pedro Lomba Neto","CHE"),p(6,"B.Fernandes","Bruno Miguel Borges Fernandes","MUN"),
  p(7,"M.Fernandes","Mateus Fernandes","WHU"),p(8,"B.Silva","Bernardo Silva","MCI"),
  p(9,"Silva","André Silva","BOU",true),p(10,"Calvert-Lewin","Dominic Calvert-Lewin","LEE"),
  p(11,"Ødegaard","Martin Ødegaard","ARS"),p(12,"Hincapié","Piero Hincapié","ARS"),
  p(13,"Van Hecke","Jan Paul van Hecke","TOT"),p(14,"O’Reilly","Nico O’Reilly","MCI"),
  p(15,"Dias","Rúben Dias","MCI"),p(16,"Cash","Matty Cash","AVL"),
  p(17,"Alex","Alex Silva","BOU"),p(18,"E.Silva","Eduardo Silva","FUL"),
  p(19,"Young","Ashley Young","IPS"),p(20,"Sá","José Sá","WOL"),
  p(21,"De Cuyper","Maxim De Cuyper","BHA"),p(22,"Will","Will Small","CHE"),
];
const ask=(s:string,selected:number[]=[])=>findPlayers(s,pool,selected);
const ids=(s:string)=>ask(s).ids;
assert.deepEqual(ids("J. Timber → Vuskovic, e o Hincapie?"),[1,2,12]);
assert.deepEqual(ids("Troco o Timber por Luka Vušković? Ou guardo Timber?"),[1,2]);
assert.deepEqual(ids("Jurriën Timber / bfernandes vs João Pedro e Pedro Neto"),[1,6,4,5]);
assert.deepEqual(ids("J Pedro, B. Fernandes, e M Fernandes?"),[4,6,7]);
assert.deepEqual(ids("Calvert Lewin ou o Haaland? E DCL vs Ødegaard?"),[10,3,11]);
assert.deepEqual(ids("Van Hecke, de cuyper e O'Reilly ou Jose Sa?"),[13,21,14,20]);
assert.deepEqual(ids("Odegaard ou OReilly?"),[11,14]);
assert.deepEqual(ask("Fernandes ou Silva?").ambiguous.map(a=>a.map(x=>x.id).sort((a,b)=>a-b)),[[6,7],[8,9,17,18]]);
assert.deepEqual(ids("Silva do Man City ou Silva (FUL)?"),[8,18]);
assert.deepEqual(ids("MCI Silva ou Fernandes do West Ham?"),[8,7]);
assert.deepEqual(ids("Silva do Bournemouth?"),[]);
assert.equal(ask("Silva do Bournemouth?").ambiguous[0].length,2);
assert.deepEqual(ask("Haaland e Silva?").ids,[3]);
assert.equal(ask("Haaland e Silva?").ambiguous.length,1);
assert.deepEqual(ids("Haaland e E.Silva"),[3,18]);
assert.deepEqual(ask("E o Silva?",[9]),{ids:[9],ambiguous:[]});
assert.deepEqual(ask("Silva do Man City?",[9]),{ids:[8],ambiguous:[]});
assert.deepEqual(ask("E ele, joga?",[3,3,999]),{ids:[3],ambiguous:[]});
assert.deepEqual(ask("Comparar com o Timber?",[12]).ids,[1,12]);
assert.deepEqual(ask("Sem dinheiro. Quantos dias falta? Will he start? Tenho cash."),{ids:[],ambiguous:[]});
assert.deepEqual(ids("Em 3 dias o Rúben Dias e o Matty Cash podem jogar?"),[15,16]);
assert.deepEqual(ids("A silvares não interessa o haalandismo."),[]);
assert.deepEqual(ids("Vuskovi, Haland?"),[]);
assert.deepEqual(ask("  "),{ids:[],ambiguous:[]});
assert.equal(suggestPlayers("vusk",pool)[0]?.id,2);
assert.equal(suggestPlayers("Haland",pool)[0]?.id,3);
assert.equal(suggestPlayers("silva do city",pool)[0]?.id,8);
assert.equal(suggestPlayers("joao p",pool)[0]?.id,4);
assert.equal(suggestPlayers("J.Tim",pool)[0]?.id,1);
assert.deepEqual(suggestPlayers("",pool),[]);
assert.deepEqual(ids("há dias disse que o white está fora e o cash joga"),[16]);
assert.deepEqual(ask("E o Silva e E. Silva?").ambiguous.length,1);
assert.deepEqual(ids("E. Silva ou Haaland? E. Silva!"),[18,3]);
assert.deepEqual(ids("e Silva?"),[]);
assert.deepEqual(ids("Faltam sete dias para o jogo?"),[]);
assert.deepEqual(ids("Que tal o Dias contra o Fulham?"),[15]);
console.log("Perguntas FPL verificadas: nomes, clubes, ambiguidades, contexto e sugestões");
