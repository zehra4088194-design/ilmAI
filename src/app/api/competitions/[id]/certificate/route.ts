import { NextRequest } from 'next/server';
import { competitionFinalCertificate } from '@/lib/mobile-competition-final-certificate';
export const runtime='nodejs';
export async function GET(_req:NextRequest,{params}:{params:Promise<{id:string}>}){
 return competitionFinalCertificate((await params).id);
}
