'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import LmsShell, { Panel } from '../../../components/LmsShell';
import { useAuth } from '../../../lib/auth-context';
import { canManageCourseWhitelist } from '../../../lib/courses-access-config';

type RequestItem = { id: string; userId: string; courseId: string; name: string; reason: string; organization?: string; status: string };
export default function AdminExemptionsPage() {
  const { role, user } = useAuth();
  const canManageWhitelist = canManageCourseWhitelist(role, user?.communityRole);
  const [rows, setRows] = useState<RequestItem[]>([]); const [error, setError] = useState(''); const [busy, setBusy] = useState('');
  const load = () => fetch('/api/courses/exemptions').then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setRows(d.exemptions); }).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, []);
  async function decide(id: string, status: 'approved' | 'rejected') { setBusy(id); try { const r = await fetch('/api/courses/exemptions', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setRows((prev) => prev.map((row) => row.id === id ? d.request : row)); } catch (e) { setError(e instanceof Error ? e.message : 'Decision failed.'); } finally { setBusy(''); } }
  return <LmsShell><section className="mx-auto max-w-4xl px-4 py-10"><div className="flex flex-wrap justify-between gap-3"><Link href="/courses" className="text-sm">← Courses</Link>{canManageWhitelist && <Link href="/courses/admin/whitelist" className="text-sm underline">Manage course whitelist</Link>}</div><h1 className="my-5 text-2xl font-semibold">Fee exemption requests</h1>{error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}<div className="space-y-3">{rows.length ? rows.map((row) => <Panel key={row.id} className="p-5"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold">{row.courseId} · {row.name}</h2><p className="text-xs text-slate-500">User {row.userId}{row.organization ? ` · ${row.organization}` : ''} · {row.status}</p><p className="mt-3 text-sm">{row.reason}</p></div>{row.status === 'pending' && <div className="flex gap-2"><button disabled={Boolean(busy)} onClick={() => void decide(row.id, 'approved')} className="h-10 rounded bg-emerald-700 px-3 text-sm text-white">Approve</button><button disabled={Boolean(busy)} onClick={() => void decide(row.id, 'rejected')} className="h-10 rounded border px-3 text-sm">Reject</button></div>}</div></Panel>) : <Panel className="p-8 text-center text-sm text-slate-600">No exemption requests.</Panel>}</div></section></LmsShell>;
}
