'use client';
import { FormEvent, useEffect, useState } from 'react';
import LmsShell, { Panel } from '../../components/LmsShell';
import { catalogCourses } from '../../lib/data';
import { useAuth } from '../../lib/auth-context';

export default function FeeExemptionPage() {
  const { user } = useAuth(); const [courseId, setCourseId] = useState('gdt-fundamentals');
  const [items, setItems] = useState<{ id: string; courseId: string; status: string; createdAt: string }[]>([]);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  useEffect(() => { fetch('/api/courses/exemptions').then((r) => r.json()).then((d) => setItems(d.exemptions ?? [])).catch(() => setError('Could not load exemption requests.')); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setError(''); const f = new FormData(event.currentTarget);
    try { const r = await fetch('/api/courses/exemptions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId, name: f.get('name'), reason: f.get('reason'), organization: f.get('organization') }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setItems((prev) => [d.request, ...prev.filter((i) => i.id !== d.request.id)]); setDone(true); event.currentTarget.reset(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Request could not be sent.'); } finally { setBusy(false); }
  }
  return <LmsShell><section className="mx-auto max-w-3xl px-4 py-10"><Panel className="p-6"><h1 className="text-2xl font-semibold">Request a fee exemption</h1><p className="mt-2 text-sm text-[#4E5563]">Signed in as {user?.email ?? 'your account'}.</p>
    <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm">Course<select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="mt-1 h-11 w-full rounded-lg border p-2">{catalogCourses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
    <label className="block text-sm">Name<input required name="name" maxLength={100} className="mt-1 h-11 w-full rounded-lg border p-2" /></label><label className="block text-sm">Organization (optional)<input name="organization" maxLength={160} className="mt-1 h-11 w-full rounded-lg border p-2" /></label><label className="block text-sm">Reason<textarea required name="reason" minLength={10} maxLength={2000} rows={4} className="mt-1 w-full rounded-lg border p-2" /></label>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}{done && <p role="status" className="text-sm text-emerald-700">Request saved. Access remains locked until approved.</p>}<button disabled={busy} className="h-11 rounded-lg bg-[#14161A] px-5 text-white">{busy ? 'Submitting…' : 'Submit request'}</button></form>
    <h2 className="mt-8 font-semibold">Your requests</h2>{items.length ? items.map((i) => <p key={i.id} className="mt-2 rounded border p-3 text-sm">{catalogCourses.find((c) => c.id === i.courseId)?.title ?? i.courseId} · {i.status}</p>) : <p className="mt-2 text-sm text-[#687080]">No requests yet.</p>}</Panel></section></LmsShell>;
}
