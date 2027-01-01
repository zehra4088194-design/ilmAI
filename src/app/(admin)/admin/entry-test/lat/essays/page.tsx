import {requireAdminUser} from '@/lib/admin/auth';
import {redirect} from 'next/navigation';
import {LATEssayAdmin} from '@/components/features/admin/entry-test/LATEssayAdmin';
export const dynamic='force-dynamic';export const metadata={title:'LAT essay administration'};
export default async function Page(){if(!await requireAdminUser())redirect('/admin');return <LATEssayAdmin/>;}
