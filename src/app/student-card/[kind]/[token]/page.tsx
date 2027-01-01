import {notFound,redirect} from 'next/navigation';
import {resolveStudentCard} from '@/lib/student-cards/server';
import {studentCardPath,validCardToken,type CardKind} from '@/lib/student-cards/policy';
export const dynamic='force-dynamic';
export const metadata={title:'Student ID record',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function StudentCardPage({params}:{params:Promise<{kind:string;token:string}>}){
 const {kind,token}=await params;if(!['school','college'].includes(kind)||!validCardToken(token))notFound();
 const r=await resolveStudentCard(kind,token);
 if(r.status===401)redirect('/login?redirect='+encodeURIComponent(studentCardPath(kind as CardKind,token)));
 if(r.status!==200)notFound();
 const p=r.profile;
 const fields=[['Enrollment',p.status],['Class / section',p.classLabel],['Admission / registration',p.idNumber],['Roll no.',p.rollNumber],['Academic year',p.academicYear],['Enrolled on',p.enrolledOn],['Contact phone',p.phone],
 ['Date of birth',p.record?.dateOfBirth],['Gender',p.record?.gender],['Blood group',p.record?.bloodGroup],['City',p.record?.city],['Previous school',p.record?.previousSchool]];
 return <main className="mx-auto max-w-lg p-6"><p className="text-muted-foreground text-sm">Private institution profile · authorized access only</p>
 <h1 className="mt-2 text-2xl font-bold">{p.fullName}</h1><p className="mt-1 mb-5">{p.organizationName}</p>
 <dl className="space-y-3 rounded-lg border p-4">{fields.filter(([,v])=>typeof v==='string'&&v).map(([label,v])=><div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd>{v}</dd></div>)}</dl>
 </main>;
}
