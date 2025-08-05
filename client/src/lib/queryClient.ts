import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { verifyBrowser, getBrowserToken } from "./browser-verify";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  // Add browser token if available
  const headers: HeadersInit = data ? { "Content-Type": "application/json" } : {};
  const browserToken = getBrowserToken();
  if (browserToken) {
    headers['X-Browser-Token'] = browserToken;
  }

  let res = await fetch(url, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  // Handle browser verification challenge
  if (res.status === 403) {
    const responseData = await res.json();
    if (responseData.challenge) {
      // Complete browser verification
      const verified = await verifyBrowser(responseData.challenge);
      if (verified) {
        // Retry with the verified token
        const newBrowserToken = getBrowserToken();
        if (newBrowserToken) {
          headers['X-Browser-Token'] = newBrowserToken;
        }
        res = await fetch(url, {
          method,
          headers,
          body: data ? JSON.stringify(data) : undefined,
          credentials: "include",
        });
      }
    }
  }

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Add browser token if available
    const headers: HeadersInit = {};
    const browserToken = getBrowserToken();
    if (browserToken) {
      headers['X-Browser-Token'] = browserToken;
    }

    let res = await fetch(queryKey[0] as string, {
      credentials: "include",
      headers,
    });

    // Handle browser verification challenge
    if (res.status === 403) {
      const responseData = await res.json();
      if (responseData.challenge) {
        // Complete browser verification
        const verified = await verifyBrowser(responseData.challenge);
        if (verified) {
          // Retry with the verified token
          const newBrowserToken = getBrowserToken();
          if (newBrowserToken) {
            headers['X-Browser-Token'] = newBrowserToken;
          }
          res = await fetch(queryKey[0] as string, {
            credentials: "include",
            headers,
          });
        } else {
          throw new Error('Browser verification failed');
        }
      }
    }

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
