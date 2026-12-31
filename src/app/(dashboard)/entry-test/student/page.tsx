import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {resolveMembershipRedirect} from '@/lib/auth/resolveMembershipRedirect';

/** Return to the normal student destination, including the existing Kids routing.
 * Never changes profile, role, grade or entry progress. */
export const dynamic='force-dynamic';
export default async function EntryStudentReturnPage(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/login');
 const {destination}=await resolveMembershipRedirect(db,user.id,'/dashboard');
 redirect(destination);
}
