'use client';

import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Search,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminPageHeader, ProgressMeter } from '../../components/AdminUi';
import TutorStudentDossierSheet from '../../components/TutorStudentDossierSheet';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import { useAuth } from '../../lib/auth-context';
import { type Student } from '../../lib/data';
import { useLmsStore } from '../../lib/lms-store';
import {
  getStudentCourseProgress,
  getStudentCourseScore,
  getTutorCourses,
  getTutorStudents,
  isStudentFallingBehind,
} from '../../lib/tutor-data';

type FilterMode = 'all' | 'active' | 'behind' | 'completed';

export default function TutorStudentsPage() {
  const { user } = useAuth();
  const { students: liveStudents, tutors } = useLmsStore();
  const assignedIds = tutors[0]?.assignedCourseIds ?? user?.assignedCourseIds;
  const { activeCourses } = useMemo(
    () => getTutorCourses(assignedIds),
    [assignedIds],
  );
  const students = useMemo(
    () => getTutorStudents(assignedIds, liveStudents),
    [assignedIds, liveStudents],
  );
  const primaryCourse = activeCourses[0];
  const primaryCourseId = primaryCourse?.id ?? 'gdt-fundamentals';
  const totalChapters = primaryCourse?.lessons.length ?? 9;

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlFilter = params.get('filter');
      const urlStudent = params.get('student');
      if (urlFilter === 'behind') setFilter('behind');
      if (urlStudent) setSelectedStudentId(urlStudent);
    }
  }, []);

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const matchesQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.batchId.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      if (filter === 'active') return s.status === 'active';
      if (filter === 'behind') return isStudentFallingBehind(s, primaryCourseId);
      if (filter === 'completed') {
        return s.status === 'completed' || getStudentCourseProgress(s, primaryCourseId) >= 100;
      }
      return true;
    });
  }, [filter, primaryCourseId, query, students]);

  const selectedStudent: Student | null = useMemo(() => {
    if (!selectedStudentId) return null;
    return students.find((s) => s.id === selectedStudentId) ?? null;
  }, [selectedStudentId, students]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      <AdminPageHeader
        eyebrow="Tutor console · My students"
        title={
          <>
            Enrolled <span className="text-[#C81E2B]">students</span> &amp; learning support
          </>
        }
        description="Click any student row to open their full learning dossier, chapter quiz breakdown, and support notes."
        notice={notice}
      />

      {/* Search & Filter Bar */}
      <Card className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687080]"
            strokeWidth={1.5}
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search enrolled students by name, email, role, or batch..."
            className="h-9 bg-[#F5F6F8] pl-9 text-xs focus-visible:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${students.length})` },
              {
                id: 'active',
                label: `Active (${students.filter((s) => s.status === 'active').length})`,
              },
              {
                id: 'behind',
                label: `Falling behind (${students.filter((s) => isStudentFallingBehind(s, primaryCourseId)).length})`,
              },
              {
                id: 'completed',
                label: `Completed (${students.filter((s) => s.status === 'completed' || getStudentCourseProgress(s, primaryCourseId) >= 100).length})`,
              },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={filter === tab.id ? 'primary' : 'outline'}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </Card>

      {/* Full-Width Student Roster Table */}
      {filteredStudents.length === 0 ? (
        <Card className="p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-[#687080]" strokeWidth={1.5} />
          <h2 className="mt-3 text-base font-semibold text-[#14161A]">No matching students</h2>
          <p className="mt-1 text-xs text-[#687080]">
            Adjust your search or filter criteria to view enrolled learners.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <Table aria-label="Tutor assigned students table">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Student</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Chapters</TableHead>
                <TableHead className="w-44">Progress</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last active</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStudents.map((student) => {
                const prog = getStudentCourseProgress(student, primaryCourseId);
                const score = getStudentCourseScore(student, primaryCourseId);
                const completedCount = student.completedLessons[primaryCourseId]?.length ?? 0;
                const behind = isStudentFallingBehind(student, primaryCourseId);
                const isSelected = selectedStudent?.id === student.id;

                return (
                  <TableRow
                    key={student.id}
                    onClick={() => setSelectedStudentId(student.id)}
                    className={`cursor-pointer ${isSelected ? 'bg-[#F5F6F8]' : ''}`}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-[#F5F6F8] text-xs font-semibold text-[#14161A]">
                          {student.avatar}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#14161A] truncate">
                            {student.name}
                          </p>
                          <p className="text-xs text-[#687080] truncate">{student.role}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#4E5563] whitespace-nowrap">
                      {student.batchId}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#14161A] tabular-nums whitespace-nowrap">
                      {completedCount}/{totalChapters}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5 min-w-[140px]">
                        <ProgressMeter value={prog} className="flex-1" />
                        <span className="w-9 text-right font-mono text-xs font-semibold text-[#14161A] tabular-nums">
                          {prog}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-[#14161A] tabular-nums whitespace-nowrap">
                      {score}%
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {behind ? (
                        <Badge variant="danger">
                          <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                          Falling behind
                        </Badge>
                      ) : prog >= 100 ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                          Completed
                        </Badge>
                      ) : (
                        <Badge variant="neutral">Active</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-[#687080] whitespace-nowrap">
                      {student.lastActive}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudentId(student.id);
                        }}
                      >
                        <span>View</span>
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Slide-Over Student Dossier Sheet (with Blurred Backdrop) */}
      <TutorStudentDossierSheet
        student={selectedStudent}
        course={primaryCourse}
        tutorName={user?.name}
        onClose={() => setSelectedStudentId(null)}
        onNoteSaved={(name) => setNotice(`Support note saved for ${name}.`)}
      />
    </div>
  );
}
