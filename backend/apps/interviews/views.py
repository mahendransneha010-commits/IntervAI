from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404
from .models import InterviewSession,Question,Answer
from .serializers import InterviewSessionSerializer,QuestionSerializer,AnswerSerializer


class InterviewSessionCreateView(generics.CreateAPIView):

    serializer_class = InterviewSessionSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
class InterviewSessionListView(generics.ListAPIView):

    serializer_class = InterviewSessionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return InterviewSession.objects.filter(user=self.request.user)
class QuestionListView(generics.ListAPIView):

    serializer_class = QuestionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        session_id = self.kwargs['session_id']

        return Question.objects.filter(
            session__id=session_id,
            session__user=self.request.user
        ).order_by('order', 'id')
class QuestionCreateView(generics.CreateAPIView):

    serializer_class = QuestionSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        session_id = self.kwargs['session_id']

        session = get_object_or_404(
            InterviewSession,
            id=session_id,
            user=self.request.user
        )

        serializer.save(session=session)
class AnswerCreateView(generics.CreateAPIView):

    serializer_class = AnswerSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):

        session_id = self.kwargs['session_id']
        question_id = self.kwargs['question_id']

        question = get_object_or_404(
            Question,
            id=question_id,
            session__id=session_id,
            session__user=self.request.user
        )

        answer, _ = Answer.objects.update_or_create(
            question=question,
            defaults={
                'answer_text': serializer.validated_data['answer_text'],
            },
        )
        serializer.instance = answer
class AnswerListView(generics.ListAPIView):

    serializer_class = AnswerSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        session_id = self.kwargs['session_id']

        return Answer.objects.filter(
            question__session__id=session_id,
            question__session__user=self.request.user
        )