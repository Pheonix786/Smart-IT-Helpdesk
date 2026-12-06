# Smart IT Helpdesk

**Smart IT Helpdesk** is an AI-assisted IT Service Management (ITSM) web application for handling internal IT support requests. It provides role-based workspaces for employees, technicians, and administrators, with ticket tracking, technician assignment, service-level monitoring, notifications, analytics, and an experimental machine-learning category suggestion.

> **Project status:** MCA capstone project — actively developed. Some capabilities, especially AI classification and security-question-based account recovery, are intended for academic demonstration and require further hardening before production use.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [User Roles](#user-roles)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Database Configuration](#database-configuration)
- [Run the Application](#run-the-application)
- [AI Ticket Classification](#ai-ticket-classification)
- [Security Notes](#security-notes)
- [API Documentation](#api-documentation)
- [Testing Checklist](#testing-checklist)
- [Current Development Status](#current-development-status)
- [Contributing](#contributing)

## Overview

The application centralizes IT support operations:

1. Employees submit tickets and follow their progress.
2. Technicians view their assigned work, communicate through ticket comments, and update ticket status.
3. Administrators manage users, technician skills, ticket assignments, service-level performance, and analytics.
4. An experimental AI model suggests a ticket category based on the title and description. The suggestion is advisory and can be reviewed by the user.

The backend enforces authentication and role-based access. Ticket and notification data is scoped to the authenticated user where applicable.

## Features

### 1. Ticket Management

- Create IT support tickets with title, description, category, and priority.
- View tickets relevant to the signed-in employee or technician.
- Assign and reassign tickets through the administrator workspace.
- Track ticket status and ticket history.
- Add comments and follow ticket discussions.
- Search and filter ticket work queues.

### 2. Role-Based Dashboards and Navigation

Each role has a dedicated dashboard and navigation:

| Role | Main workspace sections |
|---|---|
| **Admin** | Overview, Tickets, Users, Technicians, Analytics, Notifications, Profile, Settings, Account & Security |
| **Employee** | Overview, Create Ticket, My Tickets, Notifications, Profile, Settings, Account & Security |
| **Technician** | Overview, Work Queue, Notifications, Profile, Settings, Account & Security |

The role-based sidebar supports desktop collapse/expand and a mobile navigation drawer. Backend protected routes remain responsible for enforcing permissions; hiding a menu item is not a security boundary by itself.

### 3. Technician Assignment and Smart Routing

- Administrators can assign or reassign tickets to technicians.
- Workload information helps administrators understand current technician capacity.
- Smart routing can recommend technicians using configured technician skills, historical category experience, and active workload.
- Recommendations are advisory; the administrator makes the final assignment.

### 4. Technician Skill Management

- Administrators can maintain skill tags for technician accounts.
- Technician skill information contributes to smart-routing recommendations.

### 5. SLA Monitoring

- SLA policies define response and resolution targets according to ticket priority.
- Ticket records track relevant SLA timestamps and status.
- The backend runs an SLA monitoring service while the application is running.
- SLA information is surfaced in administrator monitoring and analytics.

### 6. Notifications

- In-app notifications are generated for supported ticket events such as ticket creation, assignment, comments, and status changes.
- Users can view notifications, see unread counts, mark individual notifications as read, and mark all as read.
- Notification API queries are filtered by the authenticated user's ID, so one user cannot retrieve another user's notifications through these endpoints.

### 7. Administrator Analytics

- Ticket totals, trends, status and category distributions.
- Technician performance and SLA-related reporting.
- Period-based analytics views.
- CSV and PDF report export where supported by the analytics page.

### 8. Profile and Account Security

- Role dashboards include a profile summary and account settings.
- Authenticated users can change their password after verifying their current password.
- Users can configure a security question and answer for account recovery.
- Security answers are normalized and stored as password hashes, not plain text.
- Forgot Password verifies the configured security answer before allowing a password reset.

**Important:** Security-question recovery is weaker than verified-email recovery or multi-factor authentication. It is included as an academic project feature and should be protected with rate limiting, attempt lockout, audit logging, and stronger recovery controls before production use.

### 9. Experimental AI Category Suggestion

- Current category suggestion model: V3.1.
- Text features: TF-IDF with unigram and bigram features.
- Classifier: Logistic Regression.
- Input: ticket title and description.
- Output: suggested ticket category and confidence information.
- The user can review the suggestion; the model does not replace human confirmation.

The available training and holdout examples include synthetic data. Synthetic evaluation results must not be interpreted as proof of production accuracy or generalization to real helpdesk traffic.

## User Roles

| Role | Responsibilities |
|---|---|
| **Employee** | Create support tickets, view own tickets, comment, and follow ticket progress. |
| **Technician** | View assigned tickets, communicate with requesters, and update ticket status. |
| **Admin** | Manage users and roles, technician skills, assignments, SLA monitoring, and analytics. |

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| Charts | Recharts |
| HTTP client | Axios |
| Backend | Python, FastAPI |
| Database | MySQL 8 |
| ORM / Driver | SQLAlchemy, PyMySQL |
| Authentication | JWT bearer tokens |
| Password hashing | `pwdlib` password hashing (Argon2 recommended by the library) |
| AI / Data processing | scikit-learn, Pandas, NumPy, Joblib (for the model workflow) |
| Reports | jsPDF and jsPDF-AutoTable |

Check the backend `requirements.txt` and frontend `package.json` for the exact dependency versions used by the checked-out project.

## Project Structure

The repository is organized into the following main areas. Some optional model or documentation folders may be present depending on the current branch.

```text
Smart-IT-Helpdesk/
├── backend/
│   ├── app/
│   │   ├── core/          # Authentication dependencies and security utilities
│   │   ├── models/        # SQLAlchemy database models
│   │   ├── routers/       # Authentication, users, tickets, admin, notifications
│   │   ├── schemas/       # Pydantic request and response schemas
│   │   ├── services/      # SLA monitoring and supporting services
│   │   ├── database.py
│   │   └── main.py
│   ├── migrations/        # Database migration scripts (when included)
│   ├── requirements.txt
│   ├── create_tables.py
│   ├── seed_roles.py
│   └── seed_domains.py
├── frontend/
│   ├── src/
│   │   ├── components/    # Shared UI, dashboards and ticket components
│   │   ├── context/       # Authentication and theme contexts
│   │   ├── pages/         # Login, registration and role dashboards
│   │   └── services/      # API client
│   └── package.json
├── ml-model/              # Earlier model experiments and datasets, if included
├── ml-model-v3-1/         # V3.1 category model assets, if included
├── database/              # Database resources, if included
├── docs/                  # Project documentation, if included
├── tests/                 # Test resources, if included
└── README.md
```

## Prerequisites

Install the following:

- Windows 10/11 (commands below use PowerShell)
- Python version compatible with the backend dependencies
- Node.js and npm
- MySQL Server 8.x
- MySQL Workbench (recommended)
- Git

## Installation and Setup

### 1. Clone the repository

```powershell
git clone https://github.com/Pheonix786/Smart-IT-Helpdesk.git
cd Smart-IT-Helpdesk
```

If you already have the repository cloned, open a terminal in the existing project folder and pull the latest branch before applying changes:

```powershell
git pull origin main
```

### 2. Create and configure the database

Start the MySQL service and create the database:

```sql
CREATE DATABASE smart_it_helpdesk;
```

Create a private `.env` file in the `backend` directory. The backend database configuration reads the following variables:

```dotenv
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_HOST=localhost
DB_PORT=3306
DB_NAME=smart_it_helpdesk

JWT_SECRET=replace_with_a_long_random_secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

Use your own local database credentials. Do not commit `.env` or real secrets to GitHub.

### 3. Set up the backend

Open PowerShell in the project root:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

If PowerShell prevents environment activation, use the Python executable inside `backend\venv\Scripts\python.exe` directly or configure the appropriate execution policy for your machine.

### 4. Create tables and seed initial records

From the `backend` directory:

```powershell
python create_tables.py
python seed_roles.py
python seed_domains.py
```

Run the seed scripts according to their implementation and your database state. Avoid inserting duplicate seed records.

### 5. Apply the account-security migration (Phase 8)

If your checked-out code includes the Phase 8 security-question recovery feature, run this migration once from the `backend` directory:

```powershell
python migrations/add_account_security_fields.py
```

The migration adds nullable `security_question` and `security_answer_hash` columns to the existing `users` table. It checks whether the columns already exist before adding them and can be safely re-run.

Existing users must configure a security question from **Account & Security** before using Forgot Password.

### 6. Set up the frontend

Open a second terminal in the project root:

```powershell
cd frontend
npm install
```

The current API client is configured for the local backend at `http://127.0.0.1:8000`. Update `frontend/src/services/api.js` if your backend runs at a different address.

## Run the Application

### Start the backend

From the `backend` directory, activate the virtual environment and run:

```powershell
python -m uvicorn app.main:app --reload
```

The backend runs at:

```text
http://127.0.0.1:8000
```

### Start the frontend

From the `frontend` directory, run:

```powershell
npm run dev
```

Vite prints the local frontend URL in the terminal (commonly `http://localhost:5173`).

### Sign in and test role access

Use accounts created through the application's registration/admin workflow. Confirm that each account has the intended role and is active. Test Admin, Employee, and Technician separately.

## AI Ticket Classification

The AI model is an experimental component. Model files and training scripts are maintained separately from the main FastAPI/React workflow when included in the repository.

Before using or retraining a model:

1. Confirm the model artifact path expected by the backend.
2. Confirm the training dataset labels and category names match the API schema.
3. Evaluate against a holdout set that was not used for training.
4. Review class-level precision, recall, F1-score, and confusion matrix.
5. Validate with representative, properly labelled real tickets before making performance claims.

Do not describe synthetic-data accuracy as production accuracy.

## Security Notes

- Keep `.env`, JWT secrets, database passwords, and private credentials out of version control.
- Use strong, unique passwords for database and application accounts.
- The backend validates JWTs and checks the active user account.
- Protected API routes enforce authorization on the server.
- Notifications are scoped to the authenticated user.
- Security-question answers are hashed. Do not log or expose recovery answers.
- Security-question recovery is not a substitute for MFA or verified-email recovery.
- Configure HTTPS, rate limiting, audit logging, backups, and secure deployment settings before public hosting.
- Review `.gitignore` and `git status` before every push. Do not commit virtual environments, `node_modules`, build output, private datasets, credentials, or local database dumps.

## API Documentation

When the backend is running, open the interactive FastAPI documentation:

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

Available route groups include authentication, users, tickets, administrator operations, and notifications. Exact endpoints may change as the capstone evolves; the running API documentation is the source of truth.

## Testing Checklist

Before presenting or deploying a build, verify:

- [ ] Backend starts without import or database errors.
- [ ] Frontend starts and builds successfully (`npm run build`).
- [ ] Login, logout, and session restoration work.
- [ ] Employee can create and view only their own tickets.
- [ ] Technician can view assigned tickets and update allowed ticket fields.
- [ ] Admin can manage users, technician skills, assignments, and analytics.
- [ ] Smart routing returns recommendations and manual assignment still works.
- [ ] Notifications show only the signed-in user's records and read status updates correctly.
- [ ] Sidebar navigation works on desktop and mobile for all three roles.
- [ ] Password change verifies the current password.
- [ ] Forgot Password works only after a security question has been configured.
- [ ] SLA monitoring and ticket status workflow continue to work.
- [ ] AI suggestions are treated as advisory and reviewed by a human.

## Current Development Status

Implemented project areas include:

- Role-based employee, technician, and admin dashboards.
- Ticket creation, assignment, comments, status workflow, and history.
- Technician workload and skill-aware routing recommendations.
- SLA monitoring and analytics.
- In-app notifications with user-specific access and read management.
- Role-specific collapsible sidebar navigation and notification centre (Phase 8).
- Profile and account-security pages, password change, and security-question recovery (Phase 8).
- Experimental V3.1 ticket-category suggestion.

Potential future work includes improving AI training data with reviewed real-world examples, adding priority prediction only after obtaining labelled priority data, strengthening account recovery, adding automated tests, and preparing a secure deployment configuration.

## Contributing

This is an academic capstone project. For local development:

1. Create a feature branch.
2. Keep changes focused and preserve existing workflows.
3. Run backend and frontend checks before committing.
4. Never commit secrets, local databases, virtual environments, or `node_modules`.
5. Document database migrations and any new environment variables.

## Disclaimer

This software is developed for academic and demonstration purposes. Review security, privacy, model performance, and operational reliability before using it with real organizational data or deploying it publicly.
