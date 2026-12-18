import type { CourseDetail } from './data';

export const COURSES_ACCESS_CONFIG = {
  currency: 'INR',
  currencySymbol: '₹',
  coursePrices: { 'gdt-fundamentals': 4999 },
  bundles: {
    precisionStarter: {
      label: 'Precision starter bundle',
      price: 11999,
      courseIds: ['gdt-fundamentals', 'cmm-operations', 'iso-9001-qms'],
    },
  },
  freePreview: { courseId: 'gdt-fundamentals', videoCount: 2 },
  purchaseStatus: 'completed',
  exemptionStatuses: ['pending', 'approved', 'rejected'] as const,
  labels: {
    unlock: 'Unlock course',
    requestExemption: 'Request fee exemption',
    pay: 'Pay',
    confirmPurchase: 'Confirm purchase',
  },
  routes: {
    checkout: '/courses/gdt-fundamentals/checkout',
    exemptions: '/courses/fee-exemption',
    adminExemptions: '/courses/admin/exemptions',
  },
} as const;

export function getPurchasePlan(planId: string): { courseIds: string[]; amount: number } | null {
  const bundle = COURSES_ACCESS_CONFIG.bundles[planId as keyof typeof COURSES_ACCESS_CONFIG.bundles];
  if (bundle) return { courseIds: [...bundle.courseIds], amount: bundle.price };
  const price = COURSES_ACCESS_CONFIG.coursePrices[planId as keyof typeof COURSES_ACCESS_CONFIG.coursePrices];
  return typeof price === 'number' ? { courseIds: [planId], amount: price } : null;
}

export function previewVideoIds(course: CourseDetail): string[] {
  if (course.id !== COURSES_ACCESS_CONFIG.freePreview.courseId) return [];
  return course.lessons.filter((lesson) => Boolean(lesson.videoUrl))
    .slice(0, COURSES_ACCESS_CONFIG.freePreview.videoCount).map((lesson) => lesson.no);
}
