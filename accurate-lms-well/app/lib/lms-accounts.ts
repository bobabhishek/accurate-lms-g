import { students } from './data';

export type AccountRole = 'learner' | 'admin' | 'tutor';

export type PublicAccountUser = {
  id: string;
  name: string;
  email: string;
  username: string;
  role: AccountRole;
  communityRole?: 'learner' | 'manager' | 'admin';
  title: string;
  avatar: string;
  studentId?: string;
  enrolledCourseIds?: string[];
  assignedCourseIds?: string[];
};

export type StoredAccount = PublicAccountUser & {
  password: string;
};

export const DEMO_PASSWORD = 'Accurate@2026';

export const DEMO_ACCOUNTS: StoredAccount[] = [
  ...students.map((student) => ({
    id: student.id,
    name: student.name,
    email: student.email,
    username: student.email.split('@')[0],
    role: 'learner' as const,
    title: student.role,
    avatar: student.avatar,
    studentId: student.id,
    enrolledCourseIds: student.enrolledCourses,
    password: DEMO_PASSWORD,
  })),
  {
    id: 'rajesh-kapoor',
    name: 'Rajesh Kapoor',
    email: 'rajesh.kapoor@accurategauging.com',
    username: 'rajesh.kapoor',
    role: 'admin',
    title: 'Executive Lead',
    avatar: 'RK',
    password: DEMO_PASSWORD,
  },
  {
    id: 'asha-deshmukh',
    name: 'Asha Deshmukh',
    email: 'instructor@accurategauging.com',
    username: 'instructor',
    role: 'admin',
    title: 'Lead GD&T Instructor',
    avatar: 'AD',
    password: DEMO_PASSWORD,
  },
  {
    id: 'tutor-account',
    name: 'Course Tutor',
    email: 'tutor@accurategauging.com',
    username: 'tutor',
    role: 'tutor',
    title: 'GD&T Course Tutor',
    avatar: 'CT',
    assignedCourseIds: ['gdt-fundamentals'],
    password: DEMO_PASSWORD,
  },
  {
    id: 'admin-acqe',
    name: 'Academy Admin',
    email: 'admin@accurategauging.com',
    username: 'admin',
    role: 'admin',
    title: 'Community & LMS Admin',
    avatar: 'AA',
    password: DEMO_PASSWORD,
  },
];

export function toPublicAccountUser(account: StoredAccount): PublicAccountUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    username: account.username,
    role: account.role,
    title: account.title,
    avatar: account.avatar,
    studentId: account.studentId,
    enrolledCourseIds:
      account.enrolledCourseIds ?? (account.role === 'learner' ? ['gdt-fundamentals'] : undefined),
    assignedCourseIds:
      account.assignedCourseIds ?? (account.role === 'tutor' ? ['gdt-fundamentals'] : undefined),
  };
}
