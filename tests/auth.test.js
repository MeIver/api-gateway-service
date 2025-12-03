/**
 * Authentication Tests
 */

const request = require('supertest');
const app = require('../src/app');

describe('Authentication API', () => {
    describe('POST /api/auth/login', () => {
        it('should login with valid credentials', async() => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    username: 'admin',
                    password: 'password'
                });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.token).toBeDefined();
            expect(response.body.user).toBeDefined();
            expect(response.body.user.username).toBe('admin');
        });

        it('should fail with invalid credentials', async() => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    username: 'admin',
                    password: 'wrongpassword'
                });

            expect(response.status).toBe(401);
            expect(response.body.error).toBe('Authentication Failed');
            expect(response.body.message).toBe('Invalid username or password');
        });

        it('should fail with missing credentials', async() => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    username: ''
                });

            expect(response.status).toBe(400);
            expect(response.body.errors).toBeDefined();
        });
    });

    describe('POST /api/auth/register', () => {
        it('should register a new user', async() => {
            const newUser = {
                username: 'newuser',
                email: 'newuser@example.com',
                password: 'securepassword123'
            };

            const response = await request(app)
                .post('/api/auth/register')
                .send(newUser);

            expect(response.status).toBe(201);
            expect(response.body.success).toBe(true);
            expect(response.body.token).toBeDefined();
            expect(response.body.user.username).toBe(newUser.username);
            expect(response.body.user.email).toBe(newUser.email);
        });

        it('should fail with existing username', async() => {
            const existingUser = {
                username: 'admin', // Already exists
                email: 'another@example.com',
                password: 'password123'
            };

            const response = await request(app)
                .post('/api/auth/register')
                .send(existingUser);

            expect(response.status).toBe(409);
            expect(response.body.error).toBe('User Exists');
            expect(response.body.message).toBe('Username already taken');
        });

        it('should fail with weak password', async() => {
            const weakUser = {
                username: 'weakuser',
                email: 'weak@example.com',
                password: '123' // Too short
            };

            const response = await request(app)
                .post('/api/auth/register')
                .send(weakUser);

            expect(response.status).toBe(400);
            expect(response.body.errors).toBeDefined();
        });
    });

    describe('POST /api/auth/refresh', () => {
        it('should refresh valid token', async() => {
            // First, login to get a token
            const loginResponse = await request(app)
                .post('/api/auth/login')
                .send({
                    username: 'admin',
                    password: 'password'
                });

            const token = loginResponse.body.token;

            const response = await request(app)
                .post('/api/auth/refresh')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.token).toBeDefined();
            expect(response.body.token).not.toBe(token); // Should be new token
        });

        it('should fail without token', async() => {
            const response = await request(app)
                .post('/api/auth/refresh');

            expect(response.status).toBe(401);
            expect(response.body.error).toBe('Unauthorized');
        });

        it('should fail with invalid token', async() => {
            const response = await request(app)
                .post('/api/auth/refresh')
                .set('Authorization', 'Bearer invalid_token');

            expect(response.status).toBe(401);
            expect(response.body.error).toBe('Invalid Token');
        });
    });

    describe('GET /api/auth/me', () => {
        it('should get user profile with valid token', async() => {
            const loginResponse = await request(app)
                .post('/api/auth/login')
                .send({
                    username: 'admin',
                    password: 'password'
                });

            const token = loginResponse.body.token;

            const response = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.user).toBeDefined();
            expect(response.body.user.username).toBe('admin');
            expect(response.body.user.password).toBeUndefined(); // Password should not be exposed
        });

        it('should fail without token', async() => {
            const response = await request(app)
                .get('/api/auth/me');

            expect(response.status).toBe(401);
            expect(response.body.error).toBe('Unauthorized');
        });

        it('should fail with expired token', async() => {
            // This test would require a pre-generated expired token
            const expiredToken = 'expired_token_here';

            const response = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${expiredToken}`);

            expect(response.status).toBe(401);
        });
    });

    describe('Rate Limiting', () => {
        it('should limit login attempts', async() => {
            // Make multiple failed login attempts
            const attempts = 6; // More than the 5 allowed

            for (let i = 0; i < attempts; i++) {
                const response = await request(app)
                    .post('/api/auth/login')
                    .send({
                        username: 'admin',
                        password: 'wrongpassword'
                    });

                if (i < 5) {
                    expect(response.status).toBe(401); // First 5 should fail normally
                } else {
                    expect(response.status).toBe(429); // 6th should be rate limited
                    expect(response.body.message).toContain('Too many');
                }
            }
        });
    });
});