'use strict';

const clientId = String(process.env.PAYPAL_CLIENT_ID || '').trim();
const inputRate = Number(process.env.PAYPAL_PEN_PER_USD);
const rate = Number.isFinite(inputRate) ? Number(inputRate.toFixed(6)) : NaN;

function configured() {
  return !!(clientId && Number.isFinite(rate) && rate > 0);
}

function publicConfig() {
  return { enabled: configured(), clientId: configured() ? clientId : null, currency: 'USD', penPerUsd: configured() ? rate : null };
}

function usdFromPen(pen) {
  const cents = Math.round(Number(pen) / rate * 100);
  if (!configured() || !Number.isSafeInteger(cents) || cents < 1) throw new Error('PayPal no está configurado para este importe.');
  return (cents / 100).toFixed(2);
}

module.exports = { configured, publicConfig, usdFromPen, rate };
