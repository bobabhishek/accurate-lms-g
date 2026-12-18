import fs from 'node:fs/promises';
import path from 'node:path';

export type CoursePurchase = {
  id: string; userId: string; planId: string; courseIds: string[];
  amount: number; currency: string; status: string; createdAt: string;
};
export type FeeExemption = {
  id: string; userId: string; courseId: string; name: string; reason: string;
  organization?: string; status: 'pending' | 'approved' | 'rejected';
  createdAt: string; updatedAt: string;
};
export type CoursesAccessStore = { purchases: CoursePurchase[]; exemptions: FeeExemption[] };

const ROOT = path.join(process.cwd(), '.courses-data');
const STORE = path.join(ROOT, 'store.json');
let writes: Promise<unknown> = Promise.resolve();

export async function readCoursesAccessStore(): Promise<CoursesAccessStore> {
  await fs.mkdir(ROOT, { recursive: true });
  try {
    const raw = await fs.readFile(STORE, 'utf8');
    const data = JSON.parse(raw) as Partial<CoursesAccessStore>;
    return { purchases: Array.isArray(data.purchases) ? data.purchases : [], exemptions: Array.isArray(data.exemptions) ? data.exemptions : [] };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return { purchases: [], exemptions: [] };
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

export function getCoursesSession(req: Request): { userId: string; role: 'learner' | 'manager'; isAdmin: boolean } | null {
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
  return { userId: user.id, role, isAdmin: role === 'manager' && user.id === 'admin-acqe' && user.communityRole === 'admin' };
}

export function makeCourseRecordId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
