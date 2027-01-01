import {issueStudentCards,studentCardProfile} from '@/lib/student-cards/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:Request){
 const origin=req.headers.get('origin');
 if(req.headers.get('sec-fetch-site')==='cross-site'||(origin&&!['https://ilmai.study','https://app.ilmai.study','https://play.ilmai.study'].includes(origin)&&origin!==new URL(req.url).origin))
  return Response.json({error:'Forbidden'},{status:403});
 return issueStudentCards(req);
}
export async function GET(req:Request){return studentCardProfile(req);}
