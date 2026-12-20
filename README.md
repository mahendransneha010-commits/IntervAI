# IntervAI – AI-Powered Mock Interview Platform

## About the Project

IntervAI is an AI-powered mock interview platform developed to help candidates prepare for technical interviews. Users can practice interview questions based on their selected job role and experience level.

The application uses Google Gemini AI to generate technical interview questions and evaluate candidate answers. After submitting an answer, users receive a score and feedback to understand their performance and improve their interview skills.

## Features

- User registration and login.
- JWT-based authentication.
- Dashboard to manage interview sessions.
- Select job role and experience level.
- Generate five technical questions using Gemini AI.
- Submit answers to interview questions.
- AI-based answer evaluation.
- Receive scores and feedback.
- View previous interview sessions and results.

## Technologies Used

**Frontend**
- React.js
- Vite
- Tailwind CSS

**Backend**
- Python
- Django
- Django REST Framework

**Database**
- MySQL

**AI Integration**
- Google Gemini API

**Authentication**
- JSON Web Token (JWT)

## How the Project Works

1. Users register and log in to the application.
2. After successful login, they can access the dashboard.
3. Users select their preferred job role and experience level.
4. Django creates a new interview session and stores it in MySQL.
5. Gemini AI generates five technical interview questions based on the selected role.
6. Users read the questions and submit their answers.
7. Gemini AI evaluates the answers based on technical correctness, clarity, and completeness.
8. The application displays a score out of 10 and constructive feedback.
9. Users can review their interview results and previous sessions.

## Project Structure

The project is divided into two main folders: backend and frontend.

**Backend (Django)**

- apps/
  - accounts/ – Handles user registration, login and authentication.
  - interviews/ – Manages interview sessions, questions and answers.
  - ai_engine/ – Handles Gemini AI integration and answer evaluation.
- intervai_backend/ – Contains Django project settings and URL configuration.
- manage.py – Used to execute Django management commands.
- requirements.txt – Contains backend Python dependencies.

**Frontend (React)**

- src/
  - pages/ – Contains Login, Register, Dashboard, Interview Setup, Interview Questions, Interview Answers and Interview Results pages.
  - App.jsx – Main application component and page routing.
  - main.jsx – React application entry point.
  - index.css – Tailwind CSS import.
- public/ – Contains static assets.
- package.json – Contains frontend dependencies and scripts.
- package-lock.json – Contains locked dependency versions.

**Root Folder**

- .gitignore – Specifies files and folders excluded from Git.
- README.md – Contains project description and setup instructions.

## Installation and Setup

### Prerequisites

Before running the project, install:

- Python
- Node.js and npm
- MySQL Server
- Git
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd IntervAI
```

### 2. Backend Setup

Navigate to the backend folder.

```bash
cd backend
```

Create a virtual environment.

```bash
python -m venv venv
```

Activate the virtual environment on Windows.

```bash
venv\Scripts\activate
```

Install the required packages.

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the backend folder and configure your environment variables.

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

Create a MySQL database named `intervai_db` and ensure your Django database configuration matches your local MySQL credentials.

Run database migrations.

```bash
python manage.py migrate
```

Start the Django development server.

```bash
python manage.py runserver
```

Backend URL: http://127.0.0.1:8000/

### 3. Frontend Setup

Open another terminal and navigate to the frontend folder.

```bash
cd frontend
```

Install the frontend dependencies.

```bash
npm install
```

Start the React development server.

```bash
npm run dev
```

Frontend URL: http://localhost:5173/

## API Endpoints

The following APIs are used in the application:

- POST `/api/auth/register/` – Register a new user.
- POST `/api/auth/login/` – Authenticate a user.
- GET `/api/auth/profile/` – Retrieve user profile information.
- POST `/api/auth/refresh/` – Refresh the JWT access token.
- POST `/api/interviews/sessions/` – Create a new interview session.
- GET `/api/interviews/sessions/list/` – Retrieve previous interview sessions.
- POST `/api/ai/sessions/{id}/generate-questions/` – Generate AI interview questions.
- POST `/api/ai/sessions/{id}/questions/{question_id}/evaluate/` – Evaluate a submitted answer.
- GET `/api/ai/sessions/{id}/results/` – Retrieve interview results.

## What I Learned

While developing this project, I learned how to:

- Build user interfaces using React.
- Develop REST APIs using Django REST Framework.
- Connect a React frontend with a Django backend.
- Work with MySQL databases.
- Implement JWT authentication.
- Integrate Google Gemini AI into a full-stack application.
- Handle API requests and errors.
- Generate AI-based interview questions.
- Evaluate user answers and store interview results.

## Future Improvements

- Add voice-based mock interview practice.
- Introduce an interview timer.
- Provide detailed performance analytics.
- Support additional job roles and technical subjects.
- Provide personalized interview preparation recommendations.

## Author

Developed as a full-stack AI-powered mock interview project using React, Django, MySQL, and Google Gemini AI.