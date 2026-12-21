from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.interviews.models import Answer, InterviewSession, Question

User = get_user_model()


class AIEngineAPITests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='candidate@example.com',
            password='StrongPassword123!',
            first_name='Ada',
            last_name='Lovelace',
        )
        self.other_user = User.objects.create_user(
            email='other@example.com',
            password='StrongPassword123!',
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

        self.session = InterviewSession.objects.create(
            user=self.user,
            role='Backend Developer',
            experience_level='Junior',
        )
        self.q1 = Question.objects.create(
            session=self.session,
            question_text='What is Python?',
            order=1,
        )
        self.q2 = Question.objects.create(
            session=self.session,
            question_text='What is Django ORM?',
            order=2,
        )

    @patch('apps.ai_engine.views.generate_interview_questions')
    def test_generate_questions_returns_existing_without_duplicating(self, mock_gen):
        response = self.client.post(
            f'/api/ai/sessions/{self.session.id}/generate-questions/'
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['questions']), 2)
        self.assertEqual(response.data['questions'][0]['order'], 1)
        mock_gen.assert_not_called()

    @patch('apps.ai_engine.views.evaluate_interview_answer')
    def test_evaluate_answer_validates_empty_and_whitespace(self, mock_eval):
        url = f'/api/ai/sessions/{self.session.id}/questions/{self.q1.id}/evaluate/'

        res_empty = self.client.post(url, {'answer_text': ''}, format='json')
        self.assertEqual(res_empty.status_code, 400)

        res_spaces = self.client.post(url, {'answer_text': '   '}, format='json')
        self.assertEqual(res_spaces.status_code, 400)

        res_non_str = self.client.post(url, {'answer_text': 123}, format='json')
        self.assertEqual(res_non_str.status_code, 400)

        mock_eval.assert_not_called()

    @patch('apps.ai_engine.views.evaluate_interview_answer')
    def test_evaluate_answer_saves_updates_status_and_prevents_duplicates(self, mock_eval):
        mock_eval.return_value = (
            'Score: 8/10\n'
            'Feedback: Strong explanation of Python and OOP. '
            'Missing point: mention dynamic typing and the standard library.'
        )
        url = f'/api/ai/sessions/{self.session.id}/questions/{self.q1.id}/evaluate/'
        answer_text = (
            'Python is a programming language. It supports object-oriented '
            'programming, and it is easy to learn.'
        )

        # First submission evaluates and sets session status to in_progress.
        res1 = self.client.post(url, {'answer_text': answer_text}, format='json')
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data['score'], 8)
        self.assertFalse(res1.data['duplicate_prevented'])
        self.assertEqual(res1.data['session_status'], 'in_progress')
        self.assertEqual(Answer.objects.filter(question=self.q1).count(), 1)
        self.assertEqual(mock_eval.call_count, 1)

        # Identical retry returns cached saved answer without duplicating or re-calling Gemini.
        res_retry = self.client.post(url, {'answer_text': answer_text}, format='json')
        self.assertEqual(res_retry.status_code, 200)
        self.assertTrue(res_retry.data['duplicate_prevented'])
        self.assertEqual(res_retry.data['answer_id'], res1.data['answer_id'])
        self.assertEqual(Answer.objects.filter(question=self.q1).count(), 1)
        self.assertEqual(mock_eval.call_count, 1)

        # Submitting answer for the final question marks the session completed.
        mock_eval.return_value = 'Score: 9 out of 10\nFeedback: Clear ORM summary.'
        url2 = f'/api/ai/sessions/{self.session.id}/questions/{self.q2.id}/evaluate/'
        res2 = self.client.post(
            url2,
            {'answer_text': 'Django ORM maps Python models to MySQL tables.'},
            format='json',
        )
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.data['score'], 9)
        self.assertEqual(res2.data['session_status'], 'completed')

        # Results endpoint reflects average score and status.
        results_res = self.client.get(f'/api/ai/sessions/{self.session.id}/results/')
        self.assertEqual(results_res.status_code, 200)
        self.assertEqual(results_res.data['status'], 'completed')
        self.assertEqual(results_res.data['evaluated_answers'], 2)
        self.assertEqual(results_res.data['average_score'], 8.5)

    @patch('apps.ai_engine.views.evaluate_interview_answer')
    def test_evaluate_answer_rejects_unparseable_gemini_response(self, mock_eval):
        mock_eval.return_value = 'Unable to score this answer.'
        url = f'/api/ai/sessions/{self.session.id}/questions/{self.q1.id}/evaluate/'
        response = self.client.post(
            url,
            {'answer_text': 'Some valid answer.'},
            format='json',
        )
        self.assertEqual(response.status_code, 502)
        self.assertEqual(Answer.objects.filter(question=self.q1).count(), 0)

    def test_other_user_cannot_evaluate_or_view_results(self):
        self.client.force_authenticate(user=self.other_user)
        eval_res = self.client.post(
            f'/api/ai/sessions/{self.session.id}/questions/{self.q1.id}/evaluate/',
            {'answer_text': 'Unauthorized attempt.'},
            format='json',
        )
        self.assertEqual(eval_res.status_code, 404)

        results_res = self.client.get(f'/api/ai/sessions/{self.session.id}/results/')
        self.assertEqual(results_res.status_code, 404)
