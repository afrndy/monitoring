import rateLimit from "express-rate-limit";

// Rate limiter for login attempts (10 attempts per minute)
export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Terlalu banyak percobaan login. Silakan tunggu 1 menit sebelum mencoba lagi."
  }
});

// Rate limiter for SSH terminal commands execution (60 requests per minute)
export const terminalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Rate limit eksekusi command tercapai. Harap tunggu sesaat."
  }
});

// Rate limiter for Database query probe and live telemetry (45 requests per minute)
export const dbQueryRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 45,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Rate limit inspeksi query database tercapai. Harap tunggu sesaat."
  }
});

// Rate limiter for automated report digest triggers (10 requests per minute)
export const reportRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Rate limit pengiriman report digest tercapai. Harap tunggu 1 menit."
  }
});

// Rate limiter for sensitive security operations like 2FA reset & manual ban (20 requests per minute)
export const securityActionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Terlalu banyak request operasi keamanan. Silakan tunggu sesaat."
  }
});

// Rate limiter for general public API endpoints (120 requests per minute)
export const apiGeneralRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many requests. Please try again later."
  }
});
