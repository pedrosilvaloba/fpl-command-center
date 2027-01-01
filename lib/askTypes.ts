import type {AskPlayer} from "./askPlayers";

export type AskConfig={
 snapshot:string;event:number;fromEvent:number;players:AskPlayer[];
 deadline:string;free:number;bank:number;unlocked:boolean;prompt?:{id:number;text:string};
};
export type AskScenario={
 label:string;moves:string[];hit:number;bank:number;nextFT:number;
 delta:number;five:number|null;worst:number|null;xi:string[];bench:string[];
 captain:string;vice:string;chip:string|null;
 estrategia?:{horizontes:{jornadas:number;ganho:number}[];liga:{sharedXI:number|null;captainPct:number|null};extraChipAgora:number};
};
export type AskCard={
 name:string;club:string;xp:number;minutes:number;start:number|null;
 recent:(number|null)[];conflict:boolean;notes:string[];
};
export type AskAnswer={
 thread:string;headline:string;text:string;counter:string;watch:string;follow:string;
 pick:number;plans:AskScenario[];players:AskCard[];sources:{title:string;url:string}[];
 options:AskPlayer[];reviewed:boolean;at:number;
};
