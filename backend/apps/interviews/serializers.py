from rest_framework import serializers
from .models import InterviewSession, Question, Answer


class InterviewSessionSerializer(serializers.ModelSerializer):

    class Meta:
        model = InterviewSession
        fields = [
            'id',
            'user',
            'role',
            'experience_level',
            'status',
            'created_at'
        ]
        read_only_fields = ['id', 'user', 'status', 'created_at']


class QuestionSerializer(serializers.ModelSerializer):

    class Meta:
        model = Question
        fields = [
            'id',
            'session',
            'question_text',
            'order'
        ]
        read_only_fields = ['id', 'session']


class AnswerSerializer(serializers.ModelSerializer):

    class Meta:
        model = Answer
        fields = [
            'id',
            'question',
            'answer_text',
            'score',
            'feedback'
        ]
        read_only_fields = ['id', 'score','question', 'feedback']