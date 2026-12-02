# ChowkConnect

**ChowkConnect** is a production-ready MERN-stack Indian daily-wage worker marketplace connecting verified masons, painters, electricians, plumbers, carpenters, cleaners, and helpers with nearby households, contractors, and local businesses.

---

## Key Capabilities

1. **Phone OTP Auth & Rotating JWTs:** 6-digit HMAC-hashed OTPs (5-min expiry, 3-attempt lock, resend cooldown), role-guarded access (`worker`, `hirer`, `admin`), and rotating refresh tokens with `familyId` replay/reuse detection.
2. **Worker Profiles & Private ID Verification:** Skills, daily rates, `5/10/20 km` working radius, GeoJSON location, availability toggle, private ID document uploads (Cloudinary authenticated / private disk), and Admin review queue.
3. **MongoDB `2dsphere` Geo-Matching & Dual Acceptance:**
   - Instant `FIRST_ACCEPT_WINS` with atomic single-document concurrency protection.
   - `HIRER_SELECTION` applicant review and selection.
   - Authenticated Socket.io rooms (`@socket.io/redis-adapter`) + BullMQ job expiry & notification queues.
4. **Dual Attendance OTPs & Razorpay UPI Settlement:**
   - Start OTP (`CONFIRMED → STARTED`) and End OTP (`STARTED → ENDED`) with 3-attempt lock & replay protection.
   - Razorpay UPI payment link generation, HMAC-SHA256 verified webhooks, idempotent `LedgerEntry` wage credits, and payment reconciliation.
5. **Two-Way Ratings, SOS & Admin Panel:**
   - One rating per `PAID` booking with transparent `trustScore` recalculation & moderation.
   - One-tap GPS SOS emergency alert + dispute resolution + user blocking + analytics + immutable `AuditLog`.
6. **Accessible Low-Literacy PWA:**
   - English & Hindi (`i18next`), Light/Dark persistent theme, Web Speech voice prompts, weak-network GET retries, route-level `React.lazy` code splitting, and offline fallback (`offline.html`).

---

## Architecture & Scaling Notes

- **Modular Monolith (`server/src/`):** Structured cleanly as `Routes → Middleware → Controllers → Services → Models`.
- **Horizontal Scaling:** Stateless Express API instances scale horizontally behind a load balancer using Redis for Socket.io Pub/Sub (`@socket.io/redis-adapter`) and BullMQ worker coordination.
- **Location Privacy:** Public worker discovery and profile lookups return `approximateLocation` (fuzzed coordinates) and never expose identity documents.
- **Future Scaling Split:** BullMQ workers (`server/src/queues/workers.js`) can be deployed as standalone worker processes without changing REST contracts or database schemas.

---

## Local Development Setup

### 1. Environment Variables
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 2. Install Dependencies
```bash
cd chowkconnect/server && npm install
cd ../client && npm install
```

### 3. Start MongoDB & Redis (Docker)
```bash
cd chowkconnect
docker compose up -d mongodb redis
```

### 4. Seed Admin & Start Apps
```bash
cd chowkconnect/server
npm run seed:admin
npm run dev

# In a second terminal:
cd chowkconnect/client
npm run dev
```

### 5. Run Tests & Production Build
```bash
cd chowkconnect/server && npm test
cd chowkconnect/client && npm test && npm run build
```

---

## Production Deployment

- **Backend (Render):** Use [render.yaml](render.yaml) (`chowkconnect/server`), configure MongoDB Atlas (`MONGO_URI`), Managed Redis (`REDIS_URL`), `OTP_DEV_ECHO=false`, `SMS_PROVIDER`, `CLOUDINARY_*`, and `PAYMENT_PROVIDER=razorpay` + `RAZORPAY_*`.
- **Frontend (Vercel):** Deploy `chowkconnect/client` with [client/vercel.json](client/vercel.json) and set `VITE_API_BASE_URL` & `VITE_SOCKET_URL` to your Render API domain.
- **Docker Production:**
  ```bash
  docker compose -f docker-compose.prod.yml up --build -d
  ```
- **API Documentation:** OpenAPI 3.0.3 JSON served at `GET /api/v1/docs.json`.
