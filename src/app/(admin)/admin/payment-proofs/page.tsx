import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdminUser } from '@/lib/admin/auth';
import { createServiceClient } from '@/lib/supabase/service';
import type { PaymentProof } from '@/lib/payments/proofs';
import { reviewPaymentProof } from './actions';

export const metadata = { title: 'Payment proofs | Admin | ilm AI' };
export const dynamic = 'force-dynamic';

export default async function PaymentProofsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (!(await requireAdminUser())) redirect('/login');
  const query = await searchParams;
  const page = Math.max(1, Math.min(100000, Number.parseInt(query.page || '1', 10) || 1));
  const db = createServiceClient() as any;
  const { data, count, error } = await db
    .from('payment_proofs')
    .select('id,user_id,account_email,payer_name,context,status,email_sent_at,created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id')
    .range((page - 1) * 25, page * 25 - 1);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Payment proofs</h1>
      <p className="text-muted-foreground text-sm">
        Review bank and wallet receipts against the received payment. Record the review here and apply any verified
        subscription through the existing account controls.
      </p>
      {error ? (
        <p role="alert">
          Payment proofs could not be loaded. Check the database connection and payment-proofs migration.
        </p>
      ) : (
        <>
          {!data?.length && <p>No payment proofs on this page.</p>}
          {(data || []).map((proof: Pick<PaymentProof, 'id' | 'user_id' | 'account_email' | 'payer_name' | 'context' | 'status' | 'email_sent_at' | 'created_at'>) => (
            <article key={proof.id} className="space-y-3 rounded-xl border p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="font-semibold">{proof.payer_name}</h2>
                <span className="text-sm">{proof.status}</span>
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Reference</dt>
                  <dd className="break-all">{proof.id}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Submitted</dt>
                  <dd>{new Date(proof.created_at).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Account</dt>
                  <dd>
                    {proof.account_email || 'Guest'}
                    {proof.user_id && <span className="block break-all">{proof.user_id}</span>}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Payment details</dt>
                  <dd>{proof.context || 'Manual payment'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Email notification</dt>
                  <dd>{proof.email_sent_at ? 'Accepted by email provider' : 'Pending delivery'}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  className="text-sm underline"
                  href={`/api/admin/payment-proofs/${proof.id}/image`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View screenshot
                </a>
                <form action={reviewPaymentProof} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={proof.id} />
                  {['reviewed', 'rejected', 'pending'].map((status) => (
                    <button
                      key={status}
                      name="action"
                      value={status}
                      disabled={proof.status === status}
                      className="rounded border px-3 py-1 text-sm disabled:opacity-40"
                    >
                      {status === 'pending' ? 'Reopen' : status === 'reviewed' ? 'Mark reviewed' : 'Reject'}
                    </button>
                  ))}
                  {!proof.email_sent_at && (
                    <button name="action" value="email" className="rounded border px-3 py-1 text-sm">
                      Retry email
                    </button>
                  )}
                </form>
              </div>
            </article>
          ))}
          <nav aria-label="Payment proof pages" className="flex gap-4 text-sm">
            {page > 1 && <Link href={`?page=${page - 1}`}>Previous</Link>}
            {page * 25 < (count || 0) && <Link href={`?page=${page + 1}`}>Next</Link>}
          </nav>
        </>
      )}
    </div>
  );
}
