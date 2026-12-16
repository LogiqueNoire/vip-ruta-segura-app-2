'use strict';

const crypto = require('crypto');

const clientId = String(process.env.PAYPAL_CLIENT_ID || '').trim();
const clientSecret = String(process.env.PAYPAL_CLIENT_SECRET || '').trim();
const mode = String(process.env.PAYPAL_MODE || 'sandbox').trim().toLowerCase();
const inputRate = Number(process.env.PAYPAL_PEN_PER_USD);
const rate = Number.isFinite(inputRate) ? Number(inputRate.toFixed(6)) : NaN;
const base = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

function configured() {
  return !!(clientId && clientSecret && ['sandbox', 'live'].includes(mode) && Number.isFinite(rate) && rate > 0);
}

function publicConfig() {
  return { enabled: configured(), clientId: configured() ? clientId : null, currency: 'USD', penPerUsd: configured() ? rate : null };
}

function usdFromPen(pen) {
  const cents = Math.round(Number(pen) / rate * 100);
  if (!configured() || !Number.isSafeInteger(cents) || cents < 1) throw new Error('PayPal no está configurado para este importe.');
  return (cents / 100).toFixed(2);
}

async function accessToken() {
  const response = await fetch(base + '/v1/oauth2/token', {
    method: 'POST',
    headers: { authorization: 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials', signal: AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error('PayPal no pudo autenticar la cuenta de cobro.');
  return data.access_token;
}

async function request(path, options = {}) {
  if (!configured()) throw new Error('PayPal no está configurado.');
  const token = await accessToken();
  const response = await fetch(base + path, {
    method: options.method || 'GET',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', ...(options.requestId ? { 'PayPal-Request-Id': options.requestId } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(20000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error('PayPal rechazó la operación. Inténtalo de nuevo.');
    error.status = response.status;
    throw error;
  }
  return data;
}

async function createOrder(bookingId, usdAmount) {
  return request('/v2/checkout/orders', { method: 'POST', body: {
    intent: 'CAPTURE', purchase_units: [{ reference_id: String(bookingId), custom_id: String(bookingId),
      amount: { currency_code: 'USD', value: usdAmount } }],
    application_context: { shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' }
  } });
}

async function captureOrder(orderId) {
  const path = '/v2/checkout/orders/' + encodeURIComponent(orderId);
  const requestId = 'vip-' + crypto.createHash('sha256').update(orderId).digest('hex').slice(0, 32);
  try { return await request(path + '/capture', { method: 'POST', requestId }); }
  catch (error) {
    if (error.status === 422) {
      const order = await request(path);
      if (order.status === 'COMPLETED') return order;
    }
    throw error;
  }
}

module.exports = { configured, publicConfig, usdFromPen, createOrder, captureOrder, rate };
