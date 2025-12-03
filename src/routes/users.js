/**
 * User Management Routes
 */

const express = require('express');
const { param, query, validationResult } = require('express-validator');

const router = express.Router();

// Simulated user database
const users = [{
        id: 1,
        username: 'admin',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: '2024-01-01T00:00:00Z',
        active: true
    },
    {
        id: 2,
        username: 'user1',
        email: 'user1@example.com',
        role: 'user',
        createdAt: '2024-01-02T00:00:00Z',
        active: true
    },
    {
        id: 3,
        username: 'user2',
        email: 'user2@example.com',
        role: 'user',
        createdAt: '2024-01-03T00:00:00Z',
        active: false
    }
];

// Authentication middleware
const authenticate = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Bearer token required'
        });
    }

    // In real app, verify JWT token
    const token = authHeader.substring(7);

    // Simulated token verification
    if (token === 'valid_token') {
        req.user = { id: 1, role: 'admin' }; // Simulated user
        next();
    } else {
        res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid token'
        });
    }
};

// Authorization middleware
const authorize = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Authentication required'
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'Insufficient permissions'
            });
        }

        next();
    };
};

/**
 * GET /api/users
 * Get all users (admin only)
 */
router.get('/', authenticate, authorize(['admin']), [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('active').optional().isBoolean().withMessage('Active must be boolean')
], (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { page = 1, limit = 10, active } = req.query;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;

    // Filter users
    let filteredUsers = users;

    if (active !== undefined) {
        const isActive = active === 'true';
        filteredUsers = filteredUsers.filter(user => user.active === isActive);
    }

    // Paginate
    const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

    // Remove sensitive data
    const safeUsers = paginatedUsers.map(user => {
        const { password, ...safeUser } = user;
        return safeUser;
    });

    res.json({
        success: true,
        data: safeUsers,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: filteredUsers.length,
            totalPages: Math.ceil(filteredUsers.length / limit)
        }
    });
});

/**
 * GET /api/users/:id
 * Get user by ID
 */
router.get('/:id', authenticate, [
    param('id').isInt({ min: 1 }).withMessage('User ID must be a positive integer')
], (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const userId = parseInt(req.params.id);
    const user = users.find(u => u.id === userId);

    if (!user) {
        return res.status(404).json({
            error: 'Not Found',
            message: `User with ID ${userId} not found`
        });
    }

    // Check permissions (users can view their own profile, admins can view all)
    if (req.user.role !== 'admin' && req.user.id !== userId) {
        return res.status(403).json({
            error: 'Forbidden',
            message: 'Cannot view other users\' profiles'
        });
    }

    // Remove sensitive data
    const { password, ...safeUser } = user;

    res.json({
        success: true,
        data: safeUser
    });
});

/**
 * PUT /api/users/:id
 * Update user
 */
router.put('/:id', authenticate, [
    param('id').isInt({ min: 1 }).withMessage('User ID must be a positive integer')
], (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const userId = parseInt(req.params.id);
    const userIndex = users.findIndex(u => u.id === userId);

    if (userIndex === -1) {
        return res.status(404).json({
            error: 'Not Found',
            message: `User with ID ${userId} not found`
        });
    }

    // Check permissions (users can update their own profile, admins can update all)
    if (req.user.role !== 'admin' && req.user.id !== userId) {
        return res.status(403).json({
            error: 'Forbidden',
            message: 'Cannot update other users\' profiles'
        });
    }

    const updates = req.body;
    const currentUser = users[userIndex];

    // Apply updates (excluding protected fields)
    const updatedUser = {
        ...currentUser,
        email: updates.email || currentUser.email,
        active: updates.active !== undefined ? updates.active : currentUser.active,
        updatedAt: new Date().toISOString()
    };

    // Only admin can change role
    if (updates.role && req.user.role === 'admin') {
        updatedUser.role = updates.role;
    }

    users[userIndex] = updatedUser;

    // Remove sensitive data
    const { password, ...safeUser } = updatedUser;

    res.json({
        success: true,
        message: 'User updated successfully',
        data: safeUser
    });
});

/**
 * DELETE /api/users/:id
 * Delete user (admin only)
 */
router.delete('/:id', authenticate, authorize(['admin']), [
    param('id').isInt({ min: 1 }).withMessage('User ID must be a positive integer')
], (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const userId = parseInt(req.params.id);
    const userIndex = users.findIndex(u => u.id === userId);

    if (userIndex === -1) {
        return res.status(404).json({
            error: 'Not Found',
            message: `User with ID ${userId} not found`
        });
    }

    // Prevent deleting self
    if (req.user.id === userId) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'Cannot delete your own account'
        });
    }

    // Soft delete (mark as inactive)
    users[userIndex].active = false;
    users[userIndex].deletedAt = new Date().toISOString();

    res.json({
        success: true,
        message: 'User deactivated successfully'
    });
});

module.exports = router;