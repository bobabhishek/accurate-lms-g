import fs from 'node:fs/promises';
import path from 'node:path';
import { students } from './data';
import { COURSES_ACCESS_CONFIG, getCoursesAccessRole } from './courses-access-config';

export type CoursePurchase = {
  id: string; userId: string; planId: string; courseIds: string[];
  amount: number; currency: string; status: string; createdAt: string;
};
export type FeeExemption = {
  id: string; userId: string; courseId: string; name: string; reason: string;
  organization?: string; status: 'pending' | 'approved' | 'rejected';
  createdAt: string; updatedAt: string;
};
export type CourseWhitelistEntry = { email: string; courseIds: string[]; expiresAt?: string; addedBy: string; createdAt: string };
export type CourseUserRecord = { userId: string; email: string };
export type CoursesAccessStore = { purchases: CoursePurchase[]; exemptions: FeeExemption[]; whitelist: CourseWhitelistEntry[]; users: CourseUserRecord[] };

const ROOT = path.join(process.cwd(), '.courses-data');
const STORE = path.join(ROOT, 'store.json');
let writes: Promise<unknown> = Promise.resolve();

export async function readCoursesAccessStore(): Promise<CoursesAccessStore> {
  await fs.mkdir(ROOT, { recursive: true });
  try {
    const raw = await fs.readFile(STORE, 'utf8');
    const data = JSON.parse(raw) as Partial<CoursesAccessStore>;
    return { purchases: Array.isArray(data.purchases) ? data.purchases : [], exemptions: Array.isArray(data.exemptions) ? data.exemptions : [], whitelist: Array.isArray(data.whitelist) ? data.whitelist : [], users: Array.isArray(data.users) ? data.users : [] };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return { purchases: [], exemptions: [], whitelist: [], users: [] };
  }
}

export function mutateCoursesAccessStore<T>(mutator: (store: CoursesAccessStore) => T | Promise<T>): Promise<T> {
  const task = writes.then(async () => {
    const store = await readCoursesAccessStore();
    const result = await mutator(store);
    await fs.mkdir(ROOT, { recursive: true });
    const temp = `${STORE}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(temp, JSON.stringify(store, null, 2), { encoding: 'utf8', flag: 'wx' });
    await fs.rename(temp, STORE);
    return result;
  });
  writes = task.catch(() => undefined);
  return task;
}

export function getCoursesSession(req: Request): { userId: string; role: 'learner' | 'manager'; accessRole: string; isAdmin: boolean } | null {
  const cookie = req.headers.get('cookie') ?? '';
  const roleMatch = cookie.match(/(?:^|;\s*)acqe_session=([^;]+)/);
  const userMatch = cookie.match(/(?:^|;\s*)acqe_user=([^;]+)/);
  if (!roleMatch || !userMatch) return null;
  let role: string;
  let user: { id?: unknown; communityRole?: unknown };
  try {
    role = decodeURIComponent(roleMatch[1]);
    user = JSON.parse(decodeURIComponent(userMatch[1]));
  } catch { return null; }
  if ((role !== 'learner' && role !== 'manager') || typeof user.id !== 'string' || !user.id.trim()) return null;
  const accessRole = getCoursesAccessRole(role, typeof user.communityRole === 'string' ? user.communityRole : null) ?? role;
  return { userId: user.id, role: role as 'learner' | 'manager', accessRole, isAdmin: accessRole === COURSES_ACCESS_CONFIG.roles.admin };
}

export async function lookupCourseUserEmail(userId: string): Promise<string | null> {
  const store = await readCoursesAccessStore();
  return store.users.find((user) => user.userId === userId)?.email ?? students.find((student) => student.id === userId)?.email ?? null;
}

export function makeCourseRecordId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
