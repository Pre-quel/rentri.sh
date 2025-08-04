import { Request, Response, NextFunction } from "express";

// List of known web scrapers and bots to block
const BLOCKED_USER_AGENTS = [
  // Jina Reader and variants
  'jina',
  'r.jina.ai',
  'jinaai',
  'jina reader',
  'mozilla/5.0 (compatible; jinareader',
  
  // Common web scrapers
  'ahrefsbot',
  'semrushbot',
  'dotbot',
  'mj12bot',
  'blexbot',
  'yandexbot',
  'seznambot',
  'exabot',
  'facebookexternalhit',
  'twitterbot',
  'linkedinbot',
  'whatsapp',
  'slackbot',
  'telegrambot',
  'discordbot',
  
  // Generic scraper patterns
  'scraper',
  'crawler',
  'spider',
  'bot/',
  'wget',
  'curl',
  'python-requests',
  'go-http-client',
  'java/',
  'perl/',
  'ruby/',
  'mechanize',
  'scrapy',
  'headless',
  'phantomjs',
  'nightmare',
  'puppeteer'
];

// Block paste content access for web scrapers
export function blockScrapers(req: Request, res: Response, next: NextFunction) {
  const userAgent = req.get('user-agent')?.toLowerCase() || '';
  
  // Check if the request is for paste content
  const isPasteRequest = req.path.includes('/api/pastes/') && req.method === 'GET';
  
  if (isPasteRequest) {
    // Check against blocked user agents
    const isBlocked = BLOCKED_USER_AGENTS.some(blocked => userAgent.includes(blocked));
    
    if (isBlocked) {
      console.log(`Blocked scraper access from user-agent: ${userAgent}`);
      return res.status(403).json({
        error: 'Access denied',
        message: 'Automated access to paste content is not permitted. Please use a regular web browser.'
      });
    }
    
    // Additional checks for suspicious patterns
    if (!userAgent || userAgent.length < 10) {
      console.log(`Blocked suspicious request with invalid user-agent: ${userAgent}`);
      return res.status(403).json({
        error: 'Access denied',
        message: 'Valid user agent required'
      });
    }
  }
  
  next();
}

// Add anti-scraping headers
export function antiScrapingHeaders(req: Request, res: Response, next: NextFunction) {
  // Set headers to discourage scraping
  res.set({
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
    'Surrogate-Control': 'no-store'
  });
  
  next();
}