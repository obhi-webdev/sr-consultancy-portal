# SR Consultancy — multi-company request management

Independent consultancy workspace. **Submission and approval are internal workflow actions only.** The application does not submit visa applications to a government, grant visas, or verify external references. Optional submitted/visa reference fields are administrator-entered records of actual external references; never populate these with generated internal IDs. No government branding or real applicant seed data is included. The SR monogram is a text brandmark; replace with your own authorized logo if desired.

## Architecture

React 18 + Vite + Tailwind 3 + Axios + TanStack Query, Express 5 + Mongoose 8 + MongoDB, JWT in HTTP-only cookies, MongoDB session revocation. Use a **replica-set MongoDB deployment** (Atlas or a replica set), because sensitive mutations use transactions. A standalone MongoDB server does not support these transactions. Use Node 22+.

- Companies: unique public `companyId` and MongoDB `_id`. User, request and candidate `companyId` fields reference the company `_id`.
- Users: unique normalized username and email, bcrypt passwordHash excluded by default, role, company reference, active flag, tokenVersion.
- Requests: unique internal `requestId`, company reference, optional external submittedId, basis, count, workflow status, author and internal transition metadata, archive date, revision. Company name/registration/TIN are resolved from live company data rather than duplicated.
- Candidates: unique internal candidateId, parent request and company reference, optional external references, names, status. Candidate status follows parent workflow. Add/edit/delete in drafts, administrators may edit submitted details; approved records are locked. Archive before permanent deletion. Candidate count and status changes are transactional with the parent record.
- ActivityLogs: transactional audit records for management mutations. Sessions: JWT jti with expiration/revocation. PasswordResets: one-use hashed reset token with expiry. Settings: display name.

`authenticate` validates JWT signature, issuer, audience, expiry, session, current user role/version, and active company. Company scope is derived from the authenticated database record, not from payload, filter, or URL. For create requests, a company user's supplied company ID is ignored; admin explicitly chooses the company. Other-company record access returns 404. Company users cannot administer accounts, approve or archive. Disabling an account/company or changing credentials revokes sessions. Company user draft operations cannot supply external IDs. JWT is never stored in browser storage. The API rejects nonmatching Origin for writes; use same origin in production. All sensitive data stays in protected API responses.

## Install locally (Mac/Linux)

1. Unzip the project, open its root in Terminal. Install Node.js 22+ and Python 3. Use a new MongoDB database, not the previous Computer Corner database. Set up MongoDB Atlas or a local replica set.

```bash
cd backend
npm install
cp .env.example .env
node -e 'console.log(require("crypto").randomBytes(48).toString("hex"))'
```

Edit `backend/.env` locally (`nano .env`). Set `MONGODB_URI` to your new database, `JWT_SECRET` to the generated random value, and `APP_ORIGIN=http://localhost:5173`. Never commit `.env`. If connecting Atlas, restrict access to your trusted IP and use a least-privilege database user. Include `/sr_consultancy` as the database name in the URI. Do not paste secrets into a chat.

2. Create the initial admin with a hidden password prompt, from `backend/`:

```bash
python3 -c 'import getpass,json,subprocess; u=input("Admin username: "); e=input("Admin email: "); p=getpass.getpass("Password (12+ characters): "); c=getpass.getpass("Confirm password: "); assert p==c,"Passwords do not match"; subprocess.run(["node","scripts/create-admin.js"],input=json.dumps({"username":u,"email":e,"password":p}),text=True,check=True)'
npm run dev
```

3. Open a **second Terminal** at project root:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and sign in with the admin created above. Create a company via Companies, create a company account via Users, then create a request. Use another browser profile to test company access. No default credentials or example applicant records are created. The frontend dev proxy forwards `/api` to port 4000.

## Daily use

Admin: Companies → New company; Users → New user; Requests → New request → add candidates → Save draft. Open Insight into the Request to review, edit, submit internally, approve internally, archive, or permanently delete archived records. User accounts can be disabled and passwords reset by admins; a user can change their own password in Profile. Archived items appear using the Archive filter. Company users create and edit drafts and submit their own requests, but cannot approve. A company is deactivated instead of deleted when records exist. The system allows multiple users per company. External submitted and visa references are optional and should only be entered from actual verified external records.

Automatic synchronization uses React Query invalidation after successful writes and 5-second active-tab polling across accounts; no manual refresh needed under normal connectivity. Socket.IO was deliberately not included: polling avoids a second authentication channel and room isolation risks, and works with ordinary HTTPS hosting. Not an instantaneous cross-device push guarantee; polling can be delayed by network or browser state. Dashboard filters, dates and pagination are server-side. Dates in range filters use UTC created date; displayed timestamps use local browser time.

## Password reset email

Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM in the backend env. Use authenticated TLS SMTP, with a verified sender. The link points to APP_ORIGIN and carries a one-use, 20-minute token in the URL fragment. No email delivery is attempted without SMTP settings; administrator reset remains available. Test deliverability before launch.

## Tests and release gate

The included integration test creates a **randomly named disposable database** on a dedicated test replica-set cluster. It covers unauthenticated access, company API RBAC, origin rejection, forged company assignment, foreign request/candidate access, cross-company search/stats, invalid transitions, approval, candidate status propagation, audit logs, session revocation and archived deletion. It removes its test database afterward. Use separate test credentials/cluster, never production. A test skipped for missing env does not count as a pass.

```bash
cd backend
export TEST_MONGODB_URI='mongodb://127.0.0.1:27017/sr_test?replicaSet=rs0'
npm test
npm audit
cd ../frontend
npm run build
npm audit
```

Before production, require: dependency install and audit, green integration tests, frontend build, browser testing on desktop/mobile, SMTP tests, concurrent updates/transactions, password reset and token revocation checks, backup/restore drill, and an independent security review. Source syntax was checked during generation; actual npm installation, frontend build, MongoDB/API test execution and deployment were not possible in the generation environment. Do not represent this source package as a verified production release yet. No lockfiles are included because npm install could not reach the registry; commit generated lockfiles after successful install and audit, then use npm ci.

## Production (single origin VPS)

Build the frontend (`cd frontend && npm install && npm run build`). Install backend dependencies (`cd ../backend && npm install --omit=dev`). Configure backend `.env` with `NODE_ENV=production`, `APP_ORIGIN=https://your-authorized-domain.example`, secure JWT secret, Atlas replica set URI, SMTP, and `PORT=4000`. Set `TRUST_PROXY=1` only when exactly one trusted reverse proxy stands between public requests and the app. Do not expose port 4000 publicly; bind via firewall and trusted proxy only. Run `npm start` using a dedicated unprivileged service account and a service manager such as systemd. Express serves the built frontend and API from one origin. Example Caddy reverse proxy:

```
your-authorized-domain.example {
    reverse_proxy 127.0.0.1:4000
}
```

Replace example domain with your own DNS-configured domain. Enable HTTPS and ensure cookies remain Secure. Keep MongoDB credentials outside version control. Restrict database access, rotate secrets, monitor request errors, use server logs without passwords or personal payloads, and set up encrypted daily DB backups with retention and regular restore tests. Protect access to audit logs and personal applicant information; define a lawful retention policy. Use a shared/distributed rate limiter before horizontal scaling; the included limiter is process-local. No public request/candidate endpoints are provided.

## API map

`/api/auth`: login, logout, me, change-password, forgot-password, reset-password. `/api/companies`, `/api/users`, `/api/activity`, `/api/settings` administration. `/api/requests`, `/api/stats`, `/api/requests/:id`, transitions `/submit`, `/approve`, `/archive`; nested `/requests/:requestId/candidates`; `/api/candidates/:id` read/update/delete. All write operations use origin verification and validated payloads. No external visa submission service integration is present.
