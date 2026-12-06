-- ROLLBACK for 021: removes the seeded plans ONLY if nothing references them (no payments / buckets).
begin;
delete from wallet.billing_plans p
 where p.id in ('student-free','student-pro-monthly','student-pro-annual','student-elite-monthly','student-elite-annual',
                'parent-pro-monthly','parent-elite-monthly','teacher-pro-monthly','teacher-elite-monthly',
                'university-pro-monthly','university-elite-monthly',
                'parent-pro-annual','parent-elite-annual','teacher-pro-annual','teacher-elite-annual',
                'university-pro-annual','university-elite-annual')
   and not exists (select 1 from wallet.payments x where x.plan_id = p.id)
   and not exists (select 1 from wallet.plan_credit_buckets b where b.plan_id = p.id);
commit;
