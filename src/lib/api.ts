export interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string;
  siteCode: string;
  isActive: boolean;
  permissions: string[];
  createdAt: string;
  lastLoginAt: string | null;
}

export interface ApiError {
  error: string;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : 'Unable to complete the request. Please try again.';
    const error = new Error(message) as Error & {status?: number};
    error.status = response.status;
    throw error;
  }

  return data as T;
}
