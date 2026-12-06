Smart IT Helpdesk
An AI-assisted IT Service Management (ITSM) web application for managing
internal IT support requests, assigning technicians, tracking ticket
progress, and monitoring service-level agreements (SLAs).
Project status: MCA capstone project under active development. The
AI classification model is experimental and must be evaluated with
representative data before being treated as production-ready.

Table of Contents
- Overview
- Core Features
- Technology Stack
- User Roles
- Project Structure
- Prerequisites
- Local Setup
- Database Setup
- Running the Application
- AI Model
- API Documentation
- Security and Configuration
- Testing
- Current Development Roadmap
- Contributing
- Disclaimer
Overview
Smart IT Helpdesk provides a centralized portal where employees can
raise IT support tickets and follow their progress. Technicians can work
on assigned tickets, communicate with requesters, and update ticket
status. Administrators can manage users, allocate work, monitor SLA
performance, and review analytics.

The application also includes an experimental machine-learning feature
that suggests a ticket category from its title and description. The
suggestion is advisory: the employee remains responsible for reviewing
the category and submitting the ticket.
Core Features
Ticket Management
- Create support tickets with a title, description, category, and
  priority.
- View tickets relevant to the signed-in user.
- Track ticket status through the support workflow.
- Add comments and view ticket discussions.
- Maintain ticket status history.
Role-Based Access
The application supports three roles: - Employee: create tickets,
view their own tickets, comment, and follow progress. - Technician:
view assigned work, communicate with employees, and update ticket
status. - Administrator: manage users and tickets, assign
technicians, and monitor operations.

Access to protected operations is controlled by the backend.
Technician Assignment and Workload
- Admins can assign or reassign tickets to technicians.
- Workload information helps administrators understand technician
  capacity.
- Smart routing can recommend technicians using configured technician
  skills, historical category experience, and active workload.
- Recommendations are advisory; an administrator makes the final
  assignment.
Technician Skill Management
- Administrators can maintain skills for technician accounts.
- Skill information is used by the smart-routing recommendation
  feature.
SLA Monitoring
- Tickets use configured SLA policies based on priority.
- Response and resolution deadlines are recorded.
- The application tracks first response and SLA breach timestamps.
- SLA information is available for monitoring and analytics.
Notifications
- In-app notifications support important ticket events such as
  creation, assignment, comments, and status changes.
- Users can view notifications and manage their read status.
Admin Analytics
- Dashboard analytics summarize ticket activity and operational
  performance.
- Reports include ticket trends, distributions, technician
  performance, and SLA information.
- CSV/PDF export functionality is available in the analytics area.
Experimental AI Category Suggestion
- The current V3.1 model uses TF-IDF text features and Logistic
  Regression.
- It suggests a category from the ticket title and description.
- The employee can review the suggestion and choose whether to apply
  it.
- The model was trained and evaluated using synthetic datasets;
  reported synthetic evaluation results are not a guarantee of
  real-world performance.
Technology Stack
  Layer                  Technology
  Frontend               React
Styling                Tailwind CSS
Charts                 Recharts
Backend                Python, FastAPI
Database               MySQL 8
ORM                    SQLAlchemy
Database driver        PyMySQL
Data processing / ML   Pandas, NumPy, scikit-learn
Model persistence      Joblib
Authentication         JWT-based authentication
Password hashing       Argon2

Check the project dependency files for the exact installed versions.
User Roles
  Role                                Main responsibilities
  Employee                            Submit and track support tickets;
communicate through comments

  Technician                          Handle assigned tickets and update
their progress
Admin                               Manage users, skills, assignments,
SLA monitoring, and analytics
Project Structure
The repository is organized into the following main areas. Individual
filenames may evolve during development.
Smart-IT-Helpdesk/
├── frontend/       # React application
├── backend/        # FastAPI application and database integration
├── ml-model/       # Earlier machine-learning work and datasets
├── ml-model-v3-1/  # Selected V3.1 category model, training and evaluation assets
├── database/       # Database-related project resources
├── docs/           # Project documentation
├── tests/          # Test resources
├── screenshots/    # Application screenshots
└── README.md
Prerequisites
Install the following before running the application:
- Windows 10/11 (the commands below use PowerShell)
- Python compatible with the backend dependencies
- Node.js and npm
- MySQL Server 8.x
- MySQL Workbench (recommended for database administration)
- Git
Local Setup
1. Clone the repository
git clone https://github.com/Pheonix786/Smart-IT-Helpdesk.git
cd Smart-IT-Helpdesk
2. Configure the database
1. Start the MySQL service.
2. Create the application database:
CREATE DATABASE smart_it_helpdesk;
3. Configure the backend database connection using the project's
   existing configuration in backend/app/database.py and its
   environment settings.
4. Do not commit database passwords, JWT secrets, or other credentials.
3. Set up the backend environment
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
Install the dependencies from the dependency file present in the backend
directory. For example, if the project contains requirements.txt:
python -m pip install -r requirements.txt
If PowerShell blocks virtual-environment activation, use the appropriate
execution-policy setting for your machine or run the environment's
Python executable directly.
4. Create database tables and seed required records
From the backend directory, run the project's table-creation script:
python create_tables.py
Run the existing seed scripts when required by your local setup, for
example:
python seed_roles.py
python seed_domains.py
Only run seed scripts according to their current implementation and
database state. Avoid repeatedly inserting duplicate seed records.
5. Set up the frontend
Open a second terminal:
cd frontend
npm install
If the frontend requires an API base URL, configure it using the
environment variable name expected by frontend/src/services/api.js. Do
not guess or rename the variable without checking that file.
Running the Application
Start the backend
From the backend directory, with the virtual environment active:
python -m uvicorn app.main:app --reload
The local API is typically available at:
http://127.0.0.1:8000
Start the frontend
From the frontend directory:
npm run dev
Use the local URL printed by the frontend development server.
Database Setup
The application uses MySQL. The database schema is represented by
SQLAlchemy models in the backend.

The known application entities include:
- Roles
- Users
- Tickets
- Comments
- Ticket history
- Allowed email domains
- SLA policies
- Notifications
- Technician skills
The exact schema should be taken from the current backend models and
table-creation scripts. Back up the database before applying schema or
data changes.
AI Model
The current category-suggestion implementation is an experimental V3.1
model.
Current approach
- Text input: ticket title and description.
- Text representation: TF-IDF with unigram and bigram features.
- Classifier: Logistic Regression.
- Output: suggested ticket category and confidence score.
- Human review: required; the model does not create a ticket or
  silently override the employee's selection.
Important evaluation note
The training and holdout datasets used during development are synthetic.
Synthetic holdout performance is useful for development diagnostics, but
it does not establish accuracy on real helpdesk tickets.

Future model improvements should use diverse, correctly labelled
examples, careful duplicate checks, a separate holdout set, per-class
metrics, and human review. Priority prediction is a separate task and
requires examples labelled with priority; category-only training data
cannot train a valid priority classifier.
API Documentation
When the backend is running, open FastAPI's interactive documentation:
http://127.0.0.1:8000/docs
The OpenAPI documentation lists the routes currently registered by the
backend. Refer to it for the latest request and response schemas.
Security and Configuration
- Keep .env files and credentials private.
- Never commit database passwords, JWT signing secrets, access tokens,
  or private keys.
- Use strong, unique secrets outside local development.
- Keep authentication and role checks enabled on protected endpoints.
- Do not upload real employee data, credentials, confidential
  descriptions, or personal information into public training datasets.
- Review and sanitize ticket text before using it for model training.
- Use HTTPS and production-grade server configuration before public
  deployment.
- Do not treat AI predictions as security decisions or automatic
  priority decisions without suitable validation and human oversight.
Testing
Before accepting a change, verify the affected workflows, including:
- Employee ticket creation and ticket listing.
- Technician assigned-ticket view and status updates.
- Comments and notifications.
- Admin user management and technician skill management.
- Manual ticket assignment and smart-routing recommendations.
- SLA deadline and breach monitoring.
- Analytics and report exports.
- AI category suggestion and manual category selection.
Run the project's available automated tests from the locations and
commands defined by its current test configuration. Also test the
frontend and backend together in a local environment.
Current Development Roadmap
The project has progressed through these implementation areas:
1. In-app notifications.
2. Admin ticket assignment and workload management.
3. Technician dashboard and ticket workspace.
4. Admin analytics.
5. AI category classification (V3.1).
6. Smart technician routing.
7. Technician skill management.
8. AI Ticket Intelligence improvements --- planned and under
   development.
The roadmap may change based on project-guide feedback, testing, and
capstone requirements.
Contributing
For project changes:
1. Review the latest version of the files before editing.
2. Preserve existing functionality unless a change is explicitly
   approved.
3. Make focused changes and document any database or environment
   updates.
4. Test the affected employee, technician, and admin workflows.
5. Never commit secrets, local virtual environments, build outputs, or
   private datasets.
Disclaimer
Smart IT Helpdesk is an academic capstone project under development.
Features, security controls, analytics, and machine-learning predictions
must be tested and reviewed before any production use. AI suggestions
are experimental and should always be reviewed by a human.