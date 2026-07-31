# Zentro Fleet API — Backend Foundation

Production-ready **boilerplate only**. No Auth, Fleet, Trips, Workshop, CRM, or Billing modules yet.

## Stack

Node.js · Express · TypeScript · MongoDB/Mongoose · JWT helpers · RBAC middleware stubs · Cloudinary · Multer · Nodemailer · AiSensy placeholder · Winston · Morgan · Helmet · CORS · Compression · Cookie Parser · Rate Limit · Joi / express-validator · Socket.io (structure) · Cron (registry) · Docker · PM2

## Quick start

```bash
cp .env.example .env
npm install
npm run dev
```

- Health: [http://localhost:4000/api/v1/health](http://localhost:4000/api/v1/health)
- Alias: [http://localhost:4000/health](http://localhost:4000/health)

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | TSX watch mode |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run compiled server |
| `npm run start:pm2` | PM2 cluster |
| `npm run lint` | `tsc --noEmit` |

## Folder structure

```
backend/src
├── config/          # env, logger, cors, helmet, jwt, smtp, cloudinary, multer, socket, aisensy
├── constants/
├── controllers/     # health only (for now)
├── services/
├── repositories/    # BaseRepository
├── routes/
├── middlewares/     # authz, validate, upload, pagination, filter, sort, search, audit...
├── validators/
├── models/          # empty — modules add schemas later
├── interfaces/
├── utils/           # AppError, response envelope, asyncHandler
├── helpers/         # pagination, jwt, password, otp, email, cloudinary, slug...
├── lib/             # redis
├── sockets/         # Socket.io bootstrap
├── cron/            # job registry
├── emails/          # HTML templates
├── whatsapp/        # AiSensy stub
├── database/        # Mongo connect + retries + graceful shutdown
├── docs/
├── types/
├── app.ts
└── server.ts
```

## Response envelope

```json
{
  "success": true,
  "message": "OK",
  "data": {},
  "errors": null,
  "meta": { "requestId": "...", "timestamp": "..." }
}
```

## Next phase

Implement **Authentication + RBAC** on top of this foundation. Do not add ERP business modules until Auth is complete.
