# Pulseworks Frontend – User Management

React (Vite) frontend for the user management backend.

## Run

```bash
cd pulseworks-frontend
npm install
npm run dev
```

The backend must be running at `http://localhost:5000/api/users` (change `API_URL` in `src/App.jsx` if needed).

## Features

- Create users (Full Name, Email, Age, Role – default `student`)
- Fetch all users on load (`useEffect`)
- Delete users
- Form state managed with `useState`

## Expected API

- `GET    /api/users`
- `POST   /api/users`  body: `{ fullName, email, age, role }`
- `DELETE /api/users/:id`
