import re

from app.models.question import Question
from app.schemas.question import RecurringQuestionGroup

_STOPWORDS = frozenset(
    {
        "what",
        "when",
        "where",
        "which",
        "who",
        "whom",
        "whose",
        "why",
        "how",
        "is",
        "are",
        "was",
        "were",
        "am",
        "be",
        "been",
        "being",
        "do",
        "does",
        "did",
        "can",
        "could",
        "will",
        "would",
        "should",
        "may",
        "might",
        "the",
        "a",
        "an",
        "and",
        "or",
        "but",
        "if",
        "in",
        "on",
        "at",
        "to",
        "for",
        "of",
        "with",
        "by",
        "from",
        "about",
        "as",
        "into",
        "this",
        "that",
        "these",
        "those",
        "it",
        "its",
        "you",
        "your",
        "we",
        "our",
        "me",
        "my",
        "please",
        "explain",
        "tell",
        "clarify",
        "question",
        "doubt",
        "help",
        "work",
        "works",
        "mean",
        "means",
    }
)


def _tokenize(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {w for w in words if len(w) >= 3 and w not in _STOPWORDS}


def _jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    inter = len(a & b)
    if inter == 0:
        return 0.0
    return inter / len(a | b)


class RecurringQuestionsService:
    @staticmethod
    def compute_groups(questions: list[Question]) -> list[RecurringQuestionGroup]:
        """
        Groups authorized questions within the same course using normalized title/content
        token similarity (Jaccard >= 0.40 or shared normalized title).
        """
        clusters: list[dict] = []

        for q in questions:
            raw_text = f"{q.title or ''} {q.content}".strip()
            tokens = _tokenize(raw_text)
            norm_title = (q.title or "").strip().lower()
            if not tokens and not norm_title:
                continue

            matched_cluster = None
            best_score = 0.0

            for cl in clusters:
                if cl["course_id"] != q.course_id:
                    continue
                if norm_title and cl["norm_title"] and norm_title == cl["norm_title"]:
                    matched_cluster = cl
                    best_score = 1.0
                    break
                score = _jaccard(tokens, cl["tokens"])
                if score >= 0.40 and score > best_score:
                    matched_cluster = cl
                    best_score = score

            if matched_cluster is not None:
                matched_cluster["questions"].append(q)
                matched_cluster["tokens"] |= tokens
            else:
                rep_title = (q.title or "").strip() or (
                    q.content[:72].rstrip() + ("…" if len(q.content) > 72 else "")
                )
                clusters.append(
                    {
                        "course_id": q.course_id,
                        "norm_title": norm_title,
                        "rep_title": rep_title,
                        "tokens": set(tokens),
                        "questions": [q],
                    }
                )

        groups: list[RecurringQuestionGroup] = []
        for idx, cl in enumerate(clusters):
            qs: list[Question] = cl["questions"]
            if len(qs) < 2:
                continue
            learners = {q.author_user_id for q in qs}
            batches = sorted({q.batch_id for q in qs if q.batch_id})
            lesson_ids = {q.lesson_id for q in qs if q.lesson_id}
            groups.append(
                RecurringQuestionGroup(
                    group_key=f"{cl['course_id']}:{idx}",
                    representative_title=cl["rep_title"],
                    course_id=cl["course_id"],
                    lesson_id=next(iter(lesson_ids)) if len(lesson_ids) == 1 else None,
                    question_count=len(qs),
                    distinct_learner_count=len(learners),
                    batches=batches,
                    question_ids=[q.id for q in qs],
                )
            )

        groups.sort(key=lambda g: (-g.question_count, -g.distinct_learner_count, g.representative_title))
        return groups
