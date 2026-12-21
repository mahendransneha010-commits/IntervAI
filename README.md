# IntervAI – AI-Powered Mock Interview Platform

IntervAI is an AI-powered mock interview platform that helps candidates prepare for technical interviews through an interactive, voice-supported interview experience.

The platform uses **Google Gemini AI** to generate interview questions and evaluate candidate answers. Candidates can answer questions either by typing or speaking through a microphone. The application converts speech into editable text, evaluates the confirmed answer, and provides scores and personalized feedback.

## Features

### 1. User Authentication
- User registration and login.
- JWT-based authentication.
- Secure password storage.
- User-specific interview sessions and history.

### 2. AI Interview Questions
- Create an interview session by selecting a job role and experience level.
- Generate technical interview questions using Google Gemini AI.
- Display questions in an organized sequence.
- Track interview progress.

### 3. Voice-Based Interview
- AI reads interview questions aloud.
- Candidates can answer using microphone input.
- Speech-to-text conversion using browser speech recognition.
- Live speech recognition preview.
- Edit recognized transcripts before submitting.
- Option to type answers manually.
- Audio controls for replay, pause, resume, mute, and speaking speed.

### 4. AI Answer Evaluation
- Evaluate answers using Google Gemini AI.
- Generate scores out of 10.
- Provide personalized feedback.
- Identify missing technical points.
- Evaluate technical correctness, clarity, completeness, relevance, and communication quality.
- Read AI feedback aloud.

### 5. Interview Results
- View submitted answers.
- View individual scores and feedback.
- Track interview completion status.
- Review feedback for each question.

### 6. User Dashboard
- View interview sessions.
- Start new interviews.
- Access previous interview history.
- Navigate between interview stages.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS v4 |
| Backend | Python, Django |
| API | Django REST Framework |
| Database | MySQL |
| AI Integration | Google Gemini API |
| Authentication | JWT, SimpleJWT |
| Speech Recognition | Web Speech API |
| Text-to-Speech | Browser SpeechSynthesis API |
| API Testing | Postman |
| Version Control | Git and GitHub |

## Project Architecture

The application follows a client-server architecture.

```text
                 Candidate
                     |
                     v
             React Frontend
              (Tailwind CSS)
                     |
                     v
             Django REST API
                     |
          +----------+----------+
          |                     |
          v                     v
      MySQL Database       Gemini AI API
          |                     |
          v                     v
   User and Interview     Questions and
   Session Information    Answer Evaluation
          |
          v
    Interview Results
```

**Voice workflow:**

1. Gemini generates interview questions.
2. The browser reads questions aloud using text-to-speech.
3. The candidate answers through the microphone.
4. Browser speech recognition converts speech into text.
5. The candidate reviews and edits the transcript.
6. The confirmed answer is submitted to Django.
7. Gemini evaluates the answer.
8. The application displays and reads the feedback aloud.

## Project Structure

```text
IntervAI/
│
├── backend/
│   ├── apps/
│   │   ├── accounts/
│   │   ├── interviews/
│   │   └── ai_engine/
│   │
│   ├── intervai_backend/
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   └── utils/
│   │
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

Install the following before running the project:

- Python 3.13 or compatible version.
- Node.js and npm.
- MySQL Server.
- Git.
- Google Gemini API key.

### 1. Clone the Repository

```bash
git clone https://github.com/mahendransneha010-commits/IntervAI.git
```

Navigate into the project:

```bash
cd IntervAI
```

### 2. Backend Setup

Open a terminal in the project folder:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install the required Python packages:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` folder.

Add your own configuration values:

```env
SECRET_KEY=your_django_secret_key
DEBUG=True

DB_NAME=intervai_db
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_HOST=localhost
DB_PORT=3306

GEMINI_API_KEY=your_gemini_api_key
```

Use the variable names expected by your Django `settings.py` and AI service configuration.

**Security:** Never upload your actual `.env` file or API keys to GitHub.

### 4. Create the MySQL Database

Open MySQL and execute:

```sql
CREATE DATABASE intervai_db;
```

Make sure the MySQL user configured in your `.env` file has the necessary permissions to access this database.

### 5. Apply Database Migrations

From the backend folder, run:

```bash
python manage.py makemigrations
python manage.py migrate
```

### 6. Start the Backend Server

```bash
python manage.py runserver
```

Backend server:

```text
http://127.0.0.1:8000/
```

### 7. Frontend Setup

Open another terminal and navigate to the frontend folder:

```bash
cd frontend
```

Install frontend dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Frontend application:

```text
http://localhost:5173/
```

Open the application in Google Chrome or Microsoft Edge.

## Application Workflow

1. Register a new account.
2. Log in using your email and password.
3. Open the dashboard.
4. Start a new interview.
5. Select the job role and experience level.
6. Generate interview questions.
7. Listen to the AI-generated questions.
8. Answer using your microphone or keyboard.
9. Review and edit your answer.
10. Submit the answer for AI evaluation.
11. Listen to the AI feedback.
12. Complete the interview and review your results.

## API Endpoints

The backend provides REST API endpoints for authentication, interview management, question generation, and answer evaluation.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register/` | Register a user |
| POST | `/api/auth/login/` | Obtain JWT tokens |
| POST | `/api/auth/refresh/` | Refresh access token |
| GET | `/api/auth/profile/` | Retrieve user profile |
| POST | `/api/interviews/sessions/` | Create interview session |
| GET | `/api/interviews/sessions/list/` | List interview sessions |
| GET | `/api/interviews/sessions/<session_id>/questions/` | Retrieve questions |
| POST | `/api/interviews/sessions/<session_id>/questions/create/` | Create a question |
| POST | `/api/interviews/sessions/<session_id>/questions/<question_id>/answer/` | Submit an answer |
| GET | `/api/interviews/sessions/<session_id>/answers/` | Retrieve interview answers |

AI generation and evaluation endpoints are provided by the `ai_engine` application.

Authenticated endpoints require a valid JWT access token.

## Testing

### Frontend Transcript Formatter Tests

From the project root:

```bash
node --test frontend/src/utils/transcriptFormatter.test.js
```

### Frontend Lint

```bash
npm --prefix frontend run lint
```

### Frontend Production Build

```bash
npm --prefix frontend run build
```

Backend tests are available in the Django application test modules.

## Browser Compatibility

- Google Chrome and Microsoft Edge are recommended for microphone-based speech recognition.
- Speech recognition support varies across browsers.
- Browser text-to-speech availability depends on the device and installed voices.
- Microphone access requires user permission.
- Production deployments must use HTTPS for microphone access.
- If speech recognition is unsupported, candidates can still type their answers manually.

## Future Enhancements

- Deploy the application using Docker and AWS EC2.
- Configure HTTPS and a custom domain.
- Improve interview analytics and performance tracking.
- Add more job roles and interview categories.
- Enhance voice interaction and speech recognition support.

## Developer

**Project:** IntervAI – AI-Powered Mock Interview Platform

**GitHub Repository:**  
https://github.com/mahendransneha010-commits/IntervAI

**Purpose:** To help candidates improve technical knowledge, communication skills, and interview confidence through AI-powered mock interviews.

---

*IntervAI combines AI-driven question generation, voice interaction, and personalized answer evaluation to create an interactive interview preparation experience.*