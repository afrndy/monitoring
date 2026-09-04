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
