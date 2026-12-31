/** Shared by live selection and walk-forward replays. All gains are versus
 * keeping the squad, after hits, without armband or chip bonuses.
 * Scenario weights are explicit assumptions, not empirically fitted odds. */
export type RiskInput={
  gain:number; today:number; loss:number; recovery:number; free:number;
  moves:number; hit:number; played:number; confidence?:number;
};
const rnd=(x:number)=>Math.round(x*100)/100;
const reserveFactor=(free:number)=>1-.15*(Math.min(5,Math.max(1,free))-1);
export function risk19(x:RiskInput){
  const {gain,today,loss,recovery,free,moves,hit,played}=x;
  const valid=[gain,today,loss,recovery,free,moves,hit,played].every(Number.isFinite)&&
    [free,moves,played].every(n=>Number.isInteger(n)&&n>=0)&&free<=5&&loss>=0&&recovery>=0&&hit>=0;
  if(!valid)return {ok:false,margin:0,expected:0,downside:0,upside:0,utility:0,negative:1,reserve:0};
  const confidence=Number.isFinite(x.confidence)?Math.max(0,Math.min(1,x.confidence!)):1;
  const downside=gain-loss-recovery,upside=gain+loss/2;
  const expected=.25*downside+.50*gain+.25*upside;
  const negative=.25*Number(downside<0)+.50*Number(gain<0)+.25*Number(upside<0);
  // A larger balance makes spending the first transfer less costly. Keep the
  // full noise floor for hits. The threshold is a test, never a point charge.
  const floor=Math.min(1.2,3.2/Math.sqrt(played+3))*5*Math.sqrt(2*moves);
  const margin=moves?rnd((floor+3*(1-confidence))*(hit?1:reserveFactor(free))):0;
  // Charge flexibility once, excluding the transfer that would be lost at 5.
  let reserve=0;
  for(let n=0;n<Math.min(moves,free);n++)if(free-n<5)reserve+=1.5*reserveFactor(free-n);
  const utility=expected-reserve;
  const ok=!moves||(expected>=margin&&negative<=.25&&utility>0&&(!hit||downside>=margin));
  return {ok,margin,expected:rnd(expected),downside:rnd(downside),upside:rnd(upside),negative,utility:rnd(utility),reserve:rnd(reserve)};
}
// A validated individual signal can decide a near-tie. A clear numerical
// improvement needs a rationale, but does not require a new press article.
export function allow19(delta:number,evidence:boolean,hasReason:boolean){
  return hasReason&&Number.isFinite(delta)&&(delta>=.25||(evidence&&delta>=-.25));
}
