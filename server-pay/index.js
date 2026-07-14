require('dotenv').config();
const express  = require('express');
const axios    = require('axios');
const crypto   = require('crypto');
const cors     = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());
app.use(cors());

// ── SUPABASE (service role — bypasses RLS, backend only) ──────────────────────
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// ── CONFIG ────────────────────────────────────────────────────────────────────
const PORT           = process.env.PORT || 3000;
const FRONTEND_URL   = process.env.FRONTEND_URL || 'http://127.0.0.1:5500';
const INSPECTION_FEE = 5000 * 100; // ₦5,000 in kobo

// ── HEALTH CHECK ──────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.send('WorkerBee Backend is online and buzzing!');
});

// ── INSPECTION FEE PAYMENT ────────────────────────────────────────────────────
app.post('/api/pay-inspection', async (req, res) => {
  const { email, ticket_id } = req.body;

  try {
    const paystackResponse = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email,
        amount:       INSPECTION_FEE,
        callback_url: `${FRONTEND_URL}/client/dispatched.html`,
        metadata: {
          custom_fields: [
            { display_name: 'Ticket ID', variable_name: 'ticket_id', value: ticket_id },
          ],
        },
      },
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
    );

    res.status(200).json({ payment_url: paystackResponse.data.data.authorization_url });

  } catch (error) {
    console.error('Paystack Error Detail:', error.response ? error.response.data : error.message);
    res.status(500).json({
      error:   'Could not initialize payment',
      message: error.response ? error.response.data.message : error.message,
    });
  }
});

// ── WALLET TOP-UP PAYMENT ─────────────────────────────────────────────────────
app.post('/api/pay-wallet', async (req, res) => {
  const { email, user_id, amount } = req.body;

  // amount arrives already in kobo (frontend multiplied by 100)
  if (!amount || amount < 10000) {
    return res.status(400).json({ message: 'Minimum top-up is ₦100.' });
  }

  try {
    const paystackResponse = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email,
        amount,
        callback_url: `${FRONTEND_URL}/client/profile.html`,
        metadata: {
          custom_fields: [
            { display_name: 'User ID',          variable_name: 'user_id', value: user_id },
            { display_name: 'Transaction Type', variable_name: 'type',    value: 'wallet_topup' },
          ],
        },
      },
      { headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` } }
    );

    res.status(200).json({ payment_url: paystackResponse.data.data.authorization_url });

  } catch (error) {
    console.error('Paystack Error Detail:', error.response ? error.response.data : error.message);
    res.status(500).json({
      error:   'Could not initialize payment',
      message: error.response ? error.response.data.message : error.message,
    });
  }
});

// ── PAYSTACK WEBHOOK ──────────────────────────────────────────────────────────
app.post('/api/paystack-webhook', async (req, res) => {
  // Verify the event actually came from Paystack
  const hash = crypto
    .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
    .update(JSON.stringify(req.body))
    .digest('hex');

  if (hash !== req.headers['x-paystack-signature']) {
    return res.status(400).send('Invalid signature');
  }

  const event = req.body;

  if (event.event === 'charge.success') {
    const fields   = event.data.metadata?.custom_fields || [];
    const type     = fields.find(f => f.variable_name === 'type')?.value;
    const ticketId = fields.find(f => f.variable_name === 'ticket_id')?.value;
    const userId   = fields.find(f => f.variable_name === 'user_id')?.value;

    if (type === 'wallet_topup' && userId) {
      const naira = event.data.amount / 100;

      const { data: profile } = await supabase
        .from('profiles')
        .select('wallet_balance')
        .eq('id', userId)
        .single();

      const newBalance = (profile?.wallet_balance ?? 0) + naira;

      const { error } = await supabase
        .from('profiles')
        .update({ wallet_balance: newBalance })
        .eq('id', userId);

      if (error) console.error('Wallet update failed:', error);

    } else if (ticketId) {
      const { error } = await supabase
        .from('service_tickets')
        .update({ inspection_fee_paid: true, status: 'Ready for Inspection' })
        .eq('id', ticketId);

      if (error) console.error('Database update failed:', error);
    }
  }

  res.status(200).send('Webhook received');
});

// ── DELETE ACCOUNT ────────────────────────────────────────────────────────────
app.post('/api/delete-account', async (req, res) => {
  const { user_id } = req.body;
  if (!user_id) return res.status(400).json({ message: 'User ID required' });

  try {
    await supabase.from('profiles').delete().eq('id', user_id);

    const { error } = await supabase.auth.admin.deleteUser(user_id);
    if (error) throw error;

    res.status(200).json({ success: true });

  } catch (error) {
    console.error('Delete account error:', error.message);
    res.status(500).json({ message: error.message });
  }
});

// ── START ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => console.log(`WorkerBee Payment Backend running on port ${PORT}`));
