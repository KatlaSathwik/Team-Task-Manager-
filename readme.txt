Task Management App (Next.js + Prisma + PostgreSQL)
===============================================

Overview
--------
This is a full-stack project and task management platform built with Next.js App Router, Prisma ORM, PostgreSQL, JWT authentication, and role-based access control (ADMIN/MEMBER).

Key Capabilities
----------------
1. Authentication
   - Signup/Login with bcrypt password hashing
   - Forgot password / reset password flow
   - JWT-based auth with middleware route protection

2. RBAC
   - Roles: ADMIN, MEMBER
   - ADMIN can manage members, invites, deadlines, and delete projects/tasks
   - MEMBER can view project and work on assigned tasks

3. Project Management
   - Create project with:
     * Name
     * Description
     * Start Date
     * Deadline
     * Optional invite emails (comma-separated)
   - Update timeline fields
   - Delete project (ADMIN)

4. Task Management
   - Create, update, assign, delete tasks
   - Status flow: TODO, IN_PROGRESS, DONE
   - Search and filters (status, assignee, title)
   - Overdue highlighting and due-date sorting

5. Timeline & Insights
   - Project timeline section:
     * Start date
     * Deadline
     * Remaining days
     * Progress bar based on elapsed duration
     * Overdue indicator
   - Dashboard summaries for task metrics

6. Activity Timeline
   - Logs key project events:
     * Project create/update
     * Task create/update/delete
     * Membership updates
     * Invite creation/acceptance

7. Invitation System
   - Tokenized invites
   - Accept flow at /invite/[token]
   - Email delivery via Resend integration

Important Environment Variables (.env)
--------------------------------------
Required:
  DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DB?schema=public
  JWT_SECRET=your-secret
  JWT_EXPIRES_IN=1d

For invitation email delivery:
  RESEND_API_KEY=...
  RESEND_FROM_EMAIL=verified-sender@yourdomain.com
  NEXT_PUBLIC_APP_URL=http://localhost:3000

If RESEND variables are missing, invite records are still created but delivery is skipped/fails with a returned reason.

Run Locally
-----------
1) npm install
2) npx prisma generate
3) npx prisma migrate dev
4) npm run dev

Build for Production
--------------------
1) npm install
2) npx prisma generate
3) npx prisma migrate deploy
4) npm run build
5) npm start

Main Routes
-----------
Pages:
  /login
  /signup
  /forgot-password
  /reset-password
  /dashboard
  /projects
  /projects/[id]
  /invite/[token]

Core APIs:
  POST /api/auth/signup
  POST /api/auth/login
  POST /api/auth/forgot-password
  POST /api/auth/reset-password
  GET  /api/dashboard
  GET/POST /api/projects
  GET/PATCH/DELETE /api/projects/:id
  GET/POST /api/projects/:id/tasks
  PATCH/DELETE /api/tasks/:id
  GET /api/projects/:id/activity
  POST /api/projects/:id/invite
  GET /api/invitations/:token
  POST /api/invitations/accept

