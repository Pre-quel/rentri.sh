# MDX Text Sharing Platform

## Overview
A web-based text sharing platform that combines advanced MDX formatting, secure collaboration, and intelligent content processing with an emphasis on user experience and creative text interaction.

### Tech Stack
- **Frontend**: React + TypeScript with Vite
- **Backend**: Express.js
- **Database**: PostgreSQL
- **Styling**: Tailwind CSS
- **Markdown**: Currently migrating from custom parser to markdown-it
- **Security**: DOMPurify for XSS prevention

## Recent Changes

### January 20, 2025 - Markdown-it Migration
- Implemented new markdown-it based renderer as replacement for legacy custom parser
- Created feature flag system for incremental rollout (USE_MARKDOWN_IT)
- Added test page at `/markdown-test` for side-by-side comparison
- All custom features preserved:
  - Code blocks with syntax highlighting and line numbers
  - Custom syntax: spoilers (!>text<), underline (!~text~!), colors (%red%text%%)
  - Citations with popover functionality
  - Alignment arrows (-> text <-, -> text ->)
  - Admonitions (!!! note)
  - Table of Contents generation
  - Comment stripping ([//]: # comments)
  - Image attributes and floating

## Project Architecture

### Markdown Processing
- **Legacy**: Custom regex-based parser in `convertMarkdownToHTML()` (600+ lines)
- **New**: markdown-it with custom plugins in `markdown-it-renderer.ts`
- **Toggle**: Can switch implementations via:
  - Environment variable: `VITE_USE_MARKDOWN_IT=true`
  - LocalStorage: `localStorage.setItem('USE_MARKDOWN_IT', 'true')`

### Key Files
- `/client/src/lib/mdx.ts` - Main markdown compilation interface
- `/client/src/lib/markdown-it-renderer.ts` - New markdown-it implementation
- `/client/src/pages/markdown-test.tsx` - Test page for comparing implementations
- `/client/src/lib/sanitizer.ts` - HTML sanitization layer

### Custom Plugins Created
1. `arrowAlignPlugin` - Text alignment with arrows
2. `floatClearPlugin` - Clear floats with !;
3. `citationPlugin` - Citation references and markers
4. `percentColorShim` - Legacy color syntax support
5. `legacySpoilerPlugin` - Legacy spoiler syntax
6. `legacyUnderlinePlugin` - Legacy underline syntax
7. `commentRemovalPlugin` - Remove markdown comments
8. `customBlockquoteClass` - Add custom CSS class to blockquotes

## User Preferences
- Maintain backward compatibility with existing markdown syntax
- Prioritize performance and security
- Keep implementation modular for easy maintenance

## Development Guidelines
- Test both markdown implementations before deployment
- Ensure all custom syntax is properly documented
- Maintain comprehensive sanitization for security
- Use feature flags for gradual rollout of new features

## Next Steps
1. Complete testing of markdown-it implementation
2. Add performance benchmarks
3. Implement gradual rollout strategy
4. Eventually remove legacy parser once stable