# Viva guide - MediCare HMS

Short answers you can say aloud. Open the file named in each topic while you answer. Both members should be able to answer every topic.

## Topics

1. Project overview
2. Architecture (React, Django, SQLite)
3. Database design
4. Authentication
5. Role-based access control
6. REST API design
7. Serializers and validation
8. Appointment double-booking prevention
9. Billing logic
10. Reports and charts
11. Notifications
12. React structure and routing
13. State management and the API layer
14. Forms and client-side validation
15. Error handling
16. Security
17. Testing
18. Limitations and future work

---

## 1. Project overview

**Q1. What does your project do?**
It manages the daily work of a hospital: patient registration, doctors and departments, appointments, medical records, prescriptions, billing, reports and notifications, for four roles.

**Q2. Who are the users and what can each do?**
Admin manages everything including users and settings. Doctor sees own appointments, writes records and prescriptions. Receptionist registers patients, books appointments, creates invoices. Patient requests appointments and reads own prescriptions, records and bills.

**Q3. Which technologies and why?**
React for a fast single-page UI, Django REST Framework for a quick, safe API with built-in auth, serializers and pagination, SQLite because it needs no setup for a course project and Django can switch to PostgreSQL by changing settings.

## 2. Architecture

**Q4. How do frontend and backend talk?**
React calls the REST API with `fetch` and JSON. All calls go through one file, `frontend/src/services/api.js`, which adds the token header and turns error responses into an `ApiError`.

**Q5. Why separate frontend and backend?**
Each can be developed, tested and deployed alone, and the same API could serve a mobile app later. It also forces the server to enforce security instead of trusting the UI.

**Q6. What is the Vite proxy for?**
In development the browser calls `/api` on port 5173 and Vite forwards it to Django on 8000, so there are no CORS problems. CORS is also configured with django-cors-headers.

**Q7. Why one Django app per module?**
Each app (patients, billing, ...) has its own models, serializers, views and urls, so the code is easy to find and explain.

## 3. Database design

**Q8. List your models.**
User, HospitalSetting, Department, Doctor, Patient, Appointment, MedicalRecord, Prescription, PrescriptionItem, Bill, BillItem, Notification (12).

**Q9. Describe the main relationships.**
Doctor belongs to Department and has a one-to-one User. Patient has an optional one-to-one User (online account). Appointment links Patient, Doctor and Department. MedicalRecord and Prescription link to Patient and Doctor, optionally to an Appointment. A Prescription has many PrescriptionItems; a Bill has many BillItems. Notification belongs to a User.

**Q10. Why a custom user model?**
To log in with email and store a `role`. Django recommends choosing it at the start of a project because it is hard to change later.

**Q11. Why are Doctor and Patient separate from User?**
A User is only an account. A patient can exist without a login (registered at the front desk), and a doctor has extra data like fee and working days.

**Q12. How are Patient ID and invoice numbers made?**
After saving, the server formats the primary key: `PT-00001`, `INV-00001`. This is unique and needs no extra counter.

**Q13. What are migrations?**
Python files describing schema changes. `makemigrations` creates them from model changes and `migrate` applies them to the database.

## 4. Authentication

**Q14. How does login work?**
`POST /api/auth/login/` checks email and password with Django's `authenticate`. If correct it returns a DRF token and the user. The frontend saves the token in localStorage (`medicare_token`) and sends `Authorization: Token ...` on every call.

**Q15. How are passwords stored?**
Hashed with Django's PBKDF2 through `set_password`/`create_user`. We never store or return plain passwords.

**Q16. What happens on refresh?**
`AuthContext` finds the token, calls `/api/auth/me/`, and restores the user. If the token is invalid the user is logged out.

**Q17. Token vs session authentication?**
Tokens suit a separate React app and are simple to explain. Sessions with httpOnly cookies are safer against XSS but need CSRF handling. Mentioned as future work.

## 5. Role-based access control

**Q18. How is RBAC implemented?**
`config/permissions.py` has `RoleBasedPermission`. Every ViewSet declares a `role_map` such as `"create": [ADMIN, RECEPTIONIST]`. The permission checks the request user's role against the action.

**Q19. Is hiding menu items enough?**
No. The sidebar and route guards are only for usability. Anyone can call the API directly, so the backend rejects forbidden roles with 403. Our tests check this.

**Q20. What is row-level security?**
Allowed roles still only see allowed rows. `get_queryset` filters: a patient gets only their own appointments, records, prescriptions and bills; a doctor only their own. Requesting someone else's id returns 404.

**Q21. How does the frontend guard routes?**
`ProtectedRoute` checks login and allowed roles and redirects. After login, the user returns to the page they first asked for.

## 6. REST API design

**Q22. What is REST?**
Resources have URLs (`/patients/5/`) and HTTP methods express actions: GET read, POST create, PUT/PATCH update, DELETE remove, with status codes like 200, 201, 400, 401, 403, 404.

**Q23. ViewSet and router?**
A `ModelViewSet` gives list, create, retrieve, update and delete in one class. The router builds the URLs. Extra operations use `@action`, such as `/appointments/5/confirm/`.

**Q24. How do pagination, search and filtering work?**
Settings use `PageNumberPagination` (10 per page), `SearchFilter`, `OrderingFilter` and django-filter. Example: `/patients/?search=ali&gender=F&page=2`.

**Q25. Why custom actions instead of PATCH status?**
They express the workflow and allow rules per transition (a doctor may confirm but a patient may not) and create notifications in one place.

## 7. Serializers and validation

**Q26. What does a serializer do?**
Converts model objects to JSON and validates incoming JSON before saving.

**Q27. Where do you validate?**
Field level (`validate_phone`), object level (`validate`), model constraints, and password validators. Example: appointment date not in the past, doctor works that weekday, payment not above balance.

**Q28. How do you save nested data?**
Prescription and bill serializers accept an `items` list. `create`/`update` run inside a transaction so either everything saves or nothing.

**Q29. Why validate on both client and server?**
The client gives fast feedback; the server is the real protection because the client can be bypassed.

## 8. Double booking prevention

**Q30. How do you stop two people booking the same slot?**
Two layers. The serializer checks for an existing pending/confirmed appointment for the same doctor, date and time and returns a clear message. The database has a conditional `UniqueConstraint` (`unique_active_slot_per_doctor`) on doctor, date, time where status is pending or confirmed.

**Q31. Why the database constraint if the serializer already checks?**
Two requests can pass the check at the same moment (race condition). Only the database can guarantee uniqueness; the second insert fails and we return a 400.

**Q32. Why conditional?**
Cancelled and rejected appointments free the slot, so a new booking at that time must be allowed.

**Q33. How does the slot grid work?**
`available-slots` creates 30-minute slots in the doctor's working hours and marks booked times unavailable. On non-working days it returns a message and no slots. The UI disables booked slots.

**Q34. Appointment statuses?**
Pending, confirmed, completed, cancelled, rejected. A patient request starts as pending; staff or the doctor confirm or reject.

## 9. Billing logic

**Q35. How is the total calculated?**
Sum of quantity times unit price over bill items, calculated on the server, never taken from the client.

**Q36. How is the status decided?**
From `amount_paid`: zero is Unpaid, less than total is Partial, equal is Paid. It is recalculated after every payment, so it cannot disagree with the numbers.

**Q37. What if someone pays too much?**
`record-payment` rejects an amount above the balance with a 400 error.

**Q38. Who sees invoices?**
Admin and receptionist manage; patients view and print their own.

## 10. Reports and charts

**Q39. Where does chart data come from?**
Database aggregations (`TruncMonth`, `Count`, `Sum`) in `reports/views.py`. The seed backdates `created_at` so the charts show history. There are no hardcoded numbers in the frontend.

**Q40. Why zero-fill months?**
Months with no data would be missing from the SQL result and the chart would skip them, so the server fills a 6-month series.

**Q41. Which library draws charts?**
Recharts, wrapped in `components/Charts.jsx`.

## 11. Notifications

**Q42. When are notifications created?**
On booking, confirmation, rejection, completion, cancellation and new patient registration. `notifications/services.py` has `notify()` and `staff_users()`.

**Q43. How are reminders sent?**
`python manage.py send_reminders` creates reminders for confirmed appointments in the next 24 hours. Run it daily with cron or Task Scheduler. It is not automatic inside the app.

## 12. React structure and routing

**Q44. How is the frontend organised?**
`pages/` (one per screen), `components/` (reusable), `context/` (auth, toast/confirm), `hooks/`, `services/api.js`, `utils/`, `styles/global.css`.

**Q45. How does React Router work here?**
`App.jsx` defines routes. Public: landing, login, register. Protected routes sit inside `AppLayout` (sidebar and topbar) with role guards. Unknown URLs show a 404 page.

**Q46. Why no Redux?**
State is small: logged-in user and UI messages live in Context; page data is fetched per page with hooks. Redux would be extra complexity.

## 13. State management and API layer

**Q47. What do your custom hooks do?**
`useFetch` loads data with loading and error state and a `reload`. `usePagedList` adds page, search and filters, on top of it (`useFetch` ignores responses that arrive late).

**Q48. Why one API file?**
One place to set the base URL, token, JSON parsing and error format. Components stay short and a change happens once.

## 14. Forms and client validation

**Q49. How do forms work?**
A reusable `<Form>` takes a list of field definitions (type, required, validators), shows inline errors, disables the button while saving, and maps server `errors` back to the matching fields.

**Q50. What validation do you do?**
Required fields, email format, phone pattern, dates (no future birth date, no past appointment), amounts above zero, password strength and confirmation.

## 15. Error handling

**Q51. How are API errors shaped?**
A custom exception handler always returns `{detail, errors}`, so the frontend handles every failure the same way.

**Q52. What does the user see on failure?**
Inline field errors, toast messages, an error state with a Retry button for failed loads, empty states with guidance, and confirmation dialogs before deleting.

## 16. Security

**Q53. Which attacks have you considered?**
SQL injection: Django ORM uses parameters. XSS: React escapes output. CSRF: not applicable to header tokens. Broken access control: server RBAC and row-level checks. Weak passwords: Django validators. Secrets: kept out of Git; the database file is ignored.

**Q54. What would you change for production?**
`DEBUG=0`, a secret key from the environment, HTTPS, PostgreSQL, a WSGI server, httpOnly cookie auth, rate limiting on login, and audit logging.

## 17. Testing

**Q55. How did you test?**
60 Django API tests (auth, RBAC, row-level security, CRUD, validation, double booking, billing math, reports, notifications), a Playwright browser test of 79 checks, a clean production build and lint. See `docs/TESTING_REPORT.md`.

**Q56. What bug did testing find?**
Examples: doctors could not create records because the doctor field was required (fixed by forcing the logged-in doctor), and a login redirect problem found by the browser test.

## 18. Limitations and future work

**Q57. What is not done?**
Email/SMS, payment gateway, file uploads (lab reports), audit trail, automatic scheduling of reminders, multi-hospital support, and automated frontend unit tests.

**Q58. How would you scale it?**
PostgreSQL, caching for reports, background jobs (Celery) for reminders, and deployment behind Nginx and Gunicorn.

---

## Demo script (about 8 minutes)

1. **Start (30 s):** Show the landing page, then Log in. Show an empty-form submit and a wrong password to show validation.
2. **Admin (2 min):** Login as admin. Dashboard cards and charts. Patients: search "ali", filter, add a patient (show the generated PT ID), try a duplicate email. Departments: try deleting one with doctors (blocked).
3. **Double booking (2 min):** Appointments, New. Pick a doctor and date; the slot grid appears. Book 10:00. Open New again, same doctor and date: the 10:00 slot is disabled. Mention the database constraint.
4. **Receptionist and billing (1.5 min):** Login as receptionist. Create an invoice with two items. Record a partial payment (status Partial), try overpaying (error), then Mark as paid. Print preview.
5. **Doctor (1.5 min):** Login as `dr.fatima`. Confirm a pending appointment. Add a medical record and a prescription with two medicines. Open and print the prescription.
6. **Patient (1 min):** Login as `patient1`. Request an appointment. Show notifications, prescriptions and bills (only own data). Try to open `/patients` and show the redirect.
7. **Finish (30 s):** Show Reports and the mobile layout (narrow the window). Mention 60 backend tests and the E2E test.

**Tips:** Reseed before the viva with `python manage.py seed_demo --reset`. Keep both servers running. Have `docs/API.md` open in case you are asked about endpoints.
