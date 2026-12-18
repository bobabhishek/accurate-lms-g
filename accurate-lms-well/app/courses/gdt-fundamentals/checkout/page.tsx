'use client';
import { FormEvent, Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { COURSES_ACCESS_CONFIG, getPurchasePlan } from '../../../lib/courses-access-config';
import { catalogCourses } from '../../../lib/data';
import LmsShell, { Panel } from '../../../components/LmsShell';
import SmartBackLink from '../../../components/SmartBackLink';

function CheckoutContent() {
  const params = useSearchParams(); const initial = params.get('plan') ?? 'gdt-fundamentals';
  const [planId, setPlanId] = useState(getPurchasePlan(initial) ? initial : 'gdt-fundamentals');
  const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [success, setSuccess] = useState(false);
  const plan = getPurchasePlan(planId); const title = planId === 'precisionStarter' ? COURSES_ACCESS_CONFIG.bundles.precisionStarter.label : catalogCourses.find((c) => c.id === planId)?.title ?? 'Course';
  async function submit(event: FormEvent) { event.preventDefault(); if (!confirm) { setConfirm(true); return; } if (busy || !plan) return; setBusy(true); setError(''); try { const r = await fetch('/api/courses/purchases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId }) }); const data = await r.json(); if (!r.ok) throw new Error(data.error); setSuccess(true); } catch (e) { setError(e instanceof Error ? e.message : 'Purchase could not be saved.'); } finally { setBusy(false); } }
  return <LmsShell><section className="mx-auto max-w-3xl px-4 py-10"><SmartBackLink fallbackHref="/courses" fallbackLabel="Back to courses"/><Panel className="mt-5 p-6"><h1 className="text-2xl font-semibold">Course checkout</h1><label className="mt-5 block text-sm">Choose course or bundle<select value={planId} onChange={(e) => { setPlanId(e.target.value); setConfirm(false); setSuccess(false); }} className="mt-1 h-11 w-full rounded-lg border p-2"><option value="gdt-fundamentals">GD&amp;T Fundamentals</option><option value="precisionStarter">{COURSES_ACCESS_CONFIG.bundles.precisionStarter.label}</option></select></label>
  <div className="mt-5 flex justify-between rounded-lg bg-slate-50 p-4"><span>{title}</span><strong>{COURSES_ACCESS_CONFIG.currencySymbol}{plan?.amount.toLocaleString('en-IN')}</strong></div>
  {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{success ? <p role="status" className="mt-4 text-sm text-emerald-700">Purchase saved. Course access is unlocked.</p> : <form onSubmit={submit} className="mt-5"><button disabled={busy} className="h-11 rounded-lg bg-[#14161A] px-5 font-medium text-white">{busy ? 'Saving…' : confirm ? COURSES_ACCESS_CONFIG.labels.confirmPurchase : COURSES_ACCESS_CONFIG.labels.pay}</button>{confirm && <p className="mt-2 text-sm">Confirm this mock purchase. No payment will be charged.</p>}</form>}
  </Panel></section></LmsShell>;
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutContent />
    </Suspense>
  );
}
