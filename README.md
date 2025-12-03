# API Gateway Service

A high-performance API gateway service for microservices architecture.

## Features
- Request routing and load balancing
- Authentication and authorization
- Rate limiting and throttling
- Request/response transformation
- Circuit breaker pattern

## Installation
npm install

## Usage
# Development mode
npm run dev

# Production mode
npm start

## Configuration
Environment variables:
- PORT: Server port (default: 3000)
- REDIS_URL: Redis connection URL
- JWT_SECRET: JWT signing secret

## API Documentation
See docs/api_spec.md for detailed API documentation.

**package.json 内容：**
```json
{
  "name": "api-gateway-service",
  "version": "1.0.0",
  "description": "API Gateway for microservices architecture",
  "main": "src/app.js",
  "scripts": {
    "start": "node src/app.js",
    "dev": "nodemon src/app.js",
    "test": "jest",
    "lint": "eslint src/",
    "format": "prettier --write src/"
  },
  "dependencies": {
    "express": "^4.18.2",
    "jsonwebtoken": "^9.0.0",
    "redis": "^4.6.7",
    "express-rate-limit": "^6.10.0",
    "helmet": "^7.0.0",
    "cors": "^2.8.5",
    "express-validator": "^7.0.1"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "supertest": "^6.3.3",
    "nodemon": "^3.0.1",
    "eslint": "^8.56.0",
    "prettier": "^3.1.0"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}