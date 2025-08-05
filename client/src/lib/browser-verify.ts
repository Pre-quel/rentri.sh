// Browser verification utility to prove we're a real browser, not a scraper

export interface BrowserChallenge {
  token: string;
  message: string;
}

// Compute proof of work for browser verification
async function computeProofOfWork(token: string): Promise<string> {
  let nonce = 0;
  
  while (true) {
    const candidate = nonce.toString();
    const hash = await sha256(token + candidate);
    
    // Check if hash starts with "0000"
    if (hash.startsWith('0000')) {
      return '0000' + candidate;
    }
    
    nonce++;
    
    // Prevent infinite loop
    if (nonce > 1000000) {
      throw new Error('Failed to compute proof of work');
    }
  }
}

// Simple SHA256 implementation for browser
async function sha256(message: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
}

// Verify browser and get access token
export async function verifyBrowser(challenge: BrowserChallenge): Promise<boolean> {
  try {
    // Compute proof of work
    const proof = await computeProofOfWork(challenge.token);
    
    // Submit verification
    const response = await fetch('/api/verify-browser', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token: challenge.token,
        proof: proof
      })
    });
    
    if (response.ok) {
      // Store the verified token for subsequent requests
      sessionStorage.setItem('browser-token', challenge.token);
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Browser verification failed:', error);
    return false;
  }
}

// Get stored browser token
export function getBrowserToken(): string | null {
  return sessionStorage.getItem('browser-token');
}

// Clear browser token (for testing or logout)
export function clearBrowserToken(): void {
  sessionStorage.removeItem('browser-token');
}