# MediCare HMS - Hospital Management System

A full-stack hospital management system built for the *Web Application Development* final project.
Four roles (Admin, Doctor, Receptionist, Patient) work on one shared database through a React
single-page app and a Django REST API.

**Group members:** Laiba Shakoor (261940471), Waleed Asif (271045628)
**GitHub repository: https://github.com/LaibaShakoor28/medicare-hms


## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Fetch API, plain CSS3 (no UI framework), Recharts, lucide-react, built with Vite |
| Backend | Python, Django 6.1, Django REST Framework 3.18, django-filter, django-cors-headers |
| Database | SQLite |
| Auth | DRF token authentication, custom user model (login by email) |

## Features

- **Dashboard** per role, with live statistics and charts (admin, doctor, receptionist, patient).
- **Patients**: registration, auto-generated Patient ID (`PT-00001`), search, filters, pagination, profile with history tabs.
- **Doctors and departments**: directory, specialisation, working days, consultation fee. A department that still has doctors cannot be deleted.
- **Appointments**: book by doctor, date and a 30-minute slot grid. **Double booking is prevented** in the API and by a database constraint. Status workflow: pending, confirmed, completed, cancelled, rejected. List and calendar views. Patients can request, doctors approve.
- **Medical records**: symptoms, diagnosis, treatment, notes, follow-up date.
- **Prescriptions**: several medicines per prescription, printable page.
- **Billing**: itemised invoices, partial payments, status derived from payments (paid, partial, unpaid), printable invoice.
- **Reports**: monthly registrations, appointments, doctor workload and revenue, calculated from the database.
- **Notifications**: created automatically when appointments are booked, confirmed, rejected, completed or cancelled and when a patient registers; unread badge and a `send_reminders` command.
- **Security**: role-based permissions enforced on the server, row-level rules (a patient only ever sees their own data), hashed passwords, validation on both client and server.

## Project structure

```
medicare-hms/
  backend/            Django project
    config/           settings, urls, permissions, pagination, error handler
    accounts/         User model, auth endpoints, users + hospital settings, seed_demo command
    departments/ doctors/ patients/ appointments/
    medical_records/ prescriptions/ billing/ notifications/ reports/
    tests/            60 API tests
  frontend/           React app (src/pages, components, context, hooks, services, utils, styles)
  tests-e2e/          Playwright browser test (79 checks)
  docs/               API docs, viva guide, testing report, screenshots checklist, screenshots
```

## Setup

You need Python 3.12+ and Node 20+.

### 1. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo        # demo data (add --reset to wipe and re-create it)
python manage.py runserver        # http://localhost:8000
```

Optional environment variables (defaults work for local development): `DJANGO_SECRET_KEY`,
`DJANGO_DEBUG` (`1` or `0`), `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`. See `backend/.env.example`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                       # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:8000`, so no frontend configuration is needed.
Open <http://localhost:5173>.

## Demo accounts (created by `seed_demo`)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@medicare.test` | `Admin@12345` |
| Doctor | `dr.fatima@medicare.test` (also `dr.ayesha`, `dr.hamza`, `dr.sara`, `dr.bilal`) | `Doctor@12345` |
| Receptionist | `reception@medicare.test` | `Reception@123` |
| Patient | `patient1@medicare.test` ... `patient5@medicare.test` | `Patient@12345` |

The login page also has one-click buttons that fill these in. All names and data are fictional.
Seed data: 5 departments, 5 doctors, 15 patients, 10 appointments, 5 medical records, 5 prescriptions, 6 bills.

## Running the tests

```bash
cd backend && python manage.py test          # 60 API tests, about 40 seconds
cd frontend && npm run lint && npm run build
```

The browser test (`tests-e2e/e2e.py`) needs both servers running, freshly seeded data and Playwright
(`pip install playwright`, plus a Chrome or Chromium). See `docs/TESTING_REPORT.md`.

## Documentation

- [API documentation](docs/API.md)
- [Viva guide](docs/VIVA_GUIDE.md) (18 topics, 50+ questions, demo script)
- [Testing report](docs/TESTING_REPORT.md)
- [Screenshots checklist](docs/SCREENSHOTS_CHECKLIST.md) and ready-made [screenshots](docs/screenshots)

## Known limitations

- Runs on the Django development server and SQLite; production would need a WSGI server, PostgreSQL, HTTPS and a secret key from the environment.
- Tokens are stored in `localStorage` (simple and fine for a course project; httpOnly cookies are safer).
- Notifications are in-app only (no email or SMS). Reminders are generated by a command, not a scheduler.
- Payments are recorded manually; there is no payment gateway.
