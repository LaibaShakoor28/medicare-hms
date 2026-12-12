import sys, json, re, datetime, traceback
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:5173"
SHOTS = "/tmp/claude-0/s/802444916265/scratchpad/shots"
import os
os.makedirs(SHOTS, exist_ok=True)

results = []
console_errors = []
bad_responses = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  -> {detail}" if detail and not ok else ""))


def login(page, email, password):
    page.goto(f"{BASE}/")
    page.goto(f"{BASE}/login")
    page.fill("#email", email)
    page.fill("#password", password)
    page.click("button[type=submit]")
    page.wait_for_url("**/dashboard", timeout=10000)


def logout(page):
    page.click(".user-btn")
    page.click("text=Log out")
    page.wait_for_url("**/login")



def pick(page, selector, contains):
    """Select the <option> whose text contains `contains`."""
    page.wait_for_function(
        "([sel, txt]) => { const el = document.querySelector(sel); return el && [...el.options].some(o => o.text.includes(txt)) }",
        arg=[selector, contains], timeout=8000)
    value = page.evaluate(
        "([sel, txt]) => { const o = [...document.querySelector(sel).options].find(o => o.text.includes(txt)); return o ? o.value : null }",
        [selector, contains])
    assert value is not None, f"no option containing {contains!r} in {selector}"
    page.select_option(selector, value=value)

def next_weekday(offset):
    d = datetime.date.today() + datetime.timedelta(days=offset)
    while d.weekday() >= 5:
        d += datetime.timedelta(days=1)
    return d


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 1366, "height": 860})
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append("PAGEERROR " + str(e)))
    page.on("response", lambda r: bad_responses.append((r.status, r.request.method, r.url)) if r.status >= 500 else None)

    try:
        # ---------------------------------------------------------- landing
        page.goto(BASE)
        check("landing page renders hero", page.locator("h1").inner_text().startswith("Run the whole hospital"))
        page.screenshot(path=f"{SHOTS}/01_landing.png", full_page=True)

        # --------------------------------------------------------- login form validation
        page.goto(f"{BASE}/login")
        page.click("button[type=submit]")
        check("login shows required errors", page.locator(".field-error").count() == 2)
        page.fill("#email", "admin@medicare.test")
        page.fill("#password", "wrong-pass")
        page.click("button[type=submit]")
        page.wait_for_selector(".alert-error")
        check("wrong password shows server message", "Incorrect email or password" in page.locator(".alert-error").inner_text())
        page.screenshot(path=f"{SHOTS}/02_login_error.png")

        # protected route redirects when logged out
        page.goto(f"{BASE}/patients")
        page.wait_for_url("**/login")
        check("protected route redirects to login", True)

        # ------------------------------------------------------------ admin
        login(page, "admin@medicare.test", "Admin@12345")
        page.wait_for_selector(".stat-card")
        stats = page.locator(".stat-value").all_inner_texts()
        check("admin dashboard shows 6 stat cards + 3 revenue", len(stats) >= 9, str(stats))
        check("dashboard patients = 15", stats[0] == "15", stats[0])
        check("dashboard doctors = 5", stats[1] == "5", stats[1])
        check("dashboard appointments = 10", stats[2] == "10", stats[2])
        page.wait_for_selector(".recharts-surface")
        check("dashboard charts rendered", page.locator(".recharts-surface").count() >= 3)
        page.wait_for_timeout(900)
        page.screenshot(path=f"{SHOTS}/03_admin_dashboard.png", full_page=True)

        for path, heading in [("/patients", "Patients"), ("/doctors", "Doctors"), ("/departments", "Departments"),
                              ("/appointments", "Appointments"), ("/medical-records", "Medical records"),
                              ("/prescriptions", "Prescriptions"), ("/billing", "Billing"), ("/reports", "Reports and analytics"),
                              ("/users", "Users"), ("/notifications", "Notifications"), ("/settings", "Settings"), ("/profile", "My profile")]:
            page.goto(f"{BASE}{path}")
            page.wait_for_selector("h1")
            page.wait_for_timeout(500)
            h = page.locator("h1").first.inner_text()
            err = page.locator(".empty h3:has-text('could not load')").count()
            check(f"admin page {path} loads", h == heading and err == 0, h)

        # reports page content
        page.goto(f"{BASE}/reports")
        page.wait_for_selector(".recharts-surface")
        page.wait_for_timeout(900)
        page.screenshot(path=f"{SHOTS}/04_reports.png", full_page=True)
        check("reports has doctor activity rows", page.locator("text=Doctor activity").count() == 1 and page.locator("table tbody tr").count() >= 10)

        # ---------------------------------------------------------- patients CRUD
        page.goto(f"{BASE}/patients")
        page.wait_for_selector("table tbody tr")
        check("patients page lists 10 rows (pagination)", page.locator("table tbody tr").count() == 10)
        check("pagination text", "of 15" in page.locator(".table-foot .small").inner_text())
        page.fill(".toolbar .searchbox input", "Zainab")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 1", timeout=5000)
        check("patient search works", "Zainab Siddiqui" in page.locator("table tbody").inner_text())
        page.fill(".toolbar .searchbox input", "")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 10", timeout=5000)
        page.select_option("select[aria-label='Filter by gender']", "M")
        page.wait_for_timeout(700)
        rows = page.locator("table tbody tr").all_inner_texts()
        check("gender filter works", all("Male" in r for r in rows) and len(rows) > 0, str(len(rows)))
        page.select_option("select[aria-label='Filter by gender']", "")

        page.click("text=Register patient >> nth=0")
        page.click(".modal button[type=submit]")
        check("patient form shows required errors", page.locator(".modal .field-error").count() >= 6)
        page.fill(".modal #full_name", "Test Student Patient")
        page.fill(".modal #date_of_birth", "2999-01-01")
        page.select_option(".modal #gender", "F")
        page.fill(".modal #phone", "abc")
        page.fill(".modal #address", "1 Demo Road")
        page.fill(".modal #emergency_contact_name", "Parent")
        page.fill(".modal #emergency_contact_phone", "0300-1234567")
        page.click(".modal button[type=submit]")
        errs = page.locator(".modal .field-error").all_inner_texts()
        check("invalid phone + future DOB blocked client-side", any("phone" in e.lower() for e in errs) and any("future" in e.lower() for e in errs), str(errs))
        page.screenshot(path=f"{SHOTS}/05_patient_form_errors.png")
        page.fill(".modal #date_of_birth", "1995-04-20")
        page.fill(".modal #phone", "0300-5550001")
        page.fill(".modal #email", "student.patient@example.test")
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".toast.success")
        check("patient created with generated ID", re.search(r"PT-\d{5}", page.locator(".toast").first.inner_text()) is not None, page.locator(".toast").first.inner_text())
        page.wait_for_selector(".modal", state="detached")

        # duplicate email -> server error under field
        page.click("text=Register patient >> nth=0")
        page.fill(".modal #full_name", "Duplicate Email Person")
        page.fill(".modal #date_of_birth", "1990-01-01")
        page.select_option(".modal #gender", "M")
        page.fill(".modal #phone", "0300-5550002")
        page.fill(".modal #email", "student.patient@example.test")
        page.fill(".modal #address", "Somewhere")
        page.fill(".modal #emergency_contact_name", "X")
        page.fill(".modal #emergency_contact_phone", "0300-5550003")
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".modal .field-error")
        check("server-side duplicate email error shown on field", "already exists" in page.locator(".modal .field-error").first.inner_text().lower() or "unique" in page.locator(".modal .field-error").first.inner_text().lower(), page.locator(".modal .field-error").first.inner_text())
        page.click(".modal button:has-text('Cancel')")

        # edit + delete (confirm dialog)
        page.fill(".toolbar .searchbox input", "Test Student")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 1", timeout=5000)
        page.click("table tbody tr button[aria-label='Edit']")
        page.fill(".modal #address", "99 Updated Street")
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".toast.success")
        check("patient edit saved", True)
        page.wait_for_selector(".modal", state="detached")
        page.click("table tbody tr button[aria-label='Delete']")
        page.wait_for_selector(".modal:has-text('Delete Test Student Patient')")
        page.screenshot(path=f"{SHOTS}/06_confirm_delete.png")
        page.click(".modal button:has-text('Cancel')")
        check("cancel keeps patient", page.locator("table tbody tr").count() == 1)
        page.click("table tbody tr button[aria-label='Delete']")
        page.click(".modal button:has-text('Delete patient')")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 0 || document.querySelector('.empty')", timeout=5000)
        check("patient deleted after confirmation", page.locator("text=No patients found").count() == 1)

        # patient profile
        page.goto(f"{BASE}/patients")
        page.fill(".toolbar .searchbox input", "Ali Hassan")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 1", timeout=5000)
        page.click("table tbody tr")
        page.wait_for_selector(".profile-head")
        for tab in ["Appointments", "Medical history", "Prescriptions", "Bills"]:
            page.click(f".tabs button:has-text('{tab}')")
            page.wait_for_timeout(500)
            check(f"patient profile tab '{tab}' has data", page.locator(".card table tbody tr").count() >= 1)
        page.screenshot(path=f"{SHOTS}/07_patient_profile.png", full_page=True)

        # ----------------------------------------------- doctors + departments
        page.goto(f"{BASE}/doctors")
        page.wait_for_selector("article")
        check("doctor directory shows 5 cards", page.locator("article").count() == 5)
        page.screenshot(path=f"{SHOTS}/08_doctors.png", full_page=True)
        page.fill(".toolbar .searchbox input", "cardio")
        page.wait_for_function("document.querySelectorAll('article').length === 1", timeout=5000)
        check("doctor search by specialization", "Ayesha" in page.locator("article").inner_text())

        page.goto(f"{BASE}/departments")
        page.wait_for_selector("table tbody tr")
        check("5 departments listed", page.locator("table tbody tr").count() == 5)
        page.click("text=Add department")
        page.fill(".modal #name", "Orthopedics")
        page.fill(".modal #description", "Bones, joints and muscles")
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".toast.success")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 6")
        check("department added", True)
        # delete department with doctors -> blocked with message
        page.fill(".toolbar .searchbox input", "Cardiology")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 1")
        page.click("table tbody tr button[aria-label='Delete']")
        page.click(".modal button:has-text('Delete department')")
        page.wait_for_selector(".toast.error")
        check("unsafe department delete blocked", "doctor" in page.locator(".toast.error").inner_text().lower(), page.locator(".toast.error").inner_text())
        page.fill(".toolbar .searchbox input", "Orthopedics")
        page.wait_for_function("document.querySelectorAll('table tbody tr').length === 1 && document.querySelector('table tbody').innerText.includes('Orthopedics')")
        page.click("table tbody tr button[aria-label='Delete']")
        page.click(".modal button:has-text('Delete department')")
        page.wait_for_selector(".toast.success >> text=Department deleted")
        check("empty department deleted", True)

        # add doctor
        page.goto(f"{BASE}/doctors")
        page.wait_for_selector("article")
        page.click("text=Add doctor")
        page.click(".modal button[type=submit]")
        check("doctor form validates required", page.locator(".modal .field-error").count() >= 6)
        page.click(".modal button:has-text('Cancel')")

        logout(page)
        check("logout redirects to login", True)

        # ---------------------------------------- receptionist books appointment
        login(page, "reception@medicare.test", "Reception@123")
        page.wait_for_selector(".stat-card")
        names = page.locator(".sidebar .nav a").all_inner_texts()
        check("receptionist sidebar has no Reports/Users", not any("Reports" in n or "Users" in n or "Medical" in n for n in names), str(names))
        page.goto(f"{BASE}/appointments")
        page.wait_for_selector("table tbody tr")
        page.click("text=Book appointment >> nth=0")
        page.wait_for_selector(".modal form")
        day = next_weekday(20)
        pick(page, ".modal #patient", "Hira Javed")
        pick(page, ".modal #doctor", "Ayesha")
        page.fill(".modal #date", day.isoformat())
        page.wait_for_selector(".slot")
        check("16 slots displayed", page.locator(".slot").count() == 16, str(page.locator(".slot").count()))
        page.click(".modal button[type=submit]")
        check("booking blocked until slot + reason chosen", page.locator(".modal .field-error").count() >= 2)
        page.click(".slot:has-text('10:00')")
        page.fill(".modal #reason", "Annual heart check")
        page.screenshot(path=f"{SHOTS}/09_booking_form.png")
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".toast.success")
        check("appointment booked (confirmed by reception)", "confirmed" in page.locator(".toast.success").inner_text().lower(), page.locator(".toast.success").inner_text())
        page.wait_for_selector(".modal", state="detached")

        # double booking: slot 10:00 now disabled
        page.click("text=Book appointment >> nth=0")
        pick(page, ".modal #patient", "Kamran")
        pick(page, ".modal #doctor", "Ayesha")
        page.fill(".modal #date", day.isoformat())
        page.wait_for_selector(".slot")
        check("booked slot is disabled in UI", page.locator(".slot:has-text('10:00')").is_disabled())
        page.click(".modal button:has-text('Cancel')")

        # weekend: doctor not available
        sat = day + datetime.timedelta(days=(5 - day.weekday()) % 7)
        page.click("text=Book appointment >> nth=0")
        pick(page, ".modal #doctor", "Ayesha")
        page.fill(".modal #date", sat.isoformat())
        page.wait_for_selector(".alert-warn")
        check("non-working day shows message", "not available" in page.locator(".modal .alert-warn").inner_text().lower(), page.locator(".modal .alert-warn").inner_text())
        page.click(".modal button:has-text('Cancel')")

        # calendar view
        page.click(".view-toggle button:has-text('Calendar')")
        page.wait_for_selector(".cal-grid")
        page.wait_for_timeout(600)
        check("calendar shows events this month", page.locator(".cal-evt").count() >= 1)
        page.screenshot(path=f"{SHOTS}/10_calendar.png", full_page=True)
        page.click(".view-toggle button:has-text('List')")

        # status filter + approve flow later; billing
        page.goto(f"{BASE}/billing")
        page.wait_for_selector("table tbody tr")
        check("billing lists 6 invoices", "of 6" in page.locator(".table-foot .small").inner_text(), page.locator(".table-foot .small").inner_text())
        page.click("text=Create invoice >> nth=0")
        pick(page, ".modal #patient", "Farhan")
        page.fill(".modal #d0", "Consultation fee")
        page.fill(".modal #p0", "1500")
        page.click(".modal button:has-text('Add charge')")
        page.fill(".modal #d1", "X-ray")
        page.fill(".modal #q1", "2")
        page.fill(".modal #p1", "750.50")
        total = page.locator(".total-box b").inner_text()
        check("live total = 1,500 + 2x750.50 = 3,001", "3,001" in total, total)
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".toast.success")
        page.wait_for_selector(".modal", state="detached")
        page.fill(".toolbar .searchbox input", "Farhan")
        page.wait_for_timeout(900)
        page.click("table tbody tr >> nth=0")
        page.wait_for_selector(".paper")
        check("invoice shows total 3,001", "3,001" in page.locator(".paper .totals").inner_text(), page.locator(".paper .totals").inner_text())
        page.click("text=Record payment")
        page.fill(".modal #amount", "5000")
        page.click(".modal button[type=submit]")
        check("overpayment rejected", "more than" in page.locator(".modal .field-error").inner_text().lower(), page.locator(".modal .field-error").inner_text())
        page.fill(".modal #amount", "1000")
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".toast.success")
        page.wait_for_selector(".stamp.PARTIAL")
        check("partial payment -> Partially paid, balance 2,001", "2,001" in page.locator(".paper .totals .grand").inner_text(), page.locator(".paper .totals .grand").inner_text())
        page.click("text=Mark as paid")
        page.wait_for_selector(".stamp.PAID")
        check("mark as paid -> Paid", True)
        page.screenshot(path=f"{SHOTS}/11_invoice.png", full_page=True)

        # role guard in UI
        page.goto(f"{BASE}/reports")
        page.wait_for_selector("text=You do not have access")
        check("receptionist blocked from /reports (UI guard)", True)
        logout(page)

        # ------------------------------------------------------------- patient
        login(page, "patient1@medicare.test", "Patient@12345")
        page.wait_for_selector(".stat-card")
        check("patient dashboard shows 6 stats", page.locator(".stat-card").count() == 6)
        page.screenshot(path=f"{SHOTS}/12_patient_dashboard.png", full_page=True)
        page.goto(f"{BASE}/patients")
        page.wait_for_selector("text=You do not have access")
        check("patient blocked from /patients", True)
        page.goto(f"{BASE}/appointments")
        page.wait_for_selector("table tbody tr")
        check("patient sees only own appointments", page.locator("table tbody tr").count() == 2, str(page.locator("table tbody tr").count()))
        page.click("text=Request appointment >> nth=0")
        pick(page, ".modal #doctor", "Hamza")
        d2 = next_weekday(25)
        page.fill(".modal #date", d2.isoformat())
        page.wait_for_selector(".slot")
        page.click(".slot:has-text('11:30')")
        page.fill(".modal #reason", "Headache follow-up")
        check("patient form has no patient dropdown", page.locator(".modal #patient").count() == 0)
        page.click(".modal button[type=submit]")
        page.wait_for_selector(".toast.success")
        check("patient request pending", "request sent" in page.locator(".toast.success").inner_text().lower(), page.locator(".toast.success").inner_text())
        page.wait_for_selector(".modal", state="detached")
        page.wait_for_timeout(500)
        check("pending badge visible", page.locator(".badge:has-text('Pending')").count() >= 1)
        page.goto(f"{BASE}/medical-records")
        page.wait_for_selector("table tbody tr")
        check("patient sees own medical record", page.locator("table tbody tr").count() >= 1)
        page.goto(f"{BASE}/prescriptions")
        page.wait_for_selector("table tbody tr")
        page.click("table tbody tr")
        page.wait_for_selector(".paper .rx-mark")
        check("prescription print view opens", page.locator(".paper table tbody tr").count() >= 1)
        page.screenshot(path=f"{SHOTS}/13_prescription.png", full_page=True)
        logout(page)

        # -------------------------------------------------------------- doctor
        login(page, "dr.hamza@medicare.test", "Doctor@12345")
        page.wait_for_selector(".stat-card")
        page.goto(f"{BASE}/appointments?status=PENDING")
        page.wait_for_selector("table tbody tr")
        page.wait_for_timeout(600)
        check("doctor sees the pending request", page.locator("table tbody tr:has-text('Ali Hassan')").count() == 1)
        page.click("table tbody tr:has-text('Ali Hassan') button:has-text('Approve')")
        page.wait_for_selector(".toast.success")
        check("doctor approved appointment", True)
        page.goto(f"{BASE}/billing")
        page.wait_for_selector("text=You do not have access")
        check("doctor blocked from billing", True)
        # doctor writes record + prescription from an appointment page
        page.goto(f"{BASE}/appointments")
        page.wait_for_selector("table tbody tr")
        page.screenshot(path=f"{SHOTS}/14_doctor_appointments.png", full_page=True)
        logout(page)

        # patient sees notification of confirmation
        login(page, "patient1@medicare.test", "Patient@12345")
        page.click("button[aria-label^='Notifications']")
        page.wait_for_selector(".dropdown.wide .notif-item")
        check("patient got 'confirmed' notification", "confirmed" in page.locator(".dropdown.wide").inner_text().lower())
        page.screenshot(path=f"{SHOTS}/15_notifications_dropdown.png")
        logout(page)

        # ------------------------------------------------------- register flow
        page.goto(f"{BASE}/register")
        page.click("button[type=submit]")
        check("register shows required errors", page.locator(".field-error").count() >= 8)
        page.fill("#first_name", "Sami"); page.fill("#last_name", "Tester"); page.fill("#email", "sami.tester@example.test")
        page.fill("#phone", "0300-7770001"); page.fill("#date_of_birth", "1998-02-02"); page.select_option("#gender", "M")
        page.fill("#address", "10 Test Lane"); page.fill("#emergency_contact_name", "Parent"); page.fill("#emergency_contact_phone", "0300-7770002")
        page.fill("#password", "12345678"); page.fill("#confirm_password", "different1")
        page.click("button[type=submit]")
        errs = " ".join(page.locator(".field-error").all_inner_texts())
        check("weak password and mismatch caught", "numbers" in errs.lower() and "do not match" in errs.lower(), errs)
        page.fill("#password", "Secure123x"); page.fill("#confirm_password", "Secure123x")
        page.click("button[type=submit]")
        page.wait_for_url("**/dashboard")
        check("registration logs the new patient in", page.locator(".page-header h1").inner_text().startswith("Hello, Sami"))
        logout(page)

        # admin sees the new-patient notification
        login(page, "admin@medicare.test", "Admin@12345")
        page.click("button[aria-label^='Notifications']")
        page.wait_for_selector(".dropdown.wide .notif-item")
        check("admin notified of new registration", "Sami Tester" in page.locator(".dropdown.wide").inner_text())

        # --------------------------------------------------------------- mobile
        m = browser.new_context(viewport={"width": 390, "height": 800}, is_mobile=True)
        mp = m.new_page()
        mp.on("pageerror", lambda e: console_errors.append("PAGEERROR " + str(e)))
        mp.goto(f"{BASE}/login")
        mp.fill("#email", "admin@medicare.test"); mp.fill("#password", "Admin@12345"); mp.click("button[type=submit]")
        mp.wait_for_url("**/dashboard"); mp.wait_for_selector(".stat-card")
        check("mobile: sidebar hidden by default", not mp.locator(".sidebar.open").count())
        overflow = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("mobile: no horizontal page scroll on dashboard", overflow <= 1, str(overflow))
        mp.screenshot(path=f"{SHOTS}/16_mobile_dashboard.png")
        mp.click(".menu-btn")
        mp.wait_for_selector(".sidebar.open")
        mp.screenshot(path=f"{SHOTS}/17_mobile_menu.png")
        mp.click(".sidebar a:has-text('Patients')")
        mp.wait_for_selector("table tbody tr")
        overflow = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("mobile: no horizontal page scroll on patients", overflow <= 1, str(overflow))
        mp.screenshot(path=f"{SHOTS}/18_mobile_patients.png")
        mp.goto(f"{BASE}/")
        mp.screenshot(path=f"{SHOTS}/19_mobile_landing.png", full_page=True)
        overflow = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("mobile: no horizontal scroll on landing", overflow <= 1, str(overflow))
        m.close()

    except Exception as e:  # noqa
        traceback.print_exc()
        check("UNEXPECTED ERROR", False, str(e))
        try:
            page.screenshot(path=f"{SHOTS}/zz_failure.png", full_page=True)
        except Exception:
            pass
    finally:
        browser.close()

print("\n==== SUMMARY ====")
passed = sum(1 for r in results if r[1])
print(f"{passed}/{len(results)} checks passed")
for n, ok, d in results:
    if not ok:
        print("FAILED:", n, d)
real_console = [c for c in console_errors if "Failed to load resource" not in c]
print("console errors (excluding expected 4xx resource logs):", real_console[:10])
print("5xx responses:", bad_responses[:10])
