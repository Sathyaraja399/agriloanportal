# Agriloan Backend

This backend connects to a MySQL database named `Agriloan`.

## Setup

1. Open a terminal in `d:\Web Tech\Back End`
2. Run `npm install`
3. Set environment variables if needed:
   - `DB_HOST` (default: `localhost`)
   - `DB_PORT` (default: `3306`)
   - `DB_USER` (default: `root`)
   - `DB_PASSWORD` (default: empty)
   - `DB_NAME` (default: `Agriloan`)
4. Initialize the database tables:
   - `npm run init-db`
5. Start the server:
   - `npm start`

## Test

Visit:

- `http://localhost:3000/api/health`
- `http://localhost:3000/api/test-db`

If the connection succeeds, `/api/test-db` will return the connected database name.

## Database Schema

The schema file `schema.sql` creates:
- `users` (`id`, `name`, `mobile`, `password`, `created_at`)
- `loans` (`id`, `user_id`, `loan_type`, `amount`, `status`, `created_at`)

## API Endpoints

- `POST /api/register`
  - Body: `{ name, mobile, password }`
- `POST /api/login`
  - Body: `{ mobile, password }`
- `POST /api/apply-loan`
  - Body: `{ user_id, loan_type, amount }`
- `GET /api/my-loans?user_id=USER_ID`
- `GET /api/admin/loans`
- `PUT /api/admin/update-status`
  - Body: `{ loan_id, status }`
