# WorkerBee 🐝

An AI-powered home repair and artisan marketplace built for the Nigerian market. WorkerBee lets users describe a repair problem in plain language, get triaged by an AI, pay an inspection fee, and watch a live body-cam feed of the artisan on-site — all from a web dashboard.

---

## Features

- **AI Triage** — Gemini-powered complaint analysis categorises issues and matches urgency
- **Artisan Dispatch** — Zone-aware matching algorithm assigns the highest-rated available artisan
- **Secure Payments** — Paystack integration for inspection fees and wallet top-ups
- **Live Inspection** — WebRTC peer-to-peer video stream from artisan to client dashboard
- **User Wallets** — In-app balance management backed by Supabase

---

## Architecture

```
workerbee/
├── client/               # Vanilla HTML/CSS/JS frontend        (port 5500)
├── server-ai/            # FastAPI — Gemini triage & dispatch   (port 8000)
├── server-pay/           # Express — Paystack payments          (port 3000)
└── server-livecam/       # Socket.io — WebRTC signaling         (port 3001)
```

All four services run independently. The frontend communicates with each backend directly via fetch/Socket.io.

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | v18 or higher |
| Python | 3.10 or higher |
| pip | latest |
| A Supabase account | free tier works |
| A Paystack account | test mode works |
| A Google AI Studio account | free tier works |
| A Metered TURN account | free tier works |

---

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/your-username/workerbee.git
cd workerbee
```

### 2. Configure the frontend

```bash
cd client
cp config.example.js config.js
```

Open `config.js` and fill in:

| Key | Where to find it |
|-----|-----------------|
| `SUPABASE_URL` | Supabase Dashboard → Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | Supabase Dashboard → Project Settings → API → anon / public key |
| `AI_SERVER_URL` | `http://127.0.0.1:8000` for local dev |
| `PAY_SERVER_URL` | `http://127.0.0.1:3000` for local dev |
| `LIVECAM_URL` | `http://127.0.0.1:3001` for local dev |
| `TURN_USERNAME` | [metered.ca](https://www.metered.ca/tools/openrelay/) → Create free account |
| `TURN_CREDENTIAL` | Same as above |

> **Note:** `config.js` is gitignored. It will never be committed.

---

### 3. Set up server-ai (Python / FastAPI)

```bash
cd server-ai
cp .env.example .env
```

Open `.env` and set `GEMINI_API_KEY`:
- Go to [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
- Create an API key and paste it in

Install dependencies and start:

```bash
pip install fastapi uvicorn google-generativeai pydantic python-dotenv
uvicorn main:app --reload --port 8000
```

You should see: `Uvicorn running on http://127.0.0.1:8000`

---

### 4. Set up server-pay (Node.js / Express)

```bash
cd server-pay
cp .env.example .env
```

Open `.env` and fill in:

| Key | Where to find it |
|-----|-----------------|
| `PAYSTACK_SECRET_KEY` | Paystack Dashboard → Settings → API Keys & Webhooks → Secret Key |
| `SUPABASE_URL` | Same project URL as frontend |
| `SUPABASE_SERVICE_KEY` | Supabase Dashboard → Project Settings → API → **service_role** key |
| `FRONTEND_URL` | `http://127.0.0.1:5500` for local dev |

> **Important:** `SUPABASE_SERVICE_KEY` is the service role key, not the anon key. It bypasses Row Level Security and must never be used in frontend code.

Install dependencies and start:

```bash
npm install
node index.js
```

You should see: `WorkerBee Payment Backend running on port 3000`

---

### 5. Set up server-livecam (Node.js / Socket.io)

```bash
cd server-livecam
cp .env.example .env
```

The defaults in `.env` work for local development. No additional keys needed.

```bash
npm install
node livecam-server.js
```

You should see: `WorkerBee LiveCam Signaling Server running on port 3001`

---

### 6. Run the frontend

Open the `client/` folder with VS Code Live Server (port 5500).

If you are testing WebRTC across devices or networks:
- Forward ports **3001** and **5500** in VS Code
- Set both to **Public** visibility
- Update `LIVECAM_URL` in `config.js` with the public forwarded URL for port 3001

---

### 7. Configure the Paystack webhook (for payment confirmation)

Paystack needs to notify your backend when a payment succeeds.

1. Go to Paystack Dashboard → Settings → API Keys & Webhooks
2. Set the webhook URL to your public `server-pay` URL + `/api/paystack-webhook`
   - Local dev example (using VS Code forwarding): `https://your-tunnel-url.devtunnels.ms/api/paystack-webhook`
3. Save. Paystack will now POST to this endpoint on every successful charge.

---

## Running the Project

All four services must be running at the same time. Open four separate terminals in your project root.

**Terminal 1 — AI Engine**
```bash
cd server-ai
uvicorn main:app --reload --port 8000
```
Expected output: `Uvicorn running on http://127.0.0.1:8000`

**Terminal 2 — Payment Backend**
```bash
cd server-pay
node index.js
```
Expected output: `WorkerBee Payment Backend running on port 3000`

**Terminal 3 — LiveCam Signaling**
```bash
cd server-livecam
node livecam-server.js
```
Expected output: `WorkerBee LiveCam Signaling Server running on port 3001`

**Terminal 4 — Frontend**

Open the `client/` folder using the **VS Code Live Server** extension. It will serve the frontend at `http://127.0.0.1:5500`.

> If you don't have Live Server installed: VS Code Extensions panel → search "Live Server" → Install → right-click `client/index.html` → **Open with Live Server**.

---

### Testing the full flow

Once all four services are running:

1. Open `http://127.0.0.1:5500/client/signin.html` in your browser
2. Create an account via the sign-up page
3. Sign in and land on the dashboard
4. Book a service — describe a problem in the AI chat
5. Confirm the booking and pay the inspection fee (use Paystack test card: `4084 0840 8408 4081`, any future expiry, CVV `408`)
6. Open `artisan-camera.html` in a second browser tab to simulate the artisan's camera
7. Watch the live feed appear in the dashboard

---

### Stopping the servers

Press `Ctrl+C` in each terminal to stop a server.

---

### Common issues

**`GEMINI_API_KEY is not set` on startup**
You haven't created `server-ai/.env` yet. Run `cp .env.example .env` inside `server-ai/` and add your key.

**`Cannot find module` errors in Node servers**
Dependencies aren't installed. Run `npm install` inside `server-pay/` and `server-livecam/` respectively.

**Frontend shows blank page or auth errors**
`client/config.js` is missing or has placeholder values. Make sure you've copied `config.example.js` to `config.js` and filled in your real Supabase credentials.

**WebRTC video not connecting**
- If testing on the same machine: localhost connections usually work without TURN
- If testing across devices or networks: make sure port 3001 is forwarded and set to **Public** in VS Code, and that `LIVECAM_URL` in `config.js` points to the public forwarded URL, not localhost

---

## Database Schema (Supabase)

Run these in your Supabase SQL editor if starting fresh:

```sql
-- User profiles (extends Supabase auth.users)
create table profiles (
  id             uuid references auth.users on delete cascade primary key,
  full_name      text,
  phone          text,
  address        text,
  wallet_balance numeric default 0
);

-- Service tickets
create table service_tickets (
  id                  uuid default gen_random_uuid() primary key,
  user_id             uuid references auth.users on delete cascade,
  category            text,
  summary             text,
  address             text,
  status              text default 'pending',
  inspection_fee_paid boolean default false,
  created_at          timestamptz default now()
);

-- Enable Row Level Security
alter table profiles       enable row level security;
alter table service_tickets enable row level security;

-- Users can only read/write their own data
create policy "Users manage own profile"
  on profiles for all using (auth.uid() = id);

create policy "Users manage own tickets"
  on service_tickets for all using (auth.uid() = user_id);
```

---

## Environment Variable Reference

### `client/config.js`

| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase anon/public key (safe for frontend) |
| `AI_SERVER_URL` | URL of the FastAPI triage server |
| `PAY_SERVER_URL` | URL of the Express payment server |
| `LIVECAM_URL` | URL of the Socket.io signaling server |
| `TURN_USERNAME` | TURN server username for WebRTC |
| `TURN_CREDENTIAL` | TURN server credential for WebRTC |

### `server-ai/.env`

| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Google AI Studio API key |
| `PORT` | Port to run FastAPI on (default: 8000) |

### `server-pay/.env`

| Variable | Description |
|----------|-------------|
| `PAYSTACK_SECRET_KEY` | Paystack secret key (backend only) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Supabase service role key (backend only, bypasses RLS) |
| `FRONTEND_URL` | Base URL of the frontend (used in Paystack callback URLs) |
| `PORT` | Port to run Express on (default: 3000) |

### `server-livecam/.env`

| Variable | Description |
|----------|-------------|
| `PORT` | Port to run Socket.io on (default: 3001) |
| `ALLOWED_ORIGINS` | CORS origins (use `*` for dev, restrict in production) |

---

## Security Notes

- The Supabase **anon key** is intentionally public — it is safe to use in frontend code. Row Level Security (RLS) policies control what each user can access.
- The Supabase **service role key** bypasses RLS entirely. It lives only in `server-pay/.env` and is never exposed to the browser.
- The Paystack **secret key** is backend-only. Never put it in frontend code.
- The TURN server credentials are technically visible to anyone who reads the frontend source, which is unavoidable with WebRTC. Rotate them periodically via your Metered dashboard.

---

## License

MIT
