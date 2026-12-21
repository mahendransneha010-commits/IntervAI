import re

from django.db import transaction
from django.shortcuts import get_object_or_404
from google.genai import errors as genai_errors
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.interviews.models import InterviewSession, Question, Answer
from .services import generate_interview_questions, evaluate_interview_answer


def _format_gemini_error(exc, action):
    if isinstance(exc, ValueError):
        return str(exc), 500

    if isinstance(exc, genai_errors.APIError):
        code = getattr(exc, "code", None)
        message = getattr(exc, "message", None) or str(exc)

        if code == 429:
            return f"Gemini API quota exceeded while {action}. {message}", 429
        if code in (503, 504):
            return (
                f"Gemini AI is temporarily unavailable while {action}. Please try again shortly.",
                503,
            )
        if code in (401, 403):
            return (
                f"Gemini API authentication or permission failed while {action}. Check your API key.",
                502,
            )
        if code == 404:
            return f"Configured Gemini model is unavailable: {message}", 502

        return f"Gemini API error while {action}: {message}", 502

    return f"Failed to {action}: {exc}", 502


class GenerateQuestionsView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, session_id):

        session = get_object_or_404(
            InterviewSession,
            id=session_id,
            user=request.user,
        )

        # Return existing questions to prevent duplicates on refresh/retry.
        existing_questions = session.questions.all().order_by("order")
        if existing_questions.exists():
            return Response({
                "session_id": session.id,
                "role": session.role,
                "experience_level": session.experience_level,
                "questions": [
                    {
                        "id": q.id,
                        "question_text": q.question_text,
                        "order": q.order,
                    }
                    for q in existing_questions
                ],
            })

        try:
            questions_text = generate_interview_questions(
                session.role,
                session.experience_level,
            )
        except Exception as exc:
            message, status_code = _format_gemini_error(
                exc, "generating questions"
            )
            return Response(
                {"error": message, "detail": message},
                status=status_code,
            )

        # Separate the questions into individual lines and clean numbering.
        parsed_questions = []
        for line in questions_text.splitlines():
            cleaned = re.sub(r"^\s*(?:\d+[\.\)\-]|[-*•])\s*", "", line).strip()
            if cleaned:
                parsed_questions.append(cleaned)

        if not parsed_questions:
            return Response(
                {
                    "error": "Gemini returned no readable questions. Please try again.",
                    "detail": "Gemini returned no readable questions. Please try again.",
                },
                status=502,
            )

        created_questions = []
        with transaction.atomic():
            next_order = session.questions.count() + 1
            for question_text in parsed_questions[:5]:
                question = Question.objects.create(
                    session=session,
                    question_text=question_text,
                    order=next_order,
                )
                created_questions.append({
                    "id": question.id,
                    "question_text": question.question_text,
                    "order": question.order,
                })
                next_order += 1

        return Response({
            "session_id": session.id,
            "role": session.role,
            "experience_level": session.experience_level,
            "questions": created_questions,
        })


class EvaluateAnswerView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, session_id, question_id):

        session = get_object_or_404(
            InterviewSession,
            id=session_id,
            user=request.user,
        )

        question = get_object_or_404(
            Question,
            id=question_id,
            session=session,
        )

        raw_answer = request.data.get("answer_text")

        if not isinstance(raw_answer, str):
            return Response(
                {"error": "Answer text must be a valid text string."},
                status=400,
            )

        answer_text = raw_answer.strip()

        if not answer_text:
            return Response(
                {"error": "Answer text is required."},
                status=400,
            )

        if len(answer_text) > 10000:
            return Response(
                {"error": "Answer text is too long (maximum 10,000 characters)."},
                status=400,
            )

        force_reevaluate = bool(request.data.get("force_reevaluate", False))
        existing_answer = Answer.objects.filter(question=question).first()
        if (
            existing_answer
            and not force_reevaluate
            and existing_answer.score is not None
            and (existing_answer.answer_text or "").strip() == answer_text
        ):
            return Response({
                "question_id": question.id,
                "answer_id": existing_answer.id,
                "answer": existing_answer.answer_text,
                "score": existing_answer.score,
                "feedback": existing_answer.feedback,
                "session_status": session.status,
                "duplicate_prevented": True,
            })

        try:
            evaluation = evaluate_interview_answer(
                question.question_text,
                answer_text,
            )
        except Exception as exc:
            message, status_code = _format_gemini_error(
                exc, "evaluating your answer"
            )
            return Response(
                {"error": message, "detail": message},
                status=status_code,
            )

        score_match = re.search(
            r"Score\s*:\s*(\d+(?:\.\d+)?)\s*(?:/\s*10|out\s+of\s+10)",
            evaluation,
            re.IGNORECASE,
        )

        feedback_match = re.search(
            r"Feedback\s*:\s*(.*)",
            evaluation,
            re.IGNORECASE | re.DOTALL,
        )

        if not score_match or not feedback_match:
            return Response(
                {"error": "Could not read Gemini evaluation"},
                status=502,
            )

        raw_score = round(float(score_match.group(1)))
        score = max(0, min(10, int(raw_score)))
        feedback = feedback_match.group(1).strip()

        if not feedback:
            return Response(
                {"error": "Gemini returned empty feedback. Please try again."},
                status=502,
            )

        with transaction.atomic():
            answer, _ = Answer.objects.update_or_create(
                question=question,
                defaults={
                    "answer_text": answer_text,
                    "score": score,
                    "feedback": feedback,
                },
            )

            total_questions = session.questions.count()
            answered_questions = Answer.objects.filter(
                question__session=session,
                score__isnull=False,
            ).count()

            if total_questions > 0 and answered_questions >= total_questions:
                new_status = "completed"
            elif answered_questions > 0:
                new_status = "in_progress"
            else:
                new_status = session.status

            if session.status != new_status:
                session.status = new_status
                session.save(update_fields=["status"])

        return Response({
            "question_id": question.id,
            "answer_id": answer.id,
            "answer": answer.answer_text,
            "score": answer.score,
            "feedback": answer.feedback,
            "session_status": session.status,
            "duplicate_prevented": False,
        })


class InterviewResultView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, session_id):

        session = get_object_or_404(
            InterviewSession,
            id=session_id,
            user=request.user,
        )

        questions = session.questions.all().order_by("order")

        results = []
        scores = []

        for question in questions:

            answer = Answer.objects.filter(
                question=question
            ).first()

            if answer and answer.score is not None:
                scores.append(answer.score)

            results.append({
                "question_id": question.id,
                "order": question.order,
                "question": question.question_text,
                "answer": answer.answer_text if answer else None,
                "score": answer.score if answer else None,
                "feedback": answer.feedback if answer else None,
            })

        average_score = (
            round(sum(scores) / len(scores), 2)
            if scores else 0
        )

        return Response({
            "session_id": session.id,
            "role": session.role,
            "experience_level": session.experience_level,
            "status": session.status,
            "total_questions": len(results),
            "evaluated_answers": len(scores),
            "average_score": average_score,
            "results": results,
        })
