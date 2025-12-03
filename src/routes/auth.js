/**
 * Authentication Routes
 */

const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Simulated user database
const users = [{
        id: 1,
        username: 'admin',
        password: 'hashed_password_here', // In real app, use bcrypt
        email: 'admin@example.com',
        role: 'admin'
    },
    {
        id: 2,
        username: 'user1',
        password: 'hashed_password_here',
        email: 'user1@example.com',
        role: 'user'
    }
];

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 requests per windowMs
    message: 'Too many authentication attempts, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
});

/**
 * POST /api/auth/login
 * Authenticate user and return JWT token
 */
router.post('/login', authLimiter, [
    body('username').notEmpty().withMessage('Username is required'),
    body('password').notEmpty().withMessage('Password is required')
], (req, res) => {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { username, password } = req.body;

    // Find user (in real app, check hashed password)
    const user = users.find(u => u.username === username);

    if (!user || user.password !== `hashed_${password}`) {
        return res.status(401).json({
            error: 'Authentication Failed',
            message: 'Invalid username or password'
        });
    }

    // Create JWT token
    const token = jwt.sign({
            userId: user.id,
            username: user.username,
            role: user.role
        },
        process.env.JWT_SECRET || 'default_secret_change_in_production', { expiresIn: '24h' }
    );

    // Return token
    res.json({
        success: true,
        token: token,
        user: {
            id: user.id,
            username: user.username,
            email: user.email,
            role: user.role
        },
        expiresIn: '24h'
    });
});

/**
 * POST /api/auth/register
 * Register new user
 */
router.post('/register', [
    body('username')
    .notEmpty().withMessage('Username is required')
    .isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
    body('email')
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Valid email is required'),
    body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { username, email, password } = req.body;

    // Check if user already exists
    if (users.find(u => u.username === username)) {
        return res.status(409).json({
            error: 'User Exists',
            message: 'Username already taken'
        });
    }

    if (users.find(u => u.email === email)) {
        return res.status(409).json({
            error: 'User Exists',
            message: 'Email already registered'
        });
    }

    // Create new user (in real app, hash password)
    const newUser = {
        id: users.length + 1,
        username,
        email,
        password: `hashed_${password}`, // In real app: bcrypt.hash(password, 10)
        role: 'user',
        createdAt: new Date()
    };

    users.push(newUser);

    // Generate token
    const token = jwt.sign({
            userId: newUser.id,
            username: newUser.username,
            role: newUser.role
        },
        process.env.JWT_SECRET || 'default_secret_change_in_production', { expiresIn: '24h' }
    );

    res.status(201).json({
        success: true,
        message: 'User registered successfully',
        token: token,
        user: {
            id: newUser.id,
            username: newUser.username,
            email: newUser.email,
            role: newUser.role
        }
    });
});

/**
 * POST /api/auth/refresh
 * Refresh JWT token
 */
router.post('/refresh', (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Bearer token required'
        });
    }

    const token = authHeader.substring(7);

    try {
        // Verify token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET || 'default_secret_change_in_production', { ignoreExpiration: true } // Allow expired tokens for refresh
        );

        // Create new token
        const newToken = jwt.sign({
                userId: decoded.userId,
                username: decoded.username,
                role: decoded.role
            },
            process.env.JWT_SECRET || 'default_secret_change_in_production', { expiresIn: '24h' }
        );

        res.json({
            success: true,
            token: newToken,
            expiresIn: '24h'
        });
    } catch (error) {
        res.status(401).json({
            error: 'Invalid Token',
            message: 'Cannot refresh invalid token'
        });
    }
});

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get('/me', (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Bearer token required'
        });
    }

    const token = authHeader.substring(7);

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET || 'default_secret_change_in_production'
        );

        const user = users.find(u => u.id === decoded.userId);

        if (!user) {
            return res.status(404).json({
                error: 'User Not Found',
                message: 'User does not exist'
            });
        }

        // Return user profile without password
        const { password, ...userProfile } = user;
        res.json({
            success: true,
            user: userProfile
        });
    } catch (error) {
        res.status(401).json({
            error: 'Invalid Token',
            message: 'Token is invalid or expired'
        });
    }
});

module.exports = router;