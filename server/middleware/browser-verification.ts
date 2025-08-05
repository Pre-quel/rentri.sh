import { Request, Response, NextFunction } from "express";
import crypto from "crypto";

// Store active challenge tokens (in production, use Redis or similar)
const challengeTokens = new Map<string, { timestamp: number; verified: boolean }>();

// Clean up old tokens every 5 minutes
setInterval(() => {
  const now = Date.now();
  Array.from(challengeTokens.entries()).forEach(([token, data]) => {
    if (now - data.timestamp > 300000) { // 5 minutes
      challengeTokens.delete(token);
    }
  });
}, 300000);

// Generate a challenge token for browser verification
export function generateChallengeToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  challengeTokens.set(token, {
    timestamp: Date.now(),
    verified: false
  });
  return token;
}

// Verify a challenge token
export function verifyChallengeToken(token: string): boolean {
  const challenge = challengeTokens.get(token);
  if (!challenge) return false;
  
  // Token must be used within 60 seconds
  if (Date.now() - challenge.timestamp > 60000) {
    challengeTokens.delete(token);
    return false;
  }
  
  // Mark as verified
  challenge.verified = true;
  return true;
}

// Middleware to require browser verification for paste content
export function requireBrowserVerification(req: Request, res: Response, next: NextFunction) {
  // Only apply to paste content requests
  const isPasteRequest = req.path.includes('/api/pastes/') && req.method === 'GET';
  
  if (!isPasteRequest) {
    return next();
  }
  
  // Check if request has a valid verification token
  const verificationToken = req.headers['x-browser-token'] as string;
  
  if (verificationToken) {
    const challenge = challengeTokens.get(verificationToken);
    if (challenge && challenge.verified) {
      // Valid token, allow access
      return next();
    }
  }
  
  // No valid token, return a challenge response
  const challengeToken = generateChallengeToken();
  
  res.status(403).json({
    error: 'Browser verification required',
    challenge: {
      token: challengeToken,
      message: 'Please complete browser verification to access this content'
    }
  });
}

// Endpoint to verify browser challenge
export function handleBrowserChallenge(req: Request, res: Response) {
  const { token, proof } = req.body;
  
  if (!token || !proof) {
    return res.status(400).json({ error: 'Missing token or proof' });
  }
  
  // Simple proof of work: client must compute sha256(token + nonce) starting with "0000"
  const isValidProof = proof.startsWith('0000') && 
    crypto.createHash('sha256').update(token + proof.slice(4)).digest('hex').startsWith('0000');
  
  if (!isValidProof) {
    return res.status(400).json({ error: 'Invalid proof of work' });
  }
  
  // Verify the token
  if (verifyChallengeToken(token)) {
    res.json({ 
      success: true,
      message: 'Browser verified successfully'
    });
  } else {
    res.status(400).json({ error: 'Invalid or expired token' });
  }
}