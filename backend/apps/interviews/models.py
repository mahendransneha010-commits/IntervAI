from django.db import models
from django.conf import settings


class InterviewSession(models.Model):

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='interview_sessions'
    )

    role = models.CharField(max_length=100)

    experience_level = models.CharField(max_length=50)

    status = models.CharField(
        max_length=20,
        default='pending'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.role
class Question(models.Model):

    session = models.ForeignKey(
        InterviewSession,
        on_delete=models.CASCADE,
        related_name='questions'
    )

    question_text = models.TextField()

    order = models.PositiveIntegerField()

    def __str__(self):
        return self.question_text

class Answer(models.Model):

    question = models.OneToOneField(
        Question,
        on_delete=models.CASCADE,
        related_name='answer'
    )

    answer_text = models.TextField()

    score = models.IntegerField(
        null=True,
        blank=True
    )

    feedback = models.TextField(
        blank=True
    )

    def __str__(self):
        return f"Answer for Question {self.question.id}"