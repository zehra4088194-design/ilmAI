import {requireAdminUser} from '@/lib/admin/auth';
import {redirect} from 'next/navigation';
import {FASTEssayAdmin} from '@/components/features/admin/entry-test/FASTEssayAdmin';
export const dynamic='force-dynamic';export const metadata={title:'FAST essay administration'};
export default async function Page(){if(!await requireAdminUser())redirect('/admin');return <FASTEssayAdmin/>;}
