from django.urls import path
from .views import InterviewSessionCreateView,InterviewSessionListView,QuestionListView,QuestionCreateView, AnswerCreateView,AnswerListView

urlpatterns = [
    path(
        'sessions/',
        InterviewSessionCreateView.as_view(),
        name='create-session'
    ),
    path(
        'sessions/list/',
        InterviewSessionListView.as_view(),
        name='list-sessions'
    ),
    path(
        'sessions/<int:session_id>/questions/',
        QuestionListView.as_view(),
        name='list-questions'
    ),
    path(
        'sessions/<int:session_id>/questions/create/',
        QuestionCreateView.as_view(),
        name='create-question'
    ),
    path(
    'sessions/<int:session_id>/questions/<int:question_id>/answer/',
    AnswerCreateView.as_view(),
    name='create-answer'
    ),
    path(
    'sessions/<int:session_id>/answers/',
    AnswerListView.as_view(),
    name='list-answers'
    ),
]