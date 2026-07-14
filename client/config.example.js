/**
 * WorkerBee — Frontend Configuration EXAMPLE
 * ============================================
 * This file is safe to commit to Git. It contains no real credentials.
 *
 * TO GET STARTED:
 *   1. Copy this file:  cp config.example.js config.js
 *   2. Open config.js and replace every placeholder value with your real one
 *   3. config.js is gitignored — your secrets stay local
 */

const WORKERBEE_CONFIG = {

  // ── SUPABASE ────────────────────────────────────────────────────────────────
  // Supabase Dashboard → Your Project → Project Settings → API
  // Copy "Project URL" and the "anon / public" key (NOT the service_role key)
  SUPABASE_URL:      'https://xxxxxxxxxxxxxxxxxxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',

  // ── BACKEND SERVER URLs ─────────────────────────────────────────────────────
  // Leave as localhost for local development.
  // When using VS Code Port Forwarding or deploying, replace with public URLs.
  // Example: 'https://abc123-8000.uks1.devtunnels.ms'
  AI_SERVER_URL:  'http://127.0.0.1:8000',
  PAY_SERVER_URL: 'http://127.0.0.1:3000',
  LIVECAM_URL:    'http://127.0.0.1:3001',

  // ── WEBRTC TURN SERVER ──────────────────────────────────────────────────────
  // Free credentials: https://www.metered.ca/tools/openrelay/
  // Required for WebRTC to work across different networks (not just localhost).
  TURN_USERNAME:   'your-metered-username',
  TURN_CREDENTIAL: 'your-metered-credential',

};

const _supabase = supabase.createClient(
  WORKERBEE_CONFIG.SUPABASE_URL,
  WORKERBEE_CONFIG.SUPABASE_ANON_KEY
);

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.relay.metered.ca:80' },
    {
      urls:       'turn:global.relay.metered.ca:80',
      username:   WORKERBEE_CONFIG.TURN_USERNAME,
      credential: WORKERBEE_CONFIG.TURN_CREDENTIAL,
    },
    {
      urls:       'turn:global.relay.metered.ca:80?transport=tcp',
      username:   WORKERBEE_CONFIG.TURN_USERNAME,
      credential: WORKERBEE_CONFIG.TURN_CREDENTIAL,
    },
    {
      urls:       'turn:global.relay.metered.ca:443',
      username:   WORKERBEE_CONFIG.TURN_USERNAME,
      credential: WORKERBEE_CONFIG.TURN_CREDENTIAL,
    },
    {
      urls:       'turns:global.relay.metered.ca:443?transport=tcp',
      username:   WORKERBEE_CONFIG.TURN_USERNAME,
      credential: WORKERBEE_CONFIG.TURN_CREDENTIAL,
    },
  ],
};
