import {publishedComparison} from "@/lib/compare19";
export const dynamic="force-dynamic";
// Historical, verified scores only. Opening the report cannot run a simulation.
export async function GET(){
 const report=await publishedComparison().catch(()=>{console.warn("compare19: verification pending");return null});
 if(!report)return Response.json({available:false},{status:503});
 return Response.json(report,{headers:{"Cache-Control":"public, max-age=300"}});
}
