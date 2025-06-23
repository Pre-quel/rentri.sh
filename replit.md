# Slug.ss - MDX Paste Bin Application

## Overview

This is a full-stack web application built with React, Express, and PostgreSQL that allows users to create, view, and edit MDX (Markdown with JSX) pastes. The application supports both standard markdown content and interactive MDX components, with special handling for embedded iframe content.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Build Tool**: Vite for development and bundling
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query (React Query) for server state management
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **UI Components**: Radix UI primitives with custom shadcn/ui components
- **Theme System**: Light/dark mode support with localStorage persistence

### Backend Architecture
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js for REST API
- **Database**: PostgreSQL with Drizzle ORM
- **Connection**: Neon serverless PostgreSQL client
- **Session Management**: Express sessions with PostgreSQL storage
- **Validation**: Zod schemas for request validation

### Database Schema
The application uses two main tables:
- **pastes**: Stores paste content with fields for id, slug, title, content, editCode, createdAt, updatedAt
- **users**: Basic user management with id, username, password (currently not fully implemented)

## Key Components

### Data Flow
1. **Paste Creation**: Users create pastes through the home page form, which validates input and generates unique slugs
2. **Paste Viewing**: Pastes are accessed via their slug URLs and rendered with MDX compilation
3. **Paste Editing**: Protected by edit codes, users can modify existing pastes
4. **Content Processing**: MDX content is compiled on the client side with special iframe detection

### MDX Processing
- **Compilation**: Client-side MDX compilation with fallback to basic markdown
- **Iframe Detection**: Special handling for single iframe content to display embedded content directly
- **Error Handling**: Graceful error display for compilation failures

### API Endpoints
- `POST /api/pastes` - Create new paste
- `GET /api/pastes/:slug` - Retrieve paste by slug
- `PUT /api/pastes/:slug` - Update existing paste (requires edit code)

### Authentication & Security
- Edit codes protect paste modifications
- Input validation using Zod schemas
- Unique slug generation to prevent conflicts
- SQL injection protection through Drizzle ORM

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL connection for serverless environments
- **drizzle-orm**: Type-safe database operations
- **@tanstack/react-query**: Server state management
- **@radix-ui/\***: Accessible UI primitives
- **@mdx-js/mdx**: MDX compilation and processing
- **wouter**: Lightweight React router
- **zod**: Runtime type validation

### Development Tools
- **Vite**: Build tool and development server
- **TypeScript**: Static type checking
- **Tailwind CSS**: Utility-first CSS framework
- **tsx**: TypeScript execution for Node.js

### Additional Features
- **PDF Export**: html2canvas and jsPDF for exporting pastes to PDF
- **Theme Management**: Custom theme provider with system preference detection
- **Toast Notifications**: User feedback system

## Deployment Strategy

### Development Environment
- Vite development server on port 5000
- Hot module replacement for React components
- TypeScript compilation in watch mode
- Database migrations with Drizzle Kit

### Production Build
- Vite builds client assets to `dist/public`
- esbuild bundles server code to `dist/index.js`
- Static file serving from Express
- PostgreSQL connection via environment variables

### Environment Configuration
- `DATABASE_URL`: PostgreSQL connection string
- `NODE_ENV`: Environment detection
- Replit-specific configurations for deployment

## User Preferences

Preferred communication style: Simple, everyday language.

## Changelog

Changelog:
- June 23, 2025. Initial setup