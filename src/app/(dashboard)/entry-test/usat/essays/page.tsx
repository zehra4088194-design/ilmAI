import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {entryPortalAccess} from '@/lib/entry-test/access.server';
import {USATEssayReader} from '@/components/features/entry-test/USATEssayReader';
export const dynamic='force-dynamic';
export const metadata={title:'HEC USAT essay preparation'};
export default async function Page(){
 const auth=await createClient(),{data:{user}}=await auth.auth.getUser();
 if(!user)redirect('/login?redirect=%2Fentry-test%2Fusat%2Fessays');
 if(await entryPortalAccess(user.id)!=='eligible')return <p>Essay preparation is available to eligible student profiles only.</p>;
 return <USATEssayReader/>;
}
