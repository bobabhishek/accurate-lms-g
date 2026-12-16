'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Download,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AdminPageHeader,
  CertificateBadge,
  PracticalBadge,
} from '../../components/AdminUi';
import { downloadCsv } from '../../lib/csv-export';
import {
  courses,
  type AdminPolicySettings,
  type AuditLogCategory,
  type Student,
} from '../../lib/data';
import { useManagerStore } from '../../lib/manager-store';

type CertTab = 'all' | 'pending_approval' | 'issued' | 'hold_revoked';
type AuditFilter = 'all' | AuditLogCategory;

export default function ReportsAndAuditsPage() {
  const {
    students,
    policies,
    auditLogs,
    hasCustomChanges,
    updateCertificateStatus,
    verifyPractical,
    updatePolicies,
    recordExport,
    resetDemoData,
  } = useManagerStore();

  const activeCourse = courses[0];
  const releasedCount = activeCourse.lessons.filter((l) => l.state !== 'locked').length;

  const [certTab, setCertTab] = useState<CertTab>('all');
  const [auditFilter, setAuditFilter] = useState<AuditFilter>('all');
  const [auditQuery, setAuditQuery] = useState('');
  const [verifyStudent, setVerifyStudent] = useState<Student | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  // Local editable policy draft synced with global policy state
  const [draftPolicies, setDraftPolicies] = useState<AdminPolicySettings>(policies);

  useEffect(() => {
    setDraftPolicies(policies);
  }, [policies]);

  useEffect(() => {
    if (!verifyStudent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVerifyStudent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [verifyStudent]);

  const certCandidates = useMemo(
    () =>
      students.filter(
        (s) =>
          s.certificateStatus !== 'in_progress' ||
          (s.progress['gdt-fundamentals'] ?? 0) >= 60,
      ),
    [students],
  );

  const filteredCertificates = useMemo(() => {
    return certCandidates.filter((s) => {
      if (certTab === 'pending_approval') return s.certificateStatus === 'pending_approval';
      if (certTab === 'issued') return s.certificateStatus === 'issued';
      if (certTab === 'hold_revoked') {
        return s.certificateStatus === 'hold' || s.certificateStatus === 'revoked';
      }
      return true;
    });
  }, [certCandidates, certTab]);

  const filteredLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (auditFilter !== 'all' && entry.category !== auditFilter) return false;
      if (!q) return true;
      return (
        entry.code.toLowerCase().includes(q) ||
        entry.actor.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditFilter, auditQuery]);

  const handleExportAuditLog = () => {
    const headers = ['Timestamp', 'Event Code', 'Category', 'Actor', 'Target', 'Details', 'Outcome'];
    const rows = auditLogs.map((a) => [
      a.timestamp,
      a.code,
      a.category,
      a.actor,
      a.target,
      a.details,
      a.outcome,
    ]);
    downloadCsv('acqe-iso-audit-log.csv', headers, rows);
    recordExport('ISO 9001 Training Audit Trail', rows.length);
    setNotice(`Downloaded ISO Audit Trail (${rows.length} events).`);
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();
    updatePolicies(draftPolicies);
    setNotice(
      `Saved assessment policy (${draftPolicies.passPercentage}% pass score, ${draftPolicies.standardBaseline}) and recorded change in audit ledger.`,
    );
  };

  const policiesDirty =
    draftPolicies.passPercentage !== policies.passPercentage ||
    draftPolicies.maxQuizAttempts !== policies.maxQuizAttempts ||
    draftPolicies.sequentialUnlock !== policies.sequentialUnlock ||
    draftPolicies.standardBaseline !== policies.standardBaseline ||
    draftPolicies.practicalRequired !== policies.practicalRequired;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6 sm:space-y-8">
      <AdminPageHeader
        eyebrow="Management console · Policies & certificates"
        title="Certificates, Compliance & Policy Configuration"
        description="Configure the Gate-Pass qualifying pass percentage (default 80%), authorize company certificates, and export ISO 9001 audit logs."
        notice={notice}
        actions={
          <>
            {hasCustomChanges && (
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setNotice('Restored baseline cohort data, policies, and audit ledger.');
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#4E5563] hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#6B7280]" strokeWidth={1.5} />
                Reset Demo State
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#14161A] hover:bg-slate-50 transition-colors"
            >
              <Printer className="h-3.5 w-3.5 text-[#6B7280]" strokeWidth={1.5} />
              Print Report
            </button>

            <button
              type="button"
              onClick={handleExportAuditLog}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white hover:bg-[#C81E2B] transition-colors"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              Export Audit Log (.csv)
            </button>
          </>
        }
      />

      {/* ── Section 1: Certificate Issuance & Verification Queue ── */}
      <section
        id="certificates"
        className="scroll-mt-20 rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-5 sm:px-6 py-4">
          <div>
            <span className="text-xs font-medium text-[#C81E2B]">
              Issuance and verification
            </span>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
              Certificate Approval Queue
            </h2>
          </div>

                  <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-1 w-fit print:hidden">
            {(
              [
                ['all', `All (${certCandidates.length})`],
                [
                  'pending_approval',
                  `Pending (${certCandidates.filter((s) => s.certificateStatus === 'pending_approval').length})`,
                ],
                ['issued', `Issued (${certCandidates.filter((s) => s.certificateStatus === 'issued').length})`],
                [
                  'hold_revoked',
                  `Hold / Revoked (${
                    certCandidates.filter((s) => s.certificateStatus === 'hold' || s.certificateStatus === 'revoked')
                      .length
                  })`,
                ],
              ] as [CertTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCertTab(id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                  certTab === id ? 'bg-white text-[#14161A] shadow-sm' : 'text-[#4E5563] hover:text-[#14161A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 md:hidden">
          {filteredCertificates.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-slate-600">
              No certificate records match this filter.
            </p>
          ) : (
            filteredCertificates.map((s) => {
              const done = s.completedLessons['gdt-fundamentals']?.length ?? 0;
              const score = s.scores['gdt-fundamentals'] ?? 0;
              const meetsRules =
                done >= 8 &&
                score >= policies.passPercentage &&
                (!policies.practicalRequired || s.practicalStatus === 'verified');

              return (
                <article key={s.id} className="space-y-3 p-4">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all font-mono text-[11px] font-bold text-slate-700">
                        {s.certificateId ?? 'Pending ID'}
                      </p>
                      <h3 className="mt-1 break-words text-sm font-bold text-slate-900">{s.name}</h3>
                      <p className="text-[11px] text-slate-600">
                        {s.role} · {s.batchId}
                      </p>
                    </div>
                    <CertificateBadge status={s.certificateStatus} />
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-[10px] text-slate-500">Chapters</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                        {done}/{releasedCount}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-[10px] text-slate-500">Score average</p>
                      <p className={`mt-0.5 font-mono font-bold tabular-nums ${
                        score >= policies.passPercentage ? 'text-emerald-700' : 'text-[#C81E2B]'
                      }`}>
                        {score}%
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <PracticalBadge status={s.practicalStatus} />
                    {s.practicalStatus !== 'verified' && (
                      <button
                        type="button"
                        onClick={() => {
                          verifyPractical(s.id);
                          setNotice(`Verified practical rubric for ${s.name}.`);
                        }}
                        className="text-[11px] font-medium text-[#C81E2B] hover:underline print:hidden"
                      >
                        Verify practical
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 print:hidden">
                    {(s.certificateStatus === 'pending_approval' ||
                      s.certificateStatus === 'hold' ||
                      s.certificateStatus === 'revoked' ||
                      (s.certificateStatus === 'in_progress' && meetsRules)) && (
                      <button
                        type="button"
                        onClick={() => {
                          updateCertificateStatus(s.id, 'issued');
                          setNotice(`Approved and issued certificate for ${s.name}.`);
                        }}
                        className="min-h-9 rounded-lg bg-[#14161A] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#C81E2B] transition-colors"
                      >
                        {s.certificateStatus === 'revoked' ? 'Reinstate' : 'Approve & Issue'}
                      </button>
                    )}
                    {s.certificateStatus === 'issued' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setVerifyStudent(s)}
                          className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
                        >
                          Verify View
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateCertificateStatus(s.id, 'revoked');
                            setNotice(`Revoked certificate ${s.certificateId ?? ''} for ${s.name}.`);
                          }}
                          className="min-h-9 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-[#C81E2B] hover:bg-rose-100 transition-colors"
                        >
                          Revoke
                        </button>
                      </>
                    )}
                    {s.certificateStatus === 'pending_approval' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateCertificateStatus(s.id, 'hold');
                          setNotice(`Placed certificate issuance on hold for ${s.name}.`);
                        }}
                        className="min-h-9 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-[#4E5563] hover:bg-[#F5F6F8] transition-colors"
                      >
                        Hold
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-[#6B7280]">
                <th className="py-3 pl-6 pr-3">Certificate ID</th>
                <th className="py-3 px-3">Student &amp; Batch</th>
                <th className="py-3 px-3 text-right">Chapters</th>
                <th className="py-3 px-3 text-right">Score Avg</th>
                <th className="py-3 px-3">Practical</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-6 text-right print:hidden">Governance Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCertificates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-xs text-slate-600">
                    No certificate records match this filter.
                  </td>
                </tr>
              ) : (
                filteredCertificates.map((s) => {
                  const done = s.completedLessons['gdt-fundamentals']?.length ?? 0;
                  const score = s.scores['gdt-fundamentals'] ?? 0;
                  const meetsRules =
                    done >= 8 &&
                    score >= policies.passPercentage &&
                    (!policies.practicalRequired || s.practicalStatus === 'verified');

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 pl-6 pr-3 font-mono text-[11px] font-bold text-slate-800 whitespace-nowrap">
                        {s.certificateId ?? 'Pending ID'}
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-bold text-slate-900">{s.name}</p>
                        <p className="text-[11px] text-slate-600">
                          {s.role} · {s.batchId}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-slate-800 tabular-nums">
                        {done}/{releasedCount}
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums">
                        <span
                          className={`font-bold ${
                            score >= policies.passPercentage ? 'text-emerald-700' : 'text-[#C81E2B]'
                          }`}
                        >
                          {score}%
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2">
                          <PracticalBadge status={s.practicalStatus} />
                          {s.practicalStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => {
                                verifyPractical(s.id);
                                setNotice(`Verified practical rubric for ${s.name}.`);
                              }}
                              className="text-[11px] font-medium text-[#C81E2B] hover:underline print:hidden"
                            >
                              Verify
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <CertificateBadge status={s.certificateStatus} />
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap print:hidden">
                        <div className="inline-flex items-center gap-1.5">
                          {(s.certificateStatus === 'pending_approval' ||
                            s.certificateStatus === 'hold' ||
                            s.certificateStatus === 'revoked' ||
                            (s.certificateStatus === 'in_progress' && meetsRules)) && (
                            <button
                              type="button"
                              onClick={() => {
                                updateCertificateStatus(s.id, 'issued');
                                setNotice(`Approved and issued certificate for ${s.name}.`);
                              }}
                              className="rounded-lg bg-[#14161A] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#C81E2B] transition-colors"
                            >
                              {s.certificateStatus === 'revoked' ? 'Reinstate' : 'Approve & Issue'}
                            </button>
                          )}

                          {s.certificateStatus === 'issued' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setVerifyStudent(s)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B] transition-colors"
                              >
                                Verify View
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  updateCertificateStatus(s.id, 'revoked');
                                  setNotice(`Revoked certificate ${s.certificateId ?? ''} for ${s.name}.`);
                                }}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-medium text-[#C81E2B] hover:bg-rose-100 transition-colors"
                              >
                                Revoke
                              </button>
                            </>
                          )}

                          {s.certificateStatus === 'pending_approval' && (
                            <button
                              type="button"
                              onClick={() => {
                                updateCertificateStatus(s.id, 'hold');
                                setNotice(`Placed certificate issuance on hold for ${s.name}.`);
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-[#4E5563] hover:bg-[#F5F6F8] transition-colors"
                            >
                              Hold
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Section 2: Assessment & Certification Rules ── */}
      <section
        id="policies"
        className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="border-b border-slate-100 pb-4">
          <span className="text-xs font-medium text-[#C81E2B]">
            Live rubric configuration
          </span>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
            Assessment &amp; Certification Rules
          </h2>
          <p className="mt-1 text-xs text-[#4E5563]">
            Changes immediately sync across Gate-Pass exams, optional checks, Talent Selection scoring, and Certificate eligibility.
          </p>
        </div>

        <form onSubmit={handleSavePolicies} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="policy-pass" className="block text-xs font-semibold text-[#14161A] mb-1.5">
                Qualifying Quiz &amp; Gate-Pass Score
              </label>
              <select
                id="policy-pass"
                value={draftPolicies.passPercentage}
                onChange={(e) =>
                  setDraftPolicies((p) => ({ ...p, passPercentage: Number(e.target.value) }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-[#14161A] outline-none focus:border-[#C81E2B] tabular-nums"
              >
                <option value={65}>65% (Foundation)</option>
                <option value={70}>70% (Minimum Competency)</option>
                <option value={75}>75% (Standard Technical)</option>
                <option value={80}>80% (ASME Recommended · Default)</option>
                <option value={85}>85% (Strict Aerospace Rubric)</option>
                <option value={90}>90% (Mastery Threshold)</option>
              </select>
            </div>

            <div>
              <label htmlFor="policy-attempts" className="block text-xs font-bold text-slate-700 mb-1.5">
                Max Quiz Attempts
              </label>
              <select
                id="policy-attempts"
                value={draftPolicies.maxQuizAttempts}
                onChange={(e) =>
                  setDraftPolicies((p) => ({ ...p, maxQuizAttempts: Number(e.target.value) }))
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-[#C81E2B]"
              >
                <option value={2}>2 Attempts (Before Remediation)</option>
                <option value={3}>3 Attempts</option>
                <option value={0}>Unlimited Practice Attempts</option>
              </select>
            </div>

            <div>
              <label htmlFor="policy-standard" className="block text-xs font-bold text-slate-700 mb-1.5">
                Governing Standard Baseline
              </label>
              <select
                id="policy-standard"
                value={draftPolicies.standardBaseline}
                onChange={(e) =>
                  setDraftPolicies((p) => ({
                    ...p,
                    standardBaseline: e.target.value as AdminPolicySettings['standardBaseline'],
                  }))
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-[#C81E2B]"
              >
                <option value="ASME Y14.5-2018 (R2024)">ASME Y14.5-2018 (R2024)</option>
                <option value="ISO 1101 GPS">ISO 1101 GPS</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 border-t border-slate-100 pt-4">
            <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-slate-900">Sequential Chapter Unlock</p>
                <p className="text-[11.5px] text-slate-600">
                  Require passing the active chapter quiz before unlocking the next video lesson.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draftPolicies.sequentialUnlock}
                onChange={(e) =>
                  setDraftPolicies((p) => ({ ...p, sequentialUnlock: e.target.checked }))
                }
                className="mt-1 h-4 w-4 accent-[#C81E2B]"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-slate-900">Require Practical Evaluation for Certificate</p>
                <p className="text-[11.5px] text-slate-600">
                  Mandate instructor sign-off on the drawing interpretation rubric before issuing certificates.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draftPolicies.practicalRequired}
                onChange={(e) =>
                  setDraftPolicies((p) => ({ ...p, practicalRequired: e.target.checked }))
                }
                className="mt-1 h-4 w-4 accent-[#C81E2B]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 print:hidden">
            <span className="text-xs text-slate-600">
              {policiesDirty ? 'Unsaved policy changes' : 'Synced with active cohort'}
            </span>
            <button
              type="submit"
              disabled={!policiesDirty}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#14161A] px-5 text-xs font-medium text-white hover:bg-[#C81E2B] disabled:opacity-45 disabled:hover:bg-[#14161A] transition-colors"
            >
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Save Policy Changes
            </button>
          </div>
        </form>
      </section>

      {/* ── Section 3: ISO 9001 Administrative Audit Ledger ── */}
      <section
        id="audit-log"
        className="scroll-mt-20 rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 px-5 sm:px-6 py-4">
          <div>
            <span className="text-xs font-medium text-[#C81E2B]">
              ISO 9001 traceability
            </span>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#14161A]">
              Administrative Audit Trail
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200/80 bg-[#F5F6F8] p-1">
              {(
                [
                  ['all', 'All'],
                  ['certificates', 'Certificates'],
                  ['assessments', 'Assessments'],
                  ['enrollments', 'Enrollments'],
                  ['policies', 'Policies'],
                  ['exports', 'Exports'],
                ] as [AuditFilter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAuditFilter(id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    auditFilter === id ? 'bg-white text-[#14161A] shadow-sm' : 'text-[#4E5563] hover:text-[#14161A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#687080]" strokeWidth={1.5} />
              <input
                type="text"
                aria-label="Filter audit events"
                placeholder="Search audit events"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200/90 bg-[#F5F6F8] pl-8 pr-3 text-xs text-[#14161A] placeholder:text-[#687080] outline-none focus:border-[#C81E2B] focus:bg-white transition-colors"
              />
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 md:hidden">
          {filteredLogs.map((entry) => {
            const outcomeStyles =
              entry.outcome === 'verified'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : entry.outcome === 'flagged'
                ? 'border-rose-200 bg-rose-50 text-[#C81E2B]'
                : 'border-amber-200 bg-amber-50 text-amber-800';

            return (
              <article key={entry.id} className="space-y-2.5 px-4 py-3.5">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-mono text-[11px] font-bold text-slate-800">
                      {entry.code}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-600 tabular-nums">
                      {entry.timestamp}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold capitalize ${outcomeStyles}`}
                  >
                    {entry.outcome}
                  </span>
                </div>
                <div className="grid min-w-0 grid-cols-2 gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#687080]">Actor</p>
                    <p className="break-words font-semibold text-slate-800">{entry.actor}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#687080]">Target</p>
                    <p className="break-words font-bold text-slate-900">{entry.target}</p>
                  </div>
                </div>
                <p className="break-words text-xs leading-relaxed text-slate-600">{entry.details}</p>
              </article>
            );
          })}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-[#6B7280]">
                <th className="py-3 pl-6 pr-3">Timestamp</th>
                <th className="py-3 px-3">Event Code</th>
                <th className="py-3 px-3">Actor</th>
                <th className="py-3 px-3">Target</th>
                <th className="py-3 px-3">Details</th>
                <th className="py-3 pl-3 pr-6 text-right">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((entry) => {
                const outcomeStyles =
                  entry.outcome === 'verified'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : entry.outcome === 'flagged'
                    ? 'border-rose-200 bg-rose-50 text-[#C81E2B]'
                    : 'border-amber-200 bg-amber-50 text-amber-800';
                return (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 pl-6 pr-3 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                      {entry.timestamp}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[11px] font-bold text-slate-800 whitespace-nowrap">
                      {entry.code}
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-slate-800 whitespace-nowrap">{entry.actor}</td>
                    <td className="py-3.5 px-3 font-bold text-slate-900 whitespace-nowrap">{entry.target}</td>
                    <td className="py-3.5 px-3 text-slate-600 max-w-md">{entry.details}</td>
                    <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold capitalize ${outcomeStyles}`}
                      >
                        {entry.outcome}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Public Certificate Verification Modal ── */}
      <AnimatePresence>
        {verifyStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setVerifyStudent(null)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Certificate verification record"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 6 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 4 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <span className="text-xs font-medium text-emerald-700">
                    Public verification
                  </span>
                  <h2 className="text-lg font-semibold text-[#14161A]">Verified ACQE Award</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVerifyStudent(null)}
                aria-label="Close verification record"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="flex justify-between py-2.5 gap-3">
                <dt className="text-slate-600">Certificate ID</dt>
                <dd className="font-mono font-bold text-slate-900">{verifyStudent.certificateId}</dd>
              </div>
              <div className="flex justify-between py-2.5 gap-3">
                <dt className="text-slate-600">Recipient Name</dt>
                <dd className="font-bold text-slate-900">{verifyStudent.name}</dd>
              </div>
              <div className="flex justify-between py-2.5 gap-3">
                <dt className="text-slate-600">Award Title</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  GD&amp;T Fundamentals (AGI-GDT-01)
                </dd>
              </div>
              <div className="flex justify-between py-2.5 gap-3">
                <dt className="text-slate-600">Issuing Body</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  Accurate Gauging &amp; Instruments
                </dd>
              </div>
              <div className="flex justify-between py-2.5 gap-3">
                <dt className="text-slate-600">Issue Date</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {verifyStudent.certificateIssuedAt ?? '2026-12-08'}
                </dd>
              </div>
              <div className="flex justify-between py-2.5 gap-3 items-center">
                <dt className="text-slate-600">Current Status</dt>
                <dd>
                  <CertificateBadge status={verifyStudent.certificateStatus} />
                </dd>
              </div>
            </dl>

            <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 leading-relaxed">
              Per ACQE certificate policy, public QR verification reveals only credential validity and omits private learner emails and numerical quiz scores.
            </p>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setVerifyStudent(null)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white hover:bg-[#C81E2B] transition-colors"
              >
                <Award className="h-3.5 w-3.5" strokeWidth={1.5} /> Done
              </button>
            </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

