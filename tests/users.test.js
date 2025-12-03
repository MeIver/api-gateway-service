/**
 * User Management Tests
 */

const request = require('supertest');
const app = require('../src/app');

describe('User Management API', () => {
    let adminToken;
    let userToken;

    beforeAll(async() => {
        // Get admin token
        const adminResponse = await request(app)
            .post('/api/auth/login')
            .send({
                username: 'admin',
                password: 'password'
            });
        adminToken = adminResponse.body.token;

        // Get user token
        const userResponse = await request(app)
            .post('/api/auth/login')
            .send({
                username: 'user1',
                password: 'password'
            });
        userToken = userResponse.body.token;
    });

    describe('GET /api/users', () => {
        it('should get all users as admin', async() => {
            const response = await request(app)
                .get('/api/users')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toBeInstanceOf(Array);
            expect(response.body.pagination).toBeDefined();
        });

        it('should filter users by active status', async() => {
            const response = await request(app)
                .get('/api/users?active=true')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(200);

            // All returned users should be active
            if (response.body.data.length > 0) {
                response.body.data.forEach(user => {
                    expect(user.active).toBe(true);
                });
            }
        });

        it('should paginate users', async() => {
            const response = await request(app)
                .get('/api/users?page=1&limit=2')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(200);
            expect(response.body.data.length).toBeLessThanOrEqual(2);
            expect(response.body.pagination.page).toBe(1);
            expect(response.body.pagination.limit).toBe(2);
        });

        it('should fail for non-admin users', async() => {
            const response = await request(app)
                .get('/api/users')
                .set('Authorization', `Bearer ${userToken}`);

            expect(response.status).toBe(403);
            expect(response.body.error).toBe('Forbidden');
        });

        it('should fail without authentication', async() => {
            const response = await request(app)
                .get('/api/users');

            expect(response.status).toBe(401);
            expect(response.body.error).toBe('Unauthorized');
        });
    });

    describe('GET /api/users/:id', () => {
        it('should get user by ID as admin', async() => {
            const response = await request(app)
                .get('/api/users/1')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.id).toBe(1);
            expect(response.body.data.password).toBeUndefined();
        });

        it('should get own profile as regular user', async() => {
            // Assuming user1 has ID 2
            const response = await request(app)
                .get('/api/users/2')
                .set('Authorization', `Bearer ${userToken}`);

            expect(response.status).toBe(200);
            expect(response.body.data.id).toBe(2);
        });

        it('should fail when user tries to get other user profile', async() => {
            // user1 (ID 2) tries to get admin profile (ID 1)
            const response = await request(app)
                .get('/api/users/1')
                .set('Authorization', `Bearer ${userToken}`);

            expect(response.status).toBe(403);
            expect(response.body.error).toBe('Forbidden');
        });

        it('should fail with invalid user ID', async() => {
            const response = await request(app)
                .get('/api/users/invalid')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(400);
            expect(response.body.errors).toBeDefined();
        });

        it('should return 404 for non-existent user', async() => {
            const response = await request(app)
                .get('/api/users/999')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Not Found');
        });
    });

    describe('PUT /api/users/:id', () => {
        it('should update user as admin', async() => {
            const updates = {
                email: 'updated@example.com',
                active: false
            };

            const response = await request(app)
                .put('/api/users/2')
                .set('Authorization', `Bearer ${adminToken}`)
                .send(updates);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.email).toBe(updates.email);
            expect(response.body.data.active).toBe(updates.active);
        });

        it('should update own profile as regular user', async() => {
            const updates = {
                email: 'user1_updated@example.com'
            };

            const response = await request(app)
                .put('/api/users/2')
                .set('Authorization', `Bearer ${userToken}`)
                .send(updates);

            expect(response.status).toBe(200);
            expect(response.body.data.email).toBe(updates.email);
        });

        it('should not allow regular user to update other users', async() => {
            const updates = {
                email: 'hacked@example.com'
            };

            const response = await request(app)
                .put('/api/users/1') // Trying to update admin (ID 1)
                .set('Authorization', `Bearer ${userToken}`)
                .send(updates);

            expect(response.status).toBe(403);
        });

        it('should not allow regular user to change role', async() => {
            const updates = {
                role: 'admin' // Trying to escalate privileges
            };

            const response = await request(app)
                .put('/api/users/2')
                .set('Authorization', `Bearer ${userToken}`)
                .send(updates);

            // Should not change role
            expect(response.body.data.role).not.toBe('admin');
        });

        it('should allow admin to change role', async() => {
            const updates = {
                role: 'moderator'
            };

            const response = await request(app)
                .put('/api/users/2')
                .set('Authorization', `Bearer ${adminToken}`)
                .send(updates);

            expect(response.body.data.role).toBe('moderator');
        });
    });

    describe('DELETE /api/users/:id', () => {
        it('should deactivate user as admin', async() => {
            const response = await request(app)
                .delete('/api/users/3')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.message).toContain('deactivated');
        });

        it('should not allow admin to delete themselves', async() => {
            const response = await request(app)
                .delete('/api/users/1') // Admin trying to delete themselves
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Bad Request');
        });

        it('should not allow regular user to delete users', async() => {
            const response = await request(app)
                .delete('/api/users/1')
                .set('Authorization', `Bearer ${userToken}`);

            expect(response.status).toBe(403);
        });

        it('should fail without authentication', async() => {
            const response = await request(app)
                .delete('/api/users/1');

            expect(response.status).toBe(401);
        });
    });

    describe('Validation', () => {
        it('should validate pagination parameters', async() => {
            const response = await request(app)
                .get('/api/users?page=0&limit=200')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(response.status).toBe(400);
            expect(response.body.errors).toBeDefined();
        });
    });
});