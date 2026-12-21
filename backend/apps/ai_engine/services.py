import os
from pathlib import Path
from dotenv import load_dotenv
from google import genai
from google.genai import errors as genai_errors

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

DEFAULT_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
FALLBACK_MODELS = [
    DEFAULT_MODEL,
    "gemini-3.1-flash-lite",
    "gemini-3.6-flash",
]


def _get_models_to_try():
    seen = set()
    models = []
    for model_name in FALLBACK_MODELS:
        cleaned = (model_name or "").strip()
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            models.append(cleaned)
    return models


def _call_gemini(prompt):
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("GEMINI_API_KEY not found in backend/.env")

    client = genai.Client(api_key=api_key)
    last_error = None

    for model_name in _get_models_to_try():
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
            )
            text = (getattr(response, "text", None) or "").strip()
            if not text:
                raise RuntimeError(
                    f"Gemini model '{model_name}' returned an empty response."
                )
            return text
        except genai_errors.APIError as exc:
            last_error = exc
            code = getattr(exc, "code", None)
            # Fall back to the next supported model on temporary overload,
            # quota exhaustion, or deprecated/unavailable model errors.
            if code in (404, 429, 500, 503, 504):
                continue
            raise

    if last_error is not None:
        raise last_error

    raise RuntimeError("No Gemini models are configured.")


def generate_interview_questions(role, experience_level):
    prompt = f"""
    Generate 5 technical interview questions.

    Job Role: {role}
    Experience Level: {experience_level}

    Requirements:
    - Questions must match the job role.
    - Questions must match the experience level.
    - Keep questions clear and professional.
    - Return only the 5 questions as a numbered list (1. ... 5.), one per line.
    """

    return _call_gemini(prompt)


def evaluate_interview_answer(question, answer):
    prompt = f"""
    You are a professional technical interviewer conducting a mock interview.

    Evaluate the candidate's answer objectively. Do not invent facts or pretend an incorrect answer is correct.

    Interview Question:
    {question}

    Candidate's Answer:
    {answer}

    Evaluate based on:
    1. Technical correctness
    2. Clarity of explanation
    3. Completeness of the answer
    4. Relevance to the question
    5. Communication quality

    Give:
    - A whole-number score out of 10
    - Constructive, concise feedback written in clear natural English (suitable to be read aloud) covering:
      - What the candidate explained well
      - Areas to improve
      - Missing technical points (if any)

    Return the result in this exact format:

    Score: <integer>/10
    Feedback: <constructive feedback including strengths, areas to improve, and missing technical points>
    """

    return _call_gemini(prompt)
