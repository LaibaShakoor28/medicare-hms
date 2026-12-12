// Front-end validation helpers. The backend validates everything again -
// these only give the user instant feedback before the request is sent.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const PHONE_RE = /^\+?[0-9\- ]{7,15}$/

export const validators = {
  email: (v) => (v && !EMAIL_RE.test(v) ? 'Enter a valid email address.' : null),
  tel: (v) => (v && !PHONE_RE.test(v) ? 'Enter a valid phone number (7-15 digits, e.g. 0300-1234567).' : null),
  password: (v) => {
    if (!v) return null
    if (v.length < 8) return 'Password must be at least 8 characters.'
    if (/^\d+$/.test(v)) return 'Password cannot be only numbers.'
    if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Use both letters and numbers.'
    return null
  },
  pastDate: (v) => (v && v > new Date().toISOString().slice(0, 10) ? 'This date cannot be in the future.' : null),
  positive: (v) => (v !== '' && v !== null && Number(v) < 0 ? 'Value cannot be negative.' : null),
}
