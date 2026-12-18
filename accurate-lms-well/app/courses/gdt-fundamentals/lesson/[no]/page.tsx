import { notFound } from 'next/navigation';
import LessonWorkspace from '../../../../components/LessonWorkspace';
import { getCourse } from '../../../../lib/data';

const DYNAMIC_VIDEO_LESSONS = ['03', '04', '05', '06', '07', '08'] as const;

export function generateStaticParams() {
  return DYNAMIC_VIDEO_LESSONS.map((no) => ({ no }));
}

export default function DynamicLessonPage({
  params,
}: {
  params: { no: string };
}) {
  const course = getCourse('gdt-fundamentals');
  const lesson = course?.lessons.find((l) => l.no === params.no);

  if (!lesson || !lesson.videoUrl) {
    notFound();
  }

  const chapterNum = Number(lesson.no);
  const prevNo = String(chapterNum - 1).padStart(2, '0');
  const nextNo = String(chapterNum + 1).padStart(2, '0');
  const hasNextVideo = chapterNum < 8;

  return (
    <LessonWorkspace
      courseId="gdt-fundamentals"
      lesson={lesson}
      prevHref={`/courses/gdt-fundamentals/lesson/${prevNo}`}
      prevLabel={`Prev: Ch ${prevNo}`}
      nextHref={hasNextVideo ? `/courses/gdt-fundamentals/lesson/${nextNo}` : undefined}
      nextLabel={hasNextVideo ? `Next: Ch ${nextNo}` : undefined}
    />
  );
}

