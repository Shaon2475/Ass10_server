# PixelMart Server

**Purpose:** REST API for PixelMart, a multi-vendor marketplace where creators sell digital products (templates, UI kits, code, graphics, e-books) and buyers purchase and securely download them.

**Live URL:** _add after deploy_ · **Client repo:** _add_ · **Admin login:** _email / password (add for submission)_

## Key features
Server-side search, filters, sorting and pagination (aggregation `$facet`) · seller applications and verification · admin moderation, categories, coupons · Stripe Checkout with signed webhook + verify · verified-purchase reviews · wishlist · update notifications · aggregation dashboards (buyer/seller/admin) · 10% commission earnings · private S3 files with signed URLs · AI product recommendations · MongoDB indexes.

## Structure (modular pattern)
`src/config` · `src/middlewares` · `src/utils` · `src/modules/<feature>/{feature.routes,feature.controller,feature.service}.js`
routes = URL + middleware, controller = request -> service call, service = business logic + MongoDB.

## How Better Auth is verified (Challenge 4)
The client gets a JWT from Better Auth (`jwt` plugin) and sends `Authorization: Bearer <jwt>`. `verifyToken` verifies signature, issuer and audience against Better Auth's JWKS (`/api/auth/jwks`) using `jose`; if absent/expired it falls back to validating the Better Auth session (`/api/auth/get-session`). Role and blocked status are then re-read from MongoDB. Missing/invalid/expired -> 401; blocked or wrong role/owner -> 403. Middleware: `verifyToken, verifyAdmin, verifySeller, verifyBuyer`.

## Payments
Backend creates the Stripe Checkout session and confirms payment two idempotent ways: signed webhook `POST /api/orders/webhook` (completed, expired, async failed) and `/api/orders/verify` on the success page.

## npm packages
express, cors, dotenv, mongodb, stripe, jose, nodemailer, @aws-sdk/client-s3, @aws-sdk/s3-request-presigner

## Run
`cp .env.example .env && npm i && npm run dev` · `npm run seed` · `npm run make-admin you@email.com`
