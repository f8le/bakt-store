import Icon from '@/components/Icon';
import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import { userClient } from '@/lib/supabase/server';
import { listReviews, type Product } from '@/lib/storefront';
import { reviewState } from '@/lib/reviews';
import Stars from './Stars';
import ReviewForm from './ReviewForm';

export default async function ProductReviews({ p }: { p: Product }) {
  const [reviews, user] = await Promise.all([listReviews(p.id), currentUser()]);
  const state = user ? await reviewState(await userClient(), user.id, p.id) : null;
  return (
    <section id="reviews" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-bold">التقييمات</h2>
        {p.rating_count > 0 && (
          <span className="flex items-center gap-2 text-sm text-neutral-500">
            <Stars value={Number(p.rating_avg)} /> <b className="text-neutral-900">{Number(p.rating_avg).toFixed(1)}</b> ({p.rating_count} تقييم)
          </span>
        )}
      </div>

      {state?.canReview || state?.mine ? <ReviewForm productId={p.id} initial={state.mine} />
        : !user ? <p className="text-sm text-neutral-500">اشترِ المنتج ثم <Link href={`/login?next=/products/${p.slug}`} className="text-accent hover:underline">سجّل الدخول</Link> لتقييمه.</p>
        : <p className="text-sm text-neutral-500">التقييم متاح لمن اشترى المنتج.</p>}

      {reviews.length === 0 ? <p className="card p-6 text-center text-sm text-neutral-500">لا توجد تقييمات بعد.</p> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id} className="card space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-brand/15 text-sm font-bold text-accent">{r.reviewer.slice(0, 1)}</span>
                  <div className="leading-tight">
                    <div className="text-sm font-semibold">{r.reviewer}</div>
                    <div className="flex items-center gap-1 text-[11px] text-green-700"><Icon name="seal-check" className="h-3.5 w-3.5" /> مشترٍ موثّق</div>
                  </div>
                </div>
                <Stars value={r.rating} />
              </div>
              {r.comment && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-neutral-700">{r.comment}</p>}
              <div className="text-[11px] text-neutral-400">{new Date(r.created_at).toLocaleDateString('ar-SA-u-nu-latn')}{r.edited && ' · معدّل'}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
