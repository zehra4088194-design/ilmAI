import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import {resolveInstitutionScopePricing} from '@/lib/institution-payments/scope-pricing';
import {z} from 'zod';

type PlanTier = 'PRO' | 'ELITE';
type BillingCycle = 'monthly' | 'annual';
type InstitutionType = 'school' | 'college';
type Scope='management'|'institution_wide';
const quoteInput=z.object({institutionType:z.enum(['school','college']),scope:z.enum(['management','institution_wide']),studentCount:z.coerce.number().int().min(1).max(100000),billingCycle:z.enum(['monthly','annual'])}).strict();
async function quoteFor(kind:InstitutionType,scope:Scope,cycle:BillingCycle,count:number){
 const settings=await getPlatformSettings();
 if(scope==='institution_wide')return resolveInstitutionScopePricing(settings,kind,cycle,count,{billing_scope:scope});
 const db=await createAdminClient();
 const {data,error}=await (db as any).from('institution_plan_tiers').select('monthly_price_usd')
  .eq('institution_type',kind).eq('is_active',true).lte('min_students',count).gte('max_students',count)
  .order('max_students',{ascending:true}).limit(1).maybeSingle();
 if(error||!data)return null;
 return resolveInstitutionScopePricing(settings,kind,cycle,count,{billing_scope:scope,monthly_price_usd:data.monthly_price_usd});
}
export async function GET(req:NextRequest){
 const p=quoteInput.safeParse(Object.fromEntries(req.nextUrl.searchParams));
 if(!p.success||req.nextUrl.searchParams.size!==4)return NextResponse.json({error:'Choose the institution and student count.'},{status:400});
 const q=await quoteFor(p.data.institutionType,p.data.scope,p.data.billingCycle,p.data.studentCount);
 return NextResponse.json({quote:q?.available?q:null},{headers:{'Cache-Control':'private, no-store'}});
}


export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 });

  const body = (await req.json()) as {
    institutionName?: string;
    institutionType?: InstitutionType;
    studentCount?: number;
    planTier?: PlanTier;
    scope?:Scope;
    billingCycle?: BillingCycle;
    contactName?: string;
    contactEmail?: string;
    message?: string;
  };
  const institutionName = body.institutionName?.trim() || '';
  const institutionType = body.institutionType;
  const planTier = body.planTier || 'PRO';
  const scope:Scope=body.scope==='management'?'management':'institution_wide';
  const billingCycle = body.billingCycle;
  const studentCount = Number(body.studentCount);

  if (
    !institutionName ||
    (!!body.scope&&!['management','institution_wide'].includes(body.scope)) ||
    !['school', 'college'].includes(institutionType || '') ||
    !['PRO', 'ELITE'].includes(planTier) ||
    !['monthly', 'annual'].includes(billingCycle || '') ||
    !Number.isInteger(studentCount) ||
    studentCount < 1 ||
    studentCount > 100000
  ) {
    return NextResponse.json(
      { error: 'Institution, billing cycle, and a valid student count are required.' },
      { status: 400 }
    );
  }

  const admin = (await createAdminClient()) as any;
  const { data: profile } = await admin
    .from('profiles')
    .select('full_name, email, board')
    .eq('id', user.id)
    .maybeSingle();
  const quote=await quoteFor(institutionType as InstitutionType,scope,billingCycle as BillingCycle,studentCount);
  if(!quote?.available)return NextResponse.json({error:'Management or AI pricing for this institution is not configured. Contact administration.'},{status:409});
  const discountedPrice = quote.pkr;
  const currency = 'PKR';
  const { data, error } = await admin
    .from('institution_plan_inquiries')
    .insert({
      contact_user_id: user.id,
      institution_name: institutionName,
      institution_type: institutionType,
      student_count: studentCount,
      plan_tier: planTier,
      billing_cycle: billingCycle,
      quote_currency: currency,
      discounted_price: discountedPrice,
      discounted_price_pkr: discountedPrice,
      contact_name: body.contactName?.trim() || profile?.full_name || null,
      contact_email: body.contactEmail?.trim().toLowerCase() || profile?.email || user.email || null,
      message: '[PLAN_SCOPE:'+scope+'] '+(body.message?.trim()||''),
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: `The inquiry could not be saved.: ${error.message}` }, { status: 500 });
  return NextResponse.json({ inquiry: data, discountedPrice, currency, approximateUsd: quote.usd });
}
