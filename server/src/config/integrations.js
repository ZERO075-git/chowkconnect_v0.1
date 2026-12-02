import { v2 as cloudinary } from 'cloudinary';
import Razorpay from 'razorpay';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

// -----------------------------------------------------------------------------
// Cloudinary Configuration
// -----------------------------------------------------------------------------
export const isCloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export const storageAdapter = {
  provider: isCloudinaryConfigured ? 'cloudinary' : 'local-mock',
  client: isCloudinaryConfigured ? cloudinary : null,
  getStatus() {
    return {
      provider: this.provider,
      configured: isCloudinaryConfigured,
    };
  },
};

// -----------------------------------------------------------------------------
// Razorpay Configuration
// -----------------------------------------------------------------------------
export const isRazorpayConfigured = Boolean(
  env.PAYMENT_PROVIDER === 'razorpay' && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
);

let razorpayInstance = null;
if (isRazorpayConfigured) {
  razorpayInstance = new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}

export const paymentAdapter = {
  provider: isRazorpayConfigured ? 'razorpay' : 'mock',
  client: razorpayInstance,
  webhookSecretConfigured: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
  getStatus() {
    return {
      provider: this.provider,
      configured: isRazorpayConfigured,
      webhookSecretConfigured: this.webhookSecretConfigured,
    };
  },
};

// -----------------------------------------------------------------------------
// SMS / OTP Provider Configuration (MSG91 / Twilio / Console Dev Adapter)
// -----------------------------------------------------------------------------
export const isMsg91Configured = Boolean(
  env.SMS_PROVIDER === 'msg91' && env.MSG91_AUTH_KEY && env.MSG91_TEMPLATE_ID
);

export const isTwilioConfigured = Boolean(
  env.SMS_PROVIDER === 'twilio' &&
    env.TWILIO_ACCOUNT_SID &&
    env.TWILIO_AUTH_TOKEN &&
    env.TWILIO_FROM_NUMBER
);

export const smsAdapter = {
  provider: isMsg91Configured
    ? 'msg91'
    : isTwilioConfigured
      ? 'twilio'
      : 'console',

  async sendOtp({ phone, otp, purpose }) {
    if (this.provider === 'msg91') {
      const response = await fetch('https://control.msg91.com/api/v5/otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authkey: env.MSG91_AUTH_KEY,
        },
        body: JSON.stringify({
          template_id: env.MSG91_TEMPLATE_ID,
          mobile: phone.replace(/^\+/, ''),
          otp,
          sender: env.MSG91_SENDER_ID,
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`MSG91 delivery failed: ${text}`);
      }
      return { delivered: true, provider: 'msg91' };
    }

    if (this.provider === 'twilio') {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
      const body = new URLSearchParams({
        To: phone,
        From: env.TWILIO_FROM_NUMBER,
        Body: `ChowkConnect verification code (${purpose}): ${otp}. Valid for 5 minutes.`,
      });
      const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Twilio delivery failed: ${text}`);
      }
      return { delivered: true, provider: 'twilio' };
    }

    logger.info({ phone, purpose, provider: 'console' }, 'Development SMS adapter dispatched OTP');
    if (env.isDevelopment) {
      logger.debug({ phone, otp, purpose }, 'DEV OTP PAYLOAD');
    }
    return { delivered: true, provider: 'console' };
  },

  getStatus() {
    return {
      provider: this.provider,
      configured: this.provider !== 'console',
    };
  },
};
