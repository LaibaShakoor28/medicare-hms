# Testing report

All results below come from real runs on the final code (Django 6.1.4, Chrome via Playwright).

| Check | Command | Result |
|---|---|---|
| Backend API tests | `cd backend && python manage.py test` | **60 tests, all passed** (about 40 s) |
| Browser end-to-end test | `python tests-e2e/e2e.py` (servers running, freshly seeded) | **79 / 79 checks passed**, no console errors, no 5xx responses |
| Frontend production build | `cd frontend && npm run build` | Succeeds |
| Frontend lint | `cd frontend && npm run lint` | No errors |

## Backend tests (`backend/tests/test_api.py`)

Authentication (register, login, wrong password, logout, change password, password rules); role permissions for every module (allowed and forbidden roles); row-level security (a patient or doctor cannot read another person's data); CRUD, search, filters and pagination; validation errors; double booking in the API and at the database constraint, and slot reuse after cancel; slot generation and non-working days; the appointment status workflow; medical records and prescriptions with several items; bill totals, partial and full payment, overpayment rejection, mark paid and unpaid; report numbers compared with the database; notifications and unread counts; admin user management and hospital settings.

## Browser test (`tests-e2e/e2e.py`)

Runs in a real browser against the running app: login errors and validation; every admin page loads; patient create, edit, search, filter, pagination, duplicate email error and delete confirmation; department safe delete; booking with the slot grid, a disabled booked slot and the non-working-day message; calendar view; invoice total, overpayment error, partial then paid status; role guards for receptionist, patient and doctor; patient request, doctor approval and patient notification; registration with password validation and the admin notification; mobile layouts with no horizontal scroll.

## Bugs found by testing and fixed

| Bug | Found by | Fix |
|---|---|---|
| Doctor serializer crashed on `first_name` | first manual API run | Write-only input fields, added back in `to_representation` |
| Doctors could not create records or prescriptions ("Select a doctor") | role tests | The logged-in doctor is forced in the serializer context |
| Dashboard chart did not match the database (11 vs 14) | report test | Test used the same month window as the API; seed dates adjusted |
| After login the user was not sent to the page they asked for | browser test | `Login.jsx` redirects to `location.state.from` |

## Limitations (honest notes)

- The test run used the Django development server and SQLite, not a production setup.
- There are no automated React unit tests; the UI is covered by the browser test and manual review.
- Tested in Chrome only. Firefox and Safari were not tested.
- No load or concurrency test was run. The double-booking constraint is tested by a direct duplicate insert, not by parallel requests.
- Accessibility was reviewed by hand (labels, focus states) but not audited with a tool.
- The screenshots in `docs/screenshots` were captured by the browser test; replace them with your own before submitting if your course requires it.
