/**
 * Rate Limiting Middleware
 */

const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const Redis = require('redis');

let redisClient;

// Initialize Redis client if REDIS_URL is provided
if (process.env.REDIS_URL) {
    redisClient = Redis.createClient({
        url: process.env.REDIS_URL
    });

    redisClient.on('error', (err) => {
        console.error('Redis error:', err);
    });

    redisClient.connect().catch(console.error);
}

/**
 * Create a rate limiter with Redis store if available, otherwise memory store
 * @param {Object} options - Rate limiter options
 * @returns {Function} Rate limiter middleware
 */
function createRateLimiter(options = {}) {
    const defaultOptions = {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 100, // Limit each IP to 100 requests per windowMs
        message: 'Too many requests from this IP, please try again later.',
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests: false,
        skipFailedRequests: false,
    };

    const mergedOptions = {...defaultOptions, ...options };

    // Use Redis store if Redis is available, otherwise use memory store
    if (redisClient) {
        mergedOptions.store = new RedisStore({
            sendCommand: (...args) => redisClient.sendCommand(args),
            prefix: 'rate_limit:',
        });
    }

    return rateLimit(mergedOptions);
}

/**
 * API endpoint specific rate limiters
 */

// Strict rate limiter for authentication endpoints
const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 requests per windowMs
    message: 'Too many authentication attempts, please try again later.',
    skipSuccessfulRequests: false,
    skipFailedRequests: true, // Don't count failed requests (wrong credentials)
});

// Moderate rate limiter for user endpoints
const userLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50, // 50 requests per windowMs
    message: 'Too many user requests, please try again later.',
});

// Generous rate limiter for public endpoints
const publicLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // 200 requests per windowMs
    message: 'Too many requests, please try again later.',
});

/**
 * Dynamic rate limiting based on user tier
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
function dynamicRateLimiter(req, res, next) {
    // Get user tier from request (e.g., from JWT token)
    // Define limits per tier
    const tierLimits = {
        free: 100, // 100 requests per 15 minutes
        basic: 500, // 500 requests per 15 minutes
        premium: 2000, // 2000 requests per 15 minutes
        admin: 10000 // 10000 requests per 15 minutes
    };

    const limit = tierLimits[userTier] || tierLimits.free;

    // Create a custom rate limiter for this request
    const limiter = createRateLimiter({
        windowMs: 15 * 60 * 1000,
        max: limit,
        keyGenerator: (req) => {
            // Use user ID if authenticated, otherwise IP address
            return req.user ? `user:${req.user.id}` : req.ip;
        },
        message: `Rate limit exceeded for ${userTier} tier. Please upgrade or try again later.`
    });

    limiter(req, res, next);
}

/**
 * Rate limiter for burst protection
 */
const burstProtection = createRateLimiter({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // 30 requests per minute
    message: 'Too many requests too quickly, please slow down.',
});

/**
 * Rate limiter for search endpoints
 */
const searchLimiter = createRateLimiter({
    windowMs: 60 * 1000, // 1 minute
    max: 20, // 20 search requests per minute
    message: 'Too many search requests, please try again later.',
});

/**
 * Rate limiter for file uploads
 */
const uploadLimiter = createRateLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10, // 10 uploads per hour
    message: 'Too many file uploads, please try again later.',
});

/**
 * Get rate limit status for a specific key
 * @param {string} key - Rate limit key
 * @returns {Promise<Object|null>} Rate limit status or null if not using Redis
 */
async function getRateLimitStatus(key) {
    if (!redisClient) {
        return null;
    }

    try {
        const current = await redisClient.get(`rate_limit:${key}:count`);
        const resetTime = await redisClient.get(`rate_limit:${key}:reset`);

        if (current && resetTime) {
            return {
                current: parseInt(current),
                resetTime: new Date(parseInt(resetTime)),
                remaining: Math.max(0, 100 - parseInt(current)), // Assuming max 100
                limit: 100
            };
        }
    } catch (error) {
        console.error('Error getting rate limit status:', error);
    }

    return null;
}

module.exports = {
    createRateLimiter,
    authLimiter,
    userLimiter,
    publicLimiter,
    dynamicRateLimiter,
    burstProtection,
    searchLimiter,
    uploadLimiter,
    getRateLimitStatus
};