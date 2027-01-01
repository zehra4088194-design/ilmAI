import {describe,it,expect} from 'vitest';
import {institutionRolesEligible,institutionScope} from './grant-policy';
import {selectEffectiveSubscription} from '@/lib/payments/subscription-access';
import {resolveInstitutionScopePricing} from './scope-pricing';
import {DEFAULT_PLATFORM_SETTINGS} from '@/lib/platform-settings/shared';
describe('institution plan separation',()=>{
 it('management leaves students and parents on personal plans but staff remains eligible',()=>{
  for(const roles of [[],['student'],['parent'],['unknown']])expect(institutionRolesEligible(roles,'management')).toBe(false);
  for(const role of ['owner','admin','coordinator','teacher','staff','accountant','admissions'])expect(institutionRolesEligible([role],'management')).toBe(true);
  expect(institutionRolesEligible(['student'],'institution_wide')).toBe(true);
  expect(institutionRolesEligible([],'institution_wide')).toBe(false);
  expect(institutionScope(undefined)).toBe('management');
 });
 it('canceling institution grant preserves personally purchased student subscription',()=>{
  const until='2099-01-01T00:00:00Z';
  expect(selectEffectiveSubscription([{tier:'ELITE',status:'canceled',current_period_end:until},{tier:'PRO',status:'active',current_period_end:until}]).tier).toBe('PRO');
  expect(selectEffectiveSubscription([{tier:'PRO',status:'canceled',current_period_end:until}]).tier).toBe('FREE');
 });
 it('management pricing uses configured USD base, independent of enrollment; not a free AI plan',()=>{
  const config={billing_scope:'management',monthly_price_usd:10};
  expect(resolveInstitutionScopePricing(DEFAULT_PLATFORM_SETTINGS,'school','monthly',0,config)).toMatchObject({usd:10,scope:'management',available:true});
  expect(resolveInstitutionScopePricing(DEFAULT_PLATFORM_SETTINGS,'school','monthly',100,config).usd).toBe(10);
  expect(resolveInstitutionScopePricing(DEFAULT_PLATFORM_SETTINGS,'school','annual',100,config).usd).toBe(120);
  expect(resolveInstitutionScopePricing(DEFAULT_PLATFORM_SETTINGS,'college','monthly',100,null).available).toBe(false);
  expect(resolveInstitutionScopePricing(DEFAULT_PLATFORM_SETTINGS,'college','monthly',100,{billing_scope:'institution_wide',monthly_price_usd:70}).usd).toBeGreaterThan(0);
 });
});
