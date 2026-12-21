from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Answer, InterviewSession, Question

User = get_user_model()


class InterviewsAPITests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='user1@example.com',
            password='StrongPassword123!',
        )
        self.other_user = User.objects.create_user(
            email='user2@example.com',
            password='StrongPassword123!',
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_create_session_and_list_questions_in_order(self):
        create_res = self.client.post(
            '/api/interviews/sessions/',
            {'role': 'Full Stack Developer', 'experience_level': 'Mid-Level'},
            format='json',
        )
        self.assertEqual(create_res.status_code, 201)
        session_id = create_res.data['id']

        Question.objects.create(session_id=session_id, question_text='Third', order=3)
        Question.objects.create(session_id=session_id, question_text='First', order=1)
        Question.objects.create(session_id=session_id, question_text='Second', order=2)

        list_res = self.client.get(f'/api/interviews/sessions/{session_id}/questions/')
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(
            [q['question_text'] for q in list_res.data],
            ['First', 'Second', 'Third'],
        )

    def test_answer_create_updates_existing_without_integrity_error(self):
        session = InterviewSession.objects.create(
            user=self.user,
            role='Backend Developer',
            experience_level='Junior',
        )
        question = Question.objects.create(
            session=session,
            question_text='Explain REST APIs.',
            order=1,
        )
        url = f'/api/interviews/sessions/{session.id}/questions/{question.id}/answer/'

        res1 = self.client.post(url, {'answer_text': 'First draft.'}, format='json')
        self.assertEqual(res1.status_code, 201)

        res2 = self.client.post(url, {'answer_text': 'Updated draft.'}, format='json')
        self.assertEqual(res2.status_code, 201)
        self.assertEqual(Answer.objects.filter(question=question).count(), 1)
        self.assertEqual(
            Answer.objects.get(question=question).answer_text,
            'Updated draft.',
        )

    def test_ownership_isolation(self):
        other_session = InterviewSession.objects.create(
            user=self.other_user,
            role='DevOps Engineer',
            experience_level='Senior',
        )
        Question.objects.create(
            session=other_session,
            question_text='Private question.',
            order=1,
        )

        sessions_res = self.client.get('/api/interviews/sessions/list/')
        self.assertEqual(sessions_res.status_code, 200)
        self.assertEqual(len(sessions_res.data), 0)

        questions_res = self.client.get(
            f'/api/interviews/sessions/{other_session.id}/questions/'
        )
        self.assertEqual(questions_res.status_code, 200)
        self.assertEqual(len(questions_res.data), 0)
