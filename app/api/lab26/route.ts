import {results} from "@/lib/experiment26";
export const dynamic="force-dynamic";
// Read-only public aggregate. Historical AI execution has no web trigger.
export async function GET(){
 const [ai,rules]=await Promise.all([results(true),results(false)]);
 if(!ai||!rules)return Response.json({available:false});
 const summary=(study:NonNullable<typeof ai>)=>study.group.map(rows=>({
   test:rows[0]?.test,rounds:rows.length,calls:rows.reduce((n,x)=>n+x.calls,0),tokens:rows.reduce((n,x)=>n+x.tokens,0),
   scores:rows.length===18?[0,1,2].map(j=>rows.reduce((n,x)=>n+x.scores[j],0)):null
 }));
 return Response.json({season:"2026/27",closed:ai.closed&&rules.closed,real:ai.group[0].reduce((n,x)=>n+x.real,0),
   verified:ai.verified,controlsVerified:rules.verified,ai:summary(ai),rules:summary(rules),
   sources:ai.trace.map(x=>[x.g,x.source.length,x.mentions,x.n])});
}
