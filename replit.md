# Slug.ss / Rentri.sh - MDX Paste Bin Application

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
- **XSS Protection**: DOMPurify HTML sanitization with strict CSP headers
- **Timing Attack Protection**: Crypto.timingSafeEqual() for edit code verification
- **Rate Limiting**: Global (100/15min) and creation (10/5min) limits with speed limiting
- **Input Validation**: Enhanced Zod schemas with size limits and regex patterns
- **HTTP Security**: Helmet.js with comprehensive security headers
- **Information Security**: No sensitive data exposure, removed dangerous endpoints
- **Crawler Protection**: robots.txt and meta tags preventing indexing
- **Content Security**: Secure iframe handling (HTTPS-only) and CSS injection prevention
- Edit codes protect paste modifications with timing-safe comparison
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

### Security Dependencies
- **dompurify**: HTML sanitization to prevent XSS attacks
- **helmet**: HTTP security headers middleware
- **express-rate-limit**: Rate limiting middleware for brute force protection
- **express-slow-down**: Speed limiting for progressive delays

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

### Security Updates
- **January 2, 2025**: Major security upgrade - Comprehensive security audit and fixes ✅ COMPLETED
  - Fixed critical XSS vulnerability with secure content handling
  - Removed information disclosure endpoint that exposed all pastes
  - Implemented timing-safe comparison for edit codes
  - Added rate limiting and security headers
  - Enhanced input validation with strict Zod schemas
  - Added crawler protection with robots.txt
  - Implemented secure iframe handling (HTTPS-only)
  - **Status:** All security vulnerabilities resolved, application fully functional

### Build Issues
- **July 5, 2025**: Build timeout investigation and fix ✅ RESOLVED
  - Root cause: Vite was processing all 1300+ lucide-react icon files despite only 30 being used
  - Solution implemented:
    1. Created custom icons barrel file (`client/src/lib/icons.ts`) with only used icons
    2. Updated all imports to use `@/lib/icons` instead of direct `lucide-react` imports
    3. Downgraded lucide-react from v0.453.0 to v0.292.0 for better compatibility
  - Results:
    - Build time: Reduced from timeout (180+ seconds) to 9.52 seconds
    - Module count: Reduced from 2163 to 1944
    - **Status:** Build optimization complete and working

### Bug Fixes
- **January 12, 2025**: Fixed critical security and UX issues with encrypted paste editing
  - Fixed: Edit code verification now happens before allowing decryption (prevents unauthorized decryption attempts)
  - Fixed: Password now correctly included in redirect URL after updating encrypted pastes
  - **Status:** Security vulnerability patched, edit flow working correctly

- **January 12, 2025**: Improved encryption password UX
  - Fixed: Password field was hidden in advanced options, confusing users about where to set/find passwords
  - Added: Password field now shows immediately when encryption is selected
  - Added: Generate button to create secure passwords before submitting
  - Changed: Password field to visible text so users can see what they're typing
  - Added: Clear status messages about password usage
  - **Status:** Encryption flow is now more intuitive and user-friendly

- **January 13, 2025**: Enhanced mobile ergonomics throughout the application
  - Improved: All interactive elements now have minimum 44px height for better touch targets
  - Updated: Form layouts use responsive flex columns on mobile, rows on desktop
  - Enhanced: Increased font sizes on mobile (base text on mobile, smaller on desktop)
  - Added: Better spacing and padding for mobile touch interactions
  - Modified: Copy buttons now show text labels for clarity
  - Improved: Password fields and input areas are more accessible on mobile devices
  - Updated components: home page forms, decrypt dialog, editor textarea, edit page auth
  - **Status:** UI is now significantly more mobile-friendly and touch-optimized

- **July 6, 2025**: Fixed markdown list parsing issues
  - Fixed: Unordered lists with italic text now parse correctly
  - Fixed: Ordered lists not incrementing (showing all as "1.")
  - Fixed: Manually numbered lists now preserve the actual numbers typed
  - Solution: Reordered markdown processing to handle lists before text formatting
  - Added inline markdown formatting support within list items
  - Captured actual list numbers and applied them using HTML value attribute
  - **Status:** List formatting and numbering working correctly

- **July 7, 2025**: Fixed HTML interpretation in code blocks
  - Fixed: HTML tags inside code blocks were being rendered instead of displayed as plain text
  - Solution: Rewrote code block handling to separate content from structure
  - Code content is now stored separately with unique IDs and inserted using textContent after HTML rendering
  - This prevents any HTML/markdown interpretation inside code blocks
  - **Status:** Code blocks now correctly display HTML tags as plain text

- **July 10, 2025**: Fixed markdown security and list rendering issues
  - Fixed: Ordered and unordered lists were disappearing after DOMPurify sanitization
  - Root cause: Lists were being wrapped in `<p>` tags, which caused DOMPurify to remove them (block elements not allowed in paragraphs)
  - Solutions implemented:
    1. Strengthened code block regex: `/```([a-zA-Z0-9+#-]*)[ \t]*\n([\s\S]*?)```/`
    2. Added negative lookbehind to inline code regex to avoid triple backtick conflicts
    3. Fixed escape placeholders to preserve backslashes for escaped characters
    4. Added DOMPurify sanitization as final step for XSS protection
    5. Implemented intelligent paragraph wrapper that skips block-level elements
  - **Status:** Lists, tables, and other block elements now render correctly while maintaining security

- **July 14, 2025**: Fixed ordered list numbering display issue
  - Fixed: All ordered list items were displaying as "1." instead of incrementing (1., 2., 3., etc.)
  - Root cause: CSS was using custom counters that weren't displaying properly
  - Solution: Simplified CSS to use browser's default list numbering (`list-decimal`) instead of custom counters
  - Removed complex counter-reset/counter-increment logic and ::before pseudo-elements
  - **Status:** Ordered lists now properly auto-increment with native browser numbering

### Feature Updates
- **July 10, 2025**: Dynamic domain name display
  - Updated all hardcoded "Rentri.sh" references to dynamically display the current domain name
  - Modified files: header.tsx, home.tsx, paste.tsx
  - Now supports multiple domains (never.fish, pyrazol.am, etc.) with automatic detection
  - Each domain shows its own name in the header and throughout the application
  - **Status:** Multi-domain support fully implemented

### Initial Development
- **June 23, 2025**: Initial setup