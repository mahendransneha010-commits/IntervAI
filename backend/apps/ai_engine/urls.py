
from django.urls import path
from .views import GenerateQuestionsView , EvaluateAnswerView,InterviewResultView

urlpatterns = [
    path(
        'sessions/<int:session_id>/generate-questions/',
        GenerateQuestionsView.as_view(),
        name='generate-questions'
    ),
    path(
        'sessions/<int:session_id>/questions/<int:question_id>/evaluate/',
        EvaluateAnswerView.as_view(),
        name='evaluate-answer'
    ),
    path(
        'sessions/<int:session_id>/results/',
        InterviewResultView.as_view(),
        name='interview-results'
),
]
