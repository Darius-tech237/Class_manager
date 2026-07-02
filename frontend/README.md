# Campus Resa — Frontend

Vanilla HTML/CSS/JS SPA for the Campus Resa API. No build step required.

## Setup

1. Copy the config template:
   ```bash
   cp config.example.js config.js
   ```

2. Edit `config.js` and set `API_BASE_URL` to your PHP backend, e.g.:
   ```
   http://localhost/Class_manager/api/v1
   ```

3. Serve this folder with a static server (Live Server, `python3 -m http.server`, etc.)

4. Open `index.html` in the browser.

## API docs

See [../docs/API.md](../docs/API.md) for endpoint details.

## Routes

| Hash | Description |
|------|-------------|
| `#/dashboard` | Home / quick links |
| `#/login` | Log in |
| `#/register` | Sign up |
| `#/planning` | Timetable |
| `#/salles` | Available rooms |
| `#/reservations/new` | New reservation (admin, prof, delegue) |
| `#/admin/salles/new` | Add room (admin) |

## Language

Toggle **FR** / **EN** in the header. Preference is saved in `localStorage`.

## Notes

- Auth token is stored in `sessionStorage` (cleared when tab closes).
- CORS must be enabled on the API (already set in backend `config.php` for dev).
- `config.js` is gitignored — each developer keeps their own API URL.
