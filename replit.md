# TeamFlow - Project Management Application

## Overview

TeamFlow is a full-stack project management application that enables teams to collaborate, organize tasks, and deliver projects on time. The application provides workspace organization, task management with Kanban-style boards, real-time collaboration via WebSockets, and role-based access control.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript, using Vite as the build tool
- **Routing**: Wouter for client-side routing (lightweight alternative to React Router)
- **State Management**: TanStack React Query for server state management and caching
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS custom properties for theming (light/dark mode support)
- **Form Handling**: React Hook Form with Zod validation via @hookform/resolvers

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ESM modules
- **API Design**: RESTful API endpoints under `/api/*` prefix
- **Real-time**: WebSocket server (ws library) for live updates and collaboration
- **Authentication**: Replit Auth integration using OpenID Connect (OIDC) with Passport.js
- **Session Management**: Express-session with PostgreSQL session store (connect-pg-simple)

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-kit for migrations
- **Schema Location**: `shared/schema.ts` contains all database table definitions
- **Key Entities**: Organizations, Projects, Tasks, Comments, Users, Organization Members, Invites

### Authentication & Authorization
- **Auth Provider**: Replit Auth (OIDC-based)
- **Session Storage**: PostgreSQL-backed sessions via connect-pg-simple
- **Role System**: Three roles - admin, member, guest - defined via PostgreSQL enum
- **User Management**: Automatic user upsert on authentication

### Project Structure
```
├── client/           # React frontend application
│   └── src/
│       ├── components/   # UI components including shadcn/ui
│       ├── hooks/        # Custom React hooks
│       ├── lib/          # Utilities and query client
│       └── pages/        # Route page components
├── server/           # Express backend
│   ├── replit_integrations/  # Replit Auth setup
│   ├── routes.ts     # API route definitions
│   ├── storage.ts    # Database operations
│   └── db.ts         # Database connection
├── shared/           # Shared code between client/server
│   ├── schema.ts     # Drizzle database schema
│   └── models/       # Shared type definitions
└── migrations/       # Drizzle database migrations
```

### Build System
- **Development**: Vite dev server with HMR proxied through Express
- **Production Build**: Vite for frontend, esbuild for backend bundling
- **Output**: `dist/` directory with `public/` for static assets and `index.cjs` for server

## External Dependencies

### Database
- PostgreSQL database (required, connection via `DATABASE_URL` environment variable)
- Drizzle ORM for type-safe database operations
- connect-pg-simple for session storage

### Authentication
- Replit Auth (OIDC provider at `https://replit.com/oidc`)
- Requires `REPL_ID` and `SESSION_SECRET` environment variables

### Real-time Communication
- WebSocket server on `/ws` endpoint for organization-scoped live updates
- Broadcasts events for tasks, projects, comments, and member changes
- **Secure Authentication**: WebSocket connections are authenticated using the same express-session + passport middleware as REST endpoints
- **Authorization**: Organization membership is verified server-side before allowing subscriptions
- Frontend hook (`use-websocket.ts`) handles real-time cache invalidation

### Security Features
- **Invite Email Validation**: Invite acceptance validates that the authenticated user's email matches the invite email
- **Role-Based Authorization**: Admin/Member/Guest permissions enforced on all endpoints
- **Owner Protection**: Organization owners cannot be removed or have their role changed
- **WebSocket Security**: Connections require valid authenticated session and org membership

### UI Framework
- shadcn/ui components (configured via `components.json`)
- Radix UI primitives for accessible component foundations
- Tailwind CSS for styling with custom theme configuration