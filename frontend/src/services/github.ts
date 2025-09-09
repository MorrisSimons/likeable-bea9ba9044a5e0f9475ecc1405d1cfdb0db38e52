const BACKEND_URL = 'http://localhost:3001';

export interface GitHubUser {
  login: string;
  avatar_url?: string;
  name?: string;
  email?: string;
}

export interface GitHubRepo {
  name: string;
  full_name: string;
  description?: string;
  private: boolean;
  html_url: string;
}

class GitHubService {
  private token: string | null = null;
  private user: GitHubUser | null = null;
  private clerkToken: string | null = null;
  private useClerk: boolean = false;

  constructor() {
    this.checkForToken();
  }

  setClerkAuth(token: string, user: GitHubUser) {
    this.clerkToken = token;
    this.user = user;
    this.useClerk = true;
  }

  clearClerkAuth() {
    this.clerkToken = null;
    this.useClerk = false;
    this.user = null;
  }

  private checkForToken() {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    const username = urlParams.get('username');
    const error = urlParams.get('error');

    if (error) {
      console.error('GitHub OAuth error:', error);
      alert(`GitHub authentication failed: ${error}`);
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    if (token && username) {
      console.log('GitHub OAuth success, storing token and user info');
      this.token = token;
      this.user = { login: username };
      
      localStorage.setItem('github_token', token);
      localStorage.setItem('github_username', username);
      
      window.history.replaceState({}, document.title, window.location.pathname);
    } else {
      const storedToken = localStorage.getItem('github_token');
      const storedUsername = localStorage.getItem('github_username');
      
      if (storedToken && storedUsername) {
        this.token = storedToken;
        this.user = { login: storedUsername };
      }
    }
  }

  login() {
    const currentUrl = window.location.href;
    window.location.href = `${BACKEND_URL}/auth/github?returnTo=${encodeURIComponent(currentUrl)}`;
  }

  async logout() {
    try {
      await fetch(`${BACKEND_URL}/api/github/logout`, {
        method: 'POST',
        headers: this.getHeaders(),
        credentials: 'include'
      });
    } catch (error) {
      console.error('Logout error:', error);
    }
    
    this.token = null;
    this.user = null;
    localStorage.removeItem('github_token');
    localStorage.removeItem('github_username');
  }

  isAuthenticated(): boolean {
    return !!this.token || this.useClerk;
  }

  async checkGitHubConnection(): Promise<boolean> {
    if (this.useClerk && this.clerkToken) {
      try {
        const response = await fetch(`${BACKEND_URL}/api/clerk/github/user`, {
          headers: { 'Authorization': `Bearer ${this.clerkToken}` }
        });
        return response.ok;
      } catch (error) {
        console.error('GitHub connection check failed:', error);
        return false;
      }
    }
    return this.isAuthenticated();
  }

  getUser(): GitHubUser | null {
    return this.user;
  }

  async fetchUserDetails(): Promise<GitHubUser | null> {
    if (this.useClerk && this.clerkToken) {
      try {
        console.log('GitHubService: Fetching user details via Clerk');
        const response = await fetch(`${BACKEND_URL}/api/clerk/github/user`, {
          headers: { 'Authorization': `Bearer ${this.clerkToken}` }
        });

        if (!response.ok) {
          console.error('GitHubService: Clerk API response not ok:', response.status, response.statusText);
          throw new Error(`Failed to fetch user via Clerk: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        this.user = data.user;
        console.log('GitHubService: Successfully fetched user details via Clerk:', data.user);
        return data.user;
      } catch (error) {
        console.error('GitHubService: Clerk fetch user error:', error);
        return null;
      }
    }

    if (!this.token) {
      console.log('GitHubService: No token available, skipping fetchUserDetails');
      return null;
    }

    try {
      console.log('GitHubService: Fetching user details with legacy token');
      const response = await fetch(`${BACKEND_URL}/api/github/user`, {
        headers: this.getHeaders(),
        credentials: 'include'
      });

      if (!response.ok) {
        console.error('GitHubService: API response not ok:', response.status, response.statusText);
        throw new Error(`Failed to fetch user: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      this.user = data.user;
      console.log('GitHubService: Successfully fetched user details:', data.user);
      return data.user;
    } catch (error) {
      console.error('GitHubService: Fetch user error:', error);
      return null;
    }
  }

  async listRepos(): Promise<GitHubRepo[]> {
    if (this.useClerk && this.clerkToken) {
      try {
        const response = await fetch(`${BACKEND_URL}/api/clerk/github/repos`, {
          headers: { 'Authorization': `Bearer ${this.clerkToken}` }
        });

        if (!response.ok) throw new Error('Failed to fetch repos via Clerk');

        const data = await response.json();
        return data.repos;
      } catch (error) {
        console.error('Fetch repos error (Clerk):', error);
        return [];
      }
    }

    if (!this.token) return [];

    try {
      const response = await fetch(`${BACKEND_URL}/api/github/repos`, {
        headers: this.getHeaders(),
        credentials: 'include'
      });

      if (!response.ok) throw new Error('Failed to fetch repos');

      const data = await response.json();
      return data.repos;
    } catch (error) {
      console.error('Fetch repos error:', error);
      return [];
    }
  }


  getToken(): string | null {
    return this.token;
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    return headers;
  }
}

export const githubService = new GitHubService();