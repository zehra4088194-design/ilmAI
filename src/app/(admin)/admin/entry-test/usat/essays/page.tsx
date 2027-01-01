import {requireAdminUser} from '@/lib/admin/auth';
import {redirect} from 'next/navigation';
import {USATEssayAdmin} from '@/components/features/admin/entry-test/USATEssayAdmin';
export const dynamic='force-dynamic';export const metadata={title:'USAT essay administration'};
export default async function Page(){if(!await requireAdminUser())redirect('/admin');return <USATEssayAdmin/>;}
