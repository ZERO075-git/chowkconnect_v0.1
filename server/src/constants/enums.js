export const ROLES = Object.freeze({
  WORKER: 'worker',
  HIRER: 'hirer',
  ADMIN: 'admin',
});

export const PUBLIC_REGISTRATION_ROLES = Object.freeze([ROLES.WORKER, ROLES.HIRER]);

export const WORKER_SKILLS = Object.freeze([
  'mason',
  'painter',
  'electrician',
  'plumber',
  'carpenter',
  'helper',
  'cleaner',
  'welder',
  'tiler',
  'driver',
]);

export const VERIFICATION_STATUS = Object.freeze({
  UNSUBMITTED: 'UNSUBMITTED',
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
});

export const ID_DOCUMENT_TYPES = Object.freeze([
  'AADHAAR',
  'PAN',
  'VOTER_ID',
  'DRIVING_LICENSE',
  'ESHARM_CARD',
]);

export const JOB_STATUS = Object.freeze({
  OPEN: 'OPEN',
  FILLED: 'FILLED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
});

export const JOB_STATE_TRANSITIONS = Object.freeze({
  [JOB_STATUS.OPEN]: [JOB_STATUS.FILLED, JOB_STATUS.IN_PROGRESS, JOB_STATUS.EXPIRED, JOB_STATUS.CANCELLED],
  [JOB_STATUS.FILLED]: [JOB_STATUS.IN_PROGRESS, JOB_STATUS.OPEN, JOB_STATUS.CANCELLED],
  [JOB_STATUS.IN_PROGRESS]: [JOB_STATUS.COMPLETED, JOB_STATUS.CANCELLED],
  [JOB_STATUS.COMPLETED]: [],
  [JOB_STATUS.EXPIRED]: [],
  [JOB_STATUS.CANCELLED]: [],
});

export const ACCEPTANCE_MODE = Object.freeze({
  FIRST_ACCEPT_WINS: 'FIRST_ACCEPT_WINS',
  HIRER_SELECTION: 'HIRER_SELECTION',
});

export const APPLICATION_STATUS = Object.freeze({
  APPLIED: 'APPLIED',
  SELECTED: 'SELECTED',
  REJECTED: 'REJECTED',
  WITHDRAWN: 'WITHDRAWN',
});

export const SEARCH_RADII_KM = Object.freeze([5, 10, 20]);

export const BOOKING_STATUS = Object.freeze({
  CONFIRMED: 'CONFIRMED',
  STARTED: 'STARTED',
  ENDED: 'ENDED',
  PAID: 'PAID',
  DISPUTED: 'DISPUTED',
  CANCELLED: 'CANCELLED',
});

export const BOOKING_STATE_TRANSITIONS = Object.freeze({
  [BOOKING_STATUS.CONFIRMED]: [BOOKING_STATUS.STARTED, BOOKING_STATUS.DISPUTED, BOOKING_STATUS.CANCELLED],
  [BOOKING_STATUS.STARTED]: [BOOKING_STATUS.ENDED, BOOKING_STATUS.DISPUTED, BOOKING_STATUS.CANCELLED],
  [BOOKING_STATUS.ENDED]: [BOOKING_STATUS.PAID, BOOKING_STATUS.DISPUTED],
  [BOOKING_STATUS.PAID]: [BOOKING_STATUS.DISPUTED],
  [BOOKING_STATUS.DISPUTED]: [BOOKING_STATUS.PAID, BOOKING_STATUS.CANCELLED],
  [BOOKING_STATUS.CANCELLED]: [],
});

export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  LINK_CREATED: 'LINK_CREATED',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
});

export const LEDGER_ENTRY_TYPE = Object.freeze({
  WAGE_CREDIT: 'WAGE_CREDIT',
  PLATFORM_FEE: 'PLATFORM_FEE',
  DISPUTE_ADJUSTMENT: 'DISPUTE_ADJUSTMENT',
  PAYOUT_SETTLEMENT: 'PAYOUT_SETTLEMENT',
});

export const DISPUTE_TYPE = Object.freeze({
  WAGE_ISSUE: 'WAGE_ISSUE',
  NO_SHOW: 'NO_SHOW',
  WORK_QUALITY: 'WORK_QUALITY',
  MISCONDUCT: 'MISCONDUCT',
  SOS_EMERGENCY: 'SOS_EMERGENCY',
  OTHER: 'OTHER',
});

export const DISPUTE_STATUS = Object.freeze({
  OPEN: 'OPEN',
  UNDER_REVIEW: 'UNDER_REVIEW',
  RESOLVED: 'RESOLVED',
  REJECTED: 'REJECTED',
});

export const DISPUTE_PRIORITY = Object.freeze({
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
});

export const OTP_PURPOSE = Object.freeze({
  LOGIN: 'LOGIN',
  BOOKING_START: 'BOOKING_START',
  BOOKING_END: 'BOOKING_END',
});

export const NOTIFICATION_CHANNEL = Object.freeze({
  IN_APP: 'IN_APP',
  SOCKET: 'SOCKET',
  SMS: 'SMS',
});

export const NOTIFICATION_TYPE = Object.freeze({
  JOB_ALERT: 'JOB_ALERT',
  JOB_APPLICATION: 'JOB_APPLICATION',
  BOOKING_CONFIRMED: 'BOOKING_CONFIRMED',
  BOOKING_STARTED: 'BOOKING_STARTED',
  BOOKING_ENDED: 'BOOKING_ENDED',
  PAYMENT_LINK: 'PAYMENT_LINK',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  VERIFICATION_UPDATE: 'VERIFICATION_UPDATE',
  DISPUTE_UPDATE: 'DISPUTE_UPDATE',
  SOS_ALERT: 'SOS_ALERT',
  REMINDER: 'REMINDER',
});

export const HIRER_TYPE = Object.freeze({
  HOUSEHOLD: 'HOUSEHOLD',
  CONTRACTOR: 'CONTRACTOR',
  BUSINESS: 'BUSINESS',
});

export const SHOP_CATEGORIES = Object.freeze([
  'HARDWARE',
  'CEMENT_STEEL',
  'ELECTRICAL',
  'PLUMBING',
  'PAINT',
  'TOOLS_RENTAL',
]);

export const PRODUCT_UNITS = Object.freeze([
  'piece',
  'bag',
  'kg',
  'litre',
  'box',
  'sq_ft',
  'day_rent',
]);

export const WAGE_RATE_GUIDE = Object.freeze({
  mason: { minInr: 800, maxInr: 1200, recommendedInr: 950 },
  painter: { minInr: 700, maxInr: 1050, recommendedInr: 850 },
  electrician: { minInr: 750, maxInr: 1200, recommendedInr: 950 },
  plumber: { minInr: 750, maxInr: 1150, recommendedInr: 900 },
  carpenter: { minInr: 800, maxInr: 1250, recommendedInr: 1000 },
  helper: { minInr: 500, maxInr: 700, recommendedInr: 600 },
  cleaner: { minInr: 450, maxInr: 700, recommendedInr: 550 },
  welder: { minInr: 850, maxInr: 1300, recommendedInr: 1050 },
  tiler: { minInr: 850, maxInr: 1300, recommendedInr: 1000 },
  driver: { minInr: 650, maxInr: 1000, recommendedInr: 800 },
});
