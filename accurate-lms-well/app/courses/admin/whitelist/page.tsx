'use client';

import Link from 'next/link';
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, LoaderCircle, Search, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import LmsShell, { Panel } from '../../../components/LmsShell';
import { catalogCourses } from '../../../lib/data';
import { canManageCourseWhitelist, COURSES_ACCESS_CONFIG } from '../../../lib/courses-access-config';
import { useAuth } from '../../../lib/auth-context';

type Entry = { email: string; courseIds: string[]; expiresAt?: string; addedBy: string; createdAt: string };
type Summary = { added: string[]; alreadyExisted: string[]; invalid: string[] };
type Toast = { id: number; message: string } | null;

const inputClass = 'mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#14161A] outline-none transition focus:border-[#C81E2B] focus:ring-2 focus:ring-[#C81E2B]/15';
const secondaryButtonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#14161A] transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55';
const primaryButtonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#14161A] px-4 text-sm font-semibold text-white transition hover:bg-[#292D33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55';

export default function CourseWhitelistPage() {
  const { role, user, isHydrated } = useAuth();
  const allowed = canManageCourseWhitelist(role, user?.communityRole);
  const isAdmin = user?.communityRole === COURSES_ACCESS_CONFIG.roles.admin;
  const [rows, setRows] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [showInvalid, setShowInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [csvName, setCsvName] = useState('');
  const csvInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/courses/whitelist', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRows(data.whitelist);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the whitelist.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (isHydrated && allowed) void load(); }, [isHydrated, allowed, load]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const visible = useMemo(
    () => rows.filter((row) => row.email.includes(search.trim().toLowerCase())),
    [rows, search],
  );
  const allCoursesId = COURSES_ACCESS_CONFIG.allCoursesWhitelistValue;
  const selectedCourses = courseIds.length ? courseIds : [allCoursesId];
  const selectedCount = courseIds.length || catalogCourses.length;

  async function add(event: FormEvent, bulk: boolean) {
    event.preventDefault();
    setEmailError('');
    setBulkError('');
    setError('');
    setSummary(null);
    if (!bulk && !email.trim()) {
      setEmailError('Enter an email address.');
      return;
    }
    if (bulk && !bulkText.trim()) {
      setBulkError('Paste email addresses or choose a CSV file.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/courses/whitelist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...(bulk ? { bulkText } : { email }), courseIds: selectedCourses, expiresAt: expiresAt || undefined }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setSummary(data.summary);
      setShowInvalid(false);
      if (data.summary.invalid.length) setBulkError('Some addresses need attention. Review the result summary below.');
      if (!bulk && data.summary.invalid.length) setEmailError('That address could not be added. Check the result summary below.');
      if (data.summary.added.length) setToast({ id: Date.now(), message: `Added ${data.summary.added.length} email address${data.summary.added.length === 1 ? '' : 'es'}.` });
      setEmail('');
      setBulkText('');
      setCsvName('');
      if (csvInputRef.current) csvInputRef.current.value = '';
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not add whitelist access.';
      bulk ? setBulkError(message) : setEmailError(message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(entry: Entry) {
    if (!window.confirm(`Remove whitelist access for ${entry.email}?`)) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/courses/whitelist?email=${encodeURIComponent(entry.email)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await load();
      setToast({ id: Date.now(), message: data.removed ? `Removed access for ${entry.email}.` : 'No matching access entry was found.' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove whitelist entry.');
    } finally {
      setBusy(false);
    }
  }

  const changeCourse = (id: string) => setCourseIds((current) =>
    id === allCoursesId ? [] : current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
  );

  async function readCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBulkText(await file.text());
    setCsvName(file.name);
    setBulkError('');
  }

  function clearCsv() {
    setCsvName('');
    setBulkText('');
    if (csvInputRef.current) csvInputRef.current.value = '';
  }

  function courseNames(entry: Entry) {
    if (entry.courseIds.includes(allCoursesId)) return ['All courses'];
    return entry.courseIds.map((id) => catalogCourses.find((course) => course.id === id)?.title ?? id);
  }

  function expiryStatus(entry: Entry) {
    if (!entry.expiresAt) return { label: 'No expiry', expired: false };
    const expired = new Date(entry.expiresAt).getTime() <= Date.now();
    return { label: expired ? 'Expired' : 'Active', expired };
  }

  return (
    <LmsShell>
      <section className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:py-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/manager" className="inline-flex min-h-11 items-center text-sm font-medium text-[#4E5563] hover:text-[#14161A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B]">
              ← Back to dashboard
            </Link>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#14161A]">{COURSES_ACCESS_CONFIG.whitelistLabels.title}</h1>
            <p className="mt-1 text-sm text-[#4E5563]">Grant selected course access by email, with an optional expiry date.</p>
          </div>
          {isAdmin && <Link href={COURSES_ACCESS_CONFIG.routes.adminExemptions} className={secondaryButtonClass}>Fee exemption approvals</Link>}
        </header>

        {!isHydrated ? (
          <Panel className="p-8 text-center text-sm text-[#687080]">Loading access…</Panel>
        ) : !allowed ? (
          <Panel className="p-8 text-center text-sm text-[#687080]">You do not have access to manage the course whitelist.</Panel>
        ) : (
          <>
            {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={() => void load()} className="min-h-10 rounded-lg border border-red-300 bg-white px-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">Retry</button></div>}

            <Panel className="space-y-6 p-4 sm:p-6">
              <section aria-labelledby="step-courses">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-100 pb-3">
                  <div><p className="font-mono text-[10px] uppercase tracking-widest text-[#C81E2B]">Step 1</p><h2 id="step-courses" className="mt-1 text-base font-semibold text-[#14161A]">Choose courses</h2></div>
                  <p className="text-xs text-[#687080]">{selectedCount} of {catalogCourses.length} selected</p>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-[#C81E2B]/20 ${courseIds.length === 0 ? 'border-[#C81E2B]/40 bg-rose-50/50 text-[#14161A]' : 'border-slate-200 bg-white text-[#4E5563] hover:bg-slate-50'}`}>
                    <input type="checkbox" checked={!courseIds.length} onChange={() => setCourseIds([])} className="h-4 w-4 accent-[#C81E2B]" />All courses
                  </label>
                  {catalogCourses.map((course) => <label key={course.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition focus-within:ring-2 focus-within:ring-[#C81E2B]/20 ${courseIds.includes(course.id) ? 'border-[#C81E2B]/40 bg-rose-50/50 text-[#14161A]' : 'border-slate-200 bg-white text-[#4E5563] hover:bg-slate-50'}`}>
                    <input type="checkbox" checked={courseIds.includes(course.id)} onChange={() => changeCourse(course.id)} className="h-4 w-4 accent-[#C81E2B]" />{course.title}
                  </label>)}
                </div>
              </section>

              <section aria-labelledby="step-expiry">
                <div className="border-b border-slate-100 pb-3"><p className="font-mono text-[10px] uppercase tracking-widest text-[#C81E2B]">Step 2</p><h2 id="step-expiry" className="mt-1 text-base font-semibold text-[#14161A]">Choose expiry (optional)</h2></div>
                <label htmlFor="whitelist-expiry" className="mt-3 block max-w-sm text-sm font-medium text-[#14161A]">Expiry date</label>
                <input id="whitelist-expiry" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={`${inputClass} max-w-sm`} />
                <p className="mt-1.5 text-xs text-[#687080]">Leave blank to grant access without an expiry date.</p>
              </section>

              <section aria-labelledby="step-emails">
                <div className="border-b border-slate-100 pb-3"><p className="font-mono text-[10px] uppercase tracking-widest text-[#C81E2B]">Step 3</p><h2 id="step-emails" className="mt-1 text-base font-semibold text-[#14161A]">Add emails</h2></div>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <form onSubmit={(event) => void add(event, false)} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-[#FBFBFC] p-4 sm:p-5">
                    <div><h3 className="font-semibold text-[#14161A]">Add one email</h3><p className="mt-1 text-xs text-[#687080]">Grant access to a single email address.</p></div>
                    <div><label htmlFor="whitelist-email" className="text-sm font-medium text-[#14161A]">Email address</label><input id="whitelist-email" type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setEmailError(''); }} aria-invalid={Boolean(emailError)} aria-describedby="email-help email-error" placeholder="name@example.com" className={inputClass} /><p id="email-help" className="mt-1.5 text-xs text-[#687080]">The user’s signed-in account email will receive this course access.</p>{emailError && <p id="email-error" role="alert" className="mt-1 text-xs font-medium text-red-700">{emailError}</p>}</div>
                    <button type="submit" disabled={busy} className={`${primaryButtonClass} mt-auto self-start`}>{busy ? <><LoaderCircle className="h-4 w-4 animate-spin" />Adding…</> : COURSES_ACCESS_CONFIG.whitelistLabels.add}</button>
                  </form>

                  <form onSubmit={(event) => void add(event, true)} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-[#FBFBFC] p-4 sm:p-5">
                    <div><h3 className="font-semibold text-[#14161A]">Bulk add</h3><p className="mt-1 text-xs text-[#687080]">Paste addresses or upload a CSV file.</p></div>
                    <div><label htmlFor="whitelist-bulk" className="text-sm font-medium text-[#14161A]">Email addresses</label><textarea id="whitelist-bulk" required value={bulkText} onChange={(e) => { setBulkText(e.target.value); setBulkError(''); }} rows={4} aria-invalid={Boolean(bulkError)} aria-describedby="bulk-help bulk-error" placeholder="One email per line or comma separated" className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-[#14161A] outline-none transition focus:border-[#C81E2B] focus:ring-2 focus:ring-[#C81E2B]/15" /><p id="bulk-help" className="mt-1.5 text-xs text-[#687080]">Up to {COURSES_ACCESS_CONFIG.maxWhitelistEmailsPerBulkUpload} unique addresses per upload.</p>{bulkError && <p id="bulk-error" role="alert" className="mt-1 text-xs font-medium text-red-700">{bulkError}</p>}</div>
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2.5">{csvName ? <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-700" /> : <Upload className="h-4 w-4 shrink-0 text-[#687080]" />}<span className="truncate text-xs text-[#4E5563]">{csvName || 'CSV file (optional)'}</span></div><div className="flex items-center gap-3"><button type="button" onClick={() => csvInputRef.current?.click()} className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#14161A] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B]">Choose CSV file</button>{csvName && <button type="button" onClick={clearCsv} className="min-h-10 text-xs font-medium text-[#4E5563] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B]">Remove file</button>}</div></div>
                      <input ref={csvInputRef} type="file" accept=".csv,text/csv" onChange={(event) => void readCsv(event)} className="sr-only" aria-label="Choose CSV file" />
                    </div>
                    <button type="submit" disabled={busy} className={`${secondaryButtonClass} mt-auto self-start`}>{busy ? <><LoaderCircle className="h-4 w-4 animate-spin" />Adding…</> : COURSES_ACCESS_CONFIG.whitelistLabels.bulk}</button>
                  </form>
                </div>
              </section>
            </Panel>

            {summary && <div role="status" className={`rounded-xl border px-4 py-4 ${summary.invalid.length ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
              <div className="flex items-start justify-between gap-3"><div className="flex items-start gap-2.5"><CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${summary.invalid.length ? 'text-amber-700' : 'text-emerald-700'}`} /><div><p className="text-sm font-semibold text-[#14161A]">Bulk add results</p><div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-medium text-emerald-800">Added · {summary.added.length}</span><span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-[#4E5563]">Already existed · {summary.alreadyExisted.length}</span><span className={`rounded-full border bg-white px-3 py-1 text-xs font-medium ${summary.invalid.length ? 'border-amber-300 text-amber-800' : 'border-slate-200 text-[#4E5563]'}`}>Invalid · {summary.invalid.length}</span></div>{summary.invalid.length > 0 && <details open={showInvalid} onToggle={(event) => setShowInvalid(event.currentTarget.open)} className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-amber-900">Review invalid values</summary><ul className="mt-2 list-inside list-disc break-all text-xs text-amber-900">{summary.invalid.map((value, index) => <li key={`${value}-${index}`}>{value}</li>)}</ul></details>}</div></div><button type="button" onClick={() => setSummary(null)} aria-label="Dismiss result summary" className="rounded-lg p-1 text-[#687080] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B]"><X className="h-4 w-4" /></button></div>
            </div>}

            <Panel className="overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5"><div><h2 className="font-semibold text-[#14161A]">Whitelist <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-[#4E5563]">{rows.length}</span></h2><p className="mt-1 text-xs text-[#687080]">Email access assignments</p></div><label className="relative w-full sm:w-64"><span className="sr-only">Search whitelist by email</span><Search className="absolute left-3 top-3 h-4 w-4 text-[#687080]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search emails" className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#C81E2B] focus:ring-2 focus:ring-[#C81E2B]/15" /></label></div>
              {loading ? <div className="space-y-3 p-4 sm:p-5" aria-label="Loading whitelist">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-[72px] animate-pulse rounded-xl bg-slate-100" />)}</div> : visible.length === 0 ? <div className="px-5 py-12 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100"><ShieldCheck className="h-5 w-5 text-[#687080]" /></div><p className="mt-3 text-sm font-semibold text-[#14161A]">{search ? 'No matching emails.' : 'No emails yet. Add one above.'}</p><p className="mt-1 text-xs text-[#687080]">{search ? 'Try a different email search.' : 'New access entries will appear here.'}</p></div> : <>
                <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1.5fr)_minmax(100px,0.8fr)_minmax(100px,0.7fr)_auto] gap-4 bg-slate-50 px-5 py-3 text-[10px] font-semibold uppercase tracking-wide text-[#687080] md:grid"><span>Email</span><span>Courses</span><span>Expiry</span><span>Added by</span><span>Actions</span></div>
                <div className="divide-y divide-slate-100">{visible.map((row) => { const expiry = expiryStatus(row); return <div key={row.email} className="grid gap-3 p-4 sm:p-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.5fr)_minmax(100px,0.8fr)_minmax(100px,0.7fr)_auto] md:items-center md:gap-4">
                  <div className="min-w-0"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#687080] md:hidden">Email</p><p className="break-all text-sm font-medium text-[#14161A]">{row.email}</p></div>
                  <div><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#687080] md:hidden">Courses</p><div className="flex flex-wrap gap-1.5">{courseNames(row).map((name) => <span key={name} className="max-w-full break-words rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-medium text-[#4E5563]">{name}</span>)}</div></div>
                  <div><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#687080] md:hidden">Expiry</p>{!row.expiresAt ? <span className="text-xs text-[#687080]">No expiry</span> : <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${expiry.expired ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800'}`}>{expiry.label} · {new Date(row.expiresAt).toLocaleDateString()}</span>}</div>
                  <div><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#687080] md:hidden">Added by</p><span className="break-all text-xs text-[#4E5563]">{row.addedBy}</span></div>
                  <div className="flex justify-end"><button type="button" disabled={busy} onClick={() => void remove(row)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-55"><Trash2 className="h-3.5 w-3.5" />{COURSES_ACCESS_CONFIG.whitelistLabels.remove}</button></div>
                </div>; })}</div>
              </>}
            </Panel>
          </>
        )}
        {toast && <div key={toast.id} role="status" className="fixed bottom-5 right-5 z-50 flex max-w-[calc(100vw-2.5rem)] items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-[#14161A] shadow-lg"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />{toast.message}</div>}
      </section>
    </LmsShell>
  );
}
