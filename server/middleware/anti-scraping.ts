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

// Known proxy/scraper service hostnames and IPs
const BLOCKED_REFERRERS = [
  'jina.ai',
  'r.jina.ai',
  'scrapingbee.com',
  'scrapingant.com',
  'scraperapi.com',
  'smartproxy.com',
  'brightdata.com',
  'oxylabs.io',
  'webscrapingapi.com',
  'zenrows.com',
  'scrapestack.com',
  'proxycrawl.com',
  'scrapeowl.com'
];

// Common cloud provider IP patterns (simplified - in production you'd use IP range checks)
const SUSPICIOUS_HEADERS = {
  'x-forwarded-for': [
    'jina',
    'scraper',
    'proxy',
    'vpn'
  ],
  'via': [
    'proxy',
    'cloudflare',
    'amazonaws',
    'googleusercontent'
  ]
};

// Block paste content access for web scrapers
export function blockScrapers(req: Request, res: Response, next: NextFunction) {
  const userAgent = req.get('user-agent')?.toLowerCase() || '';
  const referrer = req.get('referer')?.toLowerCase() || req.get('referrer')?.toLowerCase() || '';
  const origin = req.get('origin')?.toLowerCase() || '';
  const xForwardedFor = req.get('x-forwarded-for')?.toLowerCase() || '';
  const via = req.get('via')?.toLowerCase() || '';
  
  // Check if the request is for paste content
  const isPasteRequest = req.path.includes('/api/pastes/') && req.method === 'GET';
  
  if (isPasteRequest) {
    // Check against blocked user agents
    const isBlockedUA = BLOCKED_USER_AGENTS.some(blocked => userAgent.includes(blocked));
    
    if (isBlockedUA) {
      console.log(`Blocked scraper access from user-agent: ${userAgent}`);
      return res.status(403).json({
        error: 'Access denied',
        message: 'Automated access to paste content is not permitted. Please use a regular web browser.'
      });
    }
    
    // Check for blocked referrers (proxy services)
    const isBlockedReferrer = BLOCKED_REFERRERS.some(blocked => 
      referrer.includes(blocked) || origin.includes(blocked)
    );
    
    if (isBlockedReferrer) {
      console.log(`Blocked proxy service access from referrer: ${referrer} origin: ${origin}`);
      return res.status(403).json({
        error: 'Access denied',
        message: 'Access through proxy services is not permitted. Please visit the paste directly.'
      });
    }
    
    // Check for suspicious proxy headers
    const hasSuspiciousHeaders = 
      SUSPICIOUS_HEADERS['x-forwarded-for'].some(pattern => xForwardedFor.includes(pattern)) ||
      SUSPICIOUS_HEADERS['via'].some(pattern => via.includes(pattern));
      
    if (hasSuspiciousHeaders) {
      console.log(`Blocked suspicious proxy headers - x-forwarded-for: ${xForwardedFor}, via: ${via}`);
      return res.status(403).json({
        error: 'Access denied',
        message: 'Proxy access detected and blocked.'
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
    
    // Check for direct API access without proper referrer (when not from same origin)
    const host = req.get('host') || '';
    const isDirectAPIAccess = !referrer || 
      (!referrer.includes(host) && !origin.includes(host) && !req.headers.accept?.includes('text/html'));
    
    if (isDirectAPIAccess && !req.headers['sec-fetch-site']) {
      console.log(`Blocked direct API access without referrer from: ${req.ip}`);
      return res.status(403).json({
        error: 'Access denied',
        message: 'Direct API access is not permitted. Please use the web interface.'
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