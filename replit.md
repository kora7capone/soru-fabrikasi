# Replit.md

## Overview

This is an AI-powered educational question generator for Turkish high school students (grades 9-12). The application uses Google's Gemini AI to generate exam-style multiple choice questions based on selected subject, grade level, and topic. It follows the Turkish MEB (Ministry of National Education) curriculum, automatically selecting the Maarif Model curriculum for grades 9-10 and the Standard National curriculum for grades 11-12. The interface is entirely in Turkish.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state
- **Styling**: Tailwind CSS with shadcn/ui component library (New York style)
- **Animations**: Framer Motion for smooth transitions
- **Forms**: React Hook Form with Zod validation
- **Markdown Rendering**: react-markdown for displaying AI-generated content

The frontend is built as a single-page application with a clean, educational design using custom fonts (Outfit for headings, Plus Jakarta Sans for body text).

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Build**: ESBuild for production bundling, Vite for development
- **API Pattern**: RESTful endpoints defined in shared route schemas

The server follows a clean separation pattern:
- `server/routes.ts` - API endpoint definitions
- `server/storage.ts` - Database access layer abstraction
- `server/db.ts` - Drizzle ORM database connection
- `shared/routes.ts` - Shared API contract with Zod schemas
- `shared/schema.ts` - Database schemas and validation types

### AI Integration
- Uses Google Gemini AI via Replit's AI Integrations service
- Primary model: `gemini-2.5-flash` for text generation
- Supports image generation with `gemini-2.5-flash-image` model
- Includes reusable integration modules for chat, image generation, and batch processing

### Data Validation
- Zod schemas are shared between frontend and backend
- Input validation happens on both client (form validation) and server (request parsing)
- Type-safe API contracts through shared route definitions

### Development vs Production
- Development: Vite dev server with HMR, runtime error overlay
- Production: Static file serving from built dist folder

## External Dependencies

### Database
- **PostgreSQL** via Drizzle ORM
- Connection managed through `DATABASE_URL` environment variable
- Schema defined in `shared/schema.ts`
- Migrations stored in `/migrations` directory

### AI Services
- **Google Gemini AI** through Replit AI Integrations
- Environment variables required:
  - `AI_INTEGRATIONS_GEMINI_API_KEY`
  - `AI_INTEGRATIONS_GEMINI_BASE_URL`

### UI Component Library
- **shadcn/ui** with Radix UI primitives
- Components located in `client/src/components/ui/`
- Configuration in `components.json`

### Key NPM Packages
- `@google/genai` - Gemini AI SDK
- `drizzle-orm` / `drizzle-zod` - Database ORM and validation
- `@tanstack/react-query` - Server state management
- `react-hook-form` / `@hookform/resolvers` - Form handling
- `framer-motion` - Animations
- `react-markdown` - Markdown rendering