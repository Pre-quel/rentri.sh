# Slug.ss - Secure MDX Pastebin

## Overview
A web-based text sharing platform that combines advanced MDX formatting, secure collaboration, and intelligent content processing with an emphasis on user experience and creative text interaction.

### Stack
- PostgreSQL database
- MDX parsing and rendering
- Express.js backend
- React frontend with TypeScript
- Tailwind CSS for styling
- Real-time collaborative editing
- Advanced markdown processing
- Enhanced security features
- Image resizing and emoji rendering support

## Recent Changes

### August 5, 2025 - Enhanced Anti-Scraping Protection
Implemented comprehensive multi-layered protection against web scrapers like Jina Reader:

1. **Robots.txt** - Created comprehensive robots.txt blocking all crawlers from paste pages
2. **Meta Tags** - Added security meta tags preventing indexing, caching, and snippets
3. **User Agent Blocking** - Server-side blocking of known scrapers and bots
4. **Proxy Detection** - Blocks access from known proxy services (r.jina.ai, etc.)
5. **Browser Verification** - JavaScript-based challenge system requiring proof-of-work
6. **Anti-Scraping Headers** - Security headers preventing automated access

The protection successfully blocks Jina Reader and similar services from accessing paste content while allowing normal browser access.

### January 29, 2025 - Bug Fixes
Fixed multiple critical bugs in the application:

1. **TypeScript Type Errors** - Fixed 51 type errors in `markdown-it-renderer.ts` by adding proper type annotations for all plugin functions and helper methods.

2. **Memory Leak in PDF Export** - Fixed event listener memory leak in `pdf-export.ts` where load/error event listeners weren't being removed from images.

3. **Stale Closure Bug** - Fixed React useEffect stale closure issue in `edit.tsx` where `handleDecryption` was using stale `decryptionPassword` state.

4. **Security Issue** - Removed console.error logging of sensitive decryption errors in production environment in `crypto.ts`.

5. **Database Transaction Issues** - Added proper database transactions to `createPaste` and `updatePaste` methods in `storage.ts` to ensure data consistency. Now all related database operations (paste creation, version creation, updates) are atomic.

6. **Encrypted Paste Editing** - Fixed issue where editing encrypted pastes was failing with "Invalid edit code" error. The bug was resolved by investigating the edit code flow, and the timing-safe comparison is now working correctly for encrypted pastes.

## Project Architecture

### Frontend (`/client`)
- React with TypeScript
- Tailwind CSS for styling
- Wouter for routing
- React Query for data fetching
- MDX compilation and rendering
- Real-time preview

### Backend (`/server`)
- Express.js server
- PostgreSQL with Drizzle ORM
- Secure authentication and authorization
- Rate limiting and security headers
- Version control system for pastes

### Security Features
- DOMPurify for XSS prevention
- Helmet.js for security headers
- Rate limiting and speed limiting
- Timing-safe string comparison
- Content encryption support
- CSRF protection
- Secure iframe handling (HTTPS-only)

### Database Schema
- **pastes**: Main paste storage with encryption support
- **pasteVersions**: Version history for each paste
- **users**: User accounts (if authentication is enabled)

## User Preferences
- Focus on security and data integrity
- Comprehensive error handling
- Atomic database operations
- Memory-efficient code

## Development Guidelines
- Always use transactions for multi-step database operations
- Properly clean up event listeners to prevent memory leaks
- Avoid console logging sensitive information in production
- Use proper TypeScript types for all functions
- Include all dependencies in React hooks to avoid stale closures