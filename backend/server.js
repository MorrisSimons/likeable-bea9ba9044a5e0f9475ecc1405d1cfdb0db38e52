import express from 'express';
import cors from 'cors';
import { Octokit } from 'octokit';
import { execSync } from 'child_process';
import fs from 'fs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import session from 'express-session';
import { ClerkExpressWithAuth, createClerkClient } from '@clerk/clerk-sdk-node';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from parent directory
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// Initialize Clerk client
const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY
});

const app = express();

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));
// Increase JSON body size limit to 400MB for large GitHub repos
// Note: This will use significant memory - consider streaming for production
app.use(express.json({ limit: '400mb' }));
app.use(express.urlencoded({ limit: '400mb', extended: true }));

// Session management for storing tokens
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key-change-this',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // Set to true in production with HTTPS
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Helper function to get GitHub token from Clerk
async function getGitHubTokenFromClerk(userId) {
  try {
    const tokens = await clerkClient.users.getUserOauthAccessToken(userId, 'oauth_github');
    const token = tokens.length > 0 ? tokens[0].token : null;
    
    if (token) {
      // Debug: Check what scopes this token actually has
      const octokit = new Octokit({ auth: token });
      try {
        const response = await octokit.rest.users.getAuthenticated();
        console.log('GitHub token scopes from Clerk:', response.headers['x-oauth-scopes']);
      } catch (scopeError) {
        console.log('Could not check GitHub token scopes:', scopeError.message);
      }
    }
    
    return token;
  } catch (error) {
    console.error('Error getting GitHub token from Clerk:', error);
    return null;
  }
}

// Clerk-based GitHub endpoints
app.get('/api/clerk/github/user', ClerkExpressWithAuth(), async (req, res) => {
  try {
    const userId = req.auth.userId;
    
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    const token = await getGitHubTokenFromClerk(userId);
    
    if (!token) {
      return res.status(401).json({ error: 'GitHub not connected to Clerk account' });
    }
    
    const octokit = new Octokit({ auth: token });
    const { data: user } = await octokit.rest.users.getAuthenticated();
    
    res.json({ user });
  } catch (error) {
    console.error('Get user error (Clerk):', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/clerk/github/repos', ClerkExpressWithAuth(), async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { name, description, private: isPrivate = false } = req.body;
    
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    if (!name) {
      return res.status(400).json({ error: 'Repository name is required' });
    }
    
    const token = await getGitHubTokenFromClerk(userId);
    
    if (!token) {
      return res.status(401).json({ error: 'GitHub not connected to Clerk account' });
    }
    
    const octokit = new Octokit({ auth: token });
    
    const repo = await octokit.rest.repos.createForAuthenticatedUser({
      name,
      description,
      private: isPrivate,
      auto_init: true
    });
    
    res.json({ success: true, repository: repo.data });
  } catch (error) {
    console.error('Create repo error (Clerk):', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/clerk/github/push', ClerkExpressWithAuth(), async (req, res) => {
  try {
    const userId = req.auth.userId;
    const { repoName, username, files } = req.body;
    
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    if (!repoName || !files || !Array.isArray(files)) {
      return res.status(400).json({ error: 'Invalid request. Required: repoName, files array' });
    }
    
    const token = await getGitHubTokenFromClerk(userId);
    
    if (!token) {
      return res.status(401).json({ error: 'GitHub not connected to Clerk account' });
    }
    
    const octokit = new Octokit({ auth: token });
    
    // Get authenticated user if username not provided
    let repoOwner = username;
    if (!repoOwner) {
      const { data: user } = await octokit.rest.users.getAuthenticated();
      repoOwner = user.login;
    }
    
    // Get the repository
    const { data: repo } = await octokit.rest.repos.get({
      owner: repoOwner,
      repo: repoName
    });
    
    // Get the default branch
    const defaultBranch = repo.default_branch || 'main';
    
    // Get the latest commit SHA
    const { data: ref } = await octokit.rest.git.getRef({
      owner: repoOwner,
      repo: repoName,
      ref: `heads/${defaultBranch}`
    });
    const latestCommitSha = ref.object.sha;
    
    // Get the tree SHA of the latest commit
    const { data: commit } = await octokit.rest.git.getCommit({
      owner: repoOwner,
      repo: repoName,
      commit_sha: latestCommitSha
    });
    const baseTreeSha = commit.tree.sha;
    
    // Create blobs for each file
    const blobs = await Promise.all(
      files.map(async (file) => {
        const { data: blob } = await octokit.rest.git.createBlob({
          owner: repoOwner,
          repo: repoName,
          content: Buffer.from(file.content).toString('base64'),
          encoding: 'base64'
        });
        return {
          path: file.path,
          mode: '100644',
          type: 'blob',
          sha: blob.sha
        };
      })
    );
    
    // Create a new tree
    const { data: tree } = await octokit.rest.git.createTree({
      owner: repoOwner,
      repo: repoName,
      base_tree: baseTreeSha,
      tree: blobs
    });
    
    // Create a new commit
    const { data: newCommit } = await octokit.rest.git.createCommit({
      owner: repoOwner,
      repo: repoName,
      message: 'Add files via Clerk integration',
      tree: tree.sha,
      parents: [latestCommitSha]
    });
    
    // Update the reference
    await octokit.rest.git.updateRef({
      owner: repoOwner,
      repo: repoName,
      ref: `heads/${defaultBranch}`,
      sha: newCommit.sha
    });
    
    res.json({ 
      success: true, 
      commit: newCommit.sha,
      message: 'Files pushed successfully via Clerk'
    });
  } catch (error) {
    console.error('Push files error (Clerk):', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/clerk/github/repos', ClerkExpressWithAuth(), async (req, res) => {
  try {
    const userId = req.auth.userId;
    
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    const token = await getGitHubTokenFromClerk(userId);
    
    if (!token) {
      return res.status(401).json({ error: 'GitHub not connected to Clerk account' });
    }
    
    const octokit = new Octokit({ auth: token });
    const { data: repos } = await octokit.rest.repos.listForAuthenticatedUser({
      per_page: 100,
      sort: 'updated'
    });
    
    res.json({ repos });
  } catch (error) {
    console.error('List repos error (Clerk):', error);
    res.status(500).json({ error: error.message });
  }
});

// Check GitHub scopes endpoint
app.get('/api/clerk/github/scopes', ClerkExpressWithAuth(), async (req, res) => {
  try {
    const userId = req.auth.userId;
    
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    const token = await getGitHubTokenFromClerk(userId);
    
    if (!token) {
      return res.status(401).json({ error: 'GitHub not connected to Clerk account' });
    }
    
    const octokit = new Octokit({ auth: token });
    const response = await octokit.rest.users.getAuthenticated();
    
    const scopes = response.headers['x-oauth-scopes'] ? response.headers['x-oauth-scopes'].split(', ') : [];
    const hasRepoScope = scopes.includes('repo');
    
    res.json({ 
      scopes, 
      hasRepoScope,
      canCreateRepos: hasRepoScope || scopes.includes('public_repo')
    });
  } catch (error) {
    console.error('Check scopes error (Clerk):', error);
    res.status(500).json({ error: error.message });
  }
});

// OAuth login endpoint
app.get('/auth/github', (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const redirectUri = 'http://localhost:3001/auth/github/callback';
  const scope = 'repo user';
  
  if (!clientId) {
    return res.status(500).json({ error: 'GitHub Client ID not configured' });
  }
  
  // Store the return URL in session so we can redirect back after OAuth
  const returnTo = req.query.returnTo || process.env.CORS_ORIGIN;
  req.session.oauthReturnTo = returnTo;
  
  const authUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=${scope}`;
  res.redirect(authUrl);
});

// OAuth callback endpoint
app.get('/auth/github/callback', async (req, res) => {
  const { code, error } = req.query;
  
  console.log('GitHub callback received:', { code: code ? 'present' : 'missing', error });
  
  if (error) {
    console.error('GitHub OAuth error:', error);
    return res.redirect(`${process.env.CORS_ORIGIN}?error=${error}`);
  }
  
  if (!code) {
    console.error('No code received in callback');
    return res.redirect(`${process.env.CORS_ORIGIN}?error=no_code`);
  }
  
  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 
        'Accept': 'application/json', 
        'Content-Type': 'application/json' 
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code: code,
      }),
    });
    
    const data = await response.json();
    
    if (data.error) {
      console.error('GitHub OAuth error:', data.error);
      return res.redirect(`${process.env.CORS_ORIGIN}?error=${data.error}`);
    }
    
    const { access_token } = data;
    
    // Store token in session
    req.session.githubToken = access_token;
    
    // Get user info
    const octokit = new Octokit({ auth: access_token });
    const { data: user } = await octokit.rest.users.getAuthenticated();
    
    // Get the return URL from session or default to main page
    const returnTo = req.session.oauthReturnTo || process.env.CORS_ORIGIN;
    
    // Clear the return URL from session
    delete req.session.oauthReturnTo;
    
    // Redirect to the original page with token and user info
    const separator = returnTo.includes('?') ? '&' : '?';
    res.redirect(`${returnTo}${separator}token=${access_token}&username=${user.login}`);
  } catch (error) {
    console.error('OAuth callback error:', error);
    res.status(500).json({ error: 'OAuth failed', details: error.message });
  }
});

// Get current user info
app.get('/api/github/user', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '') || req.session.githubToken;
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }
    
    const octokit = new Octokit({ auth: token });
    const { data: user } = await octokit.rest.users.getAuthenticated();
    
    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Create repository endpoint
app.post('/api/github/repos', async (req, res) => {
  try {
    const { name, description, private: isPrivate = false, userToken } = req.body;
    const token = userToken || req.headers.authorization?.replace('Bearer ', '') || req.session.githubToken;
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }
    
    if (!name) {
      return res.status(400).json({ error: 'Repository name is required' });
    }
    
    const octokit = new Octokit({ auth: token });
    
    const repo = await octokit.rest.repos.createForAuthenticatedUser({
      name,
      description,
      private: isPrivate,
      auto_init: true
    });
    
    res.json({ success: true, repository: repo.data });
  } catch (error) {
    console.error('Create repo error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Push files to repository endpoint
app.post('/api/github/push', async (req, res) => {
  try {
    const { userToken, repoName, username, files } = req.body;
    const token = userToken || req.headers.authorization?.replace('Bearer ', '') || req.session.githubToken;
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }
    
    if (!repoName || !files || !Array.isArray(files)) {
      return res.status(400).json({ error: 'Invalid request. Required: repoName, files array' });
    }
    
    const octokit = new Octokit({ auth: token });
    
    // Get authenticated user if username not provided
    let repoOwner = username;
    if (!repoOwner) {
      const { data: user } = await octokit.rest.users.getAuthenticated();
      repoOwner = user.login;
    }
    
    // Get the repository
    const { data: repo } = await octokit.rest.repos.get({
      owner: repoOwner,
      repo: repoName
    });
    
    // Get the default branch
    const defaultBranch = repo.default_branch || 'main';
    
    // Get the latest commit SHA
    const { data: ref } = await octokit.rest.git.getRef({
      owner: repoOwner,
      repo: repoName,
      ref: `heads/${defaultBranch}`
    });
    const latestCommitSha = ref.object.sha;
    
    // Get the tree SHA of the latest commit
    const { data: commit } = await octokit.rest.git.getCommit({
      owner: repoOwner,
      repo: repoName,
      commit_sha: latestCommitSha
    });
    const baseTreeSha = commit.tree.sha;
    
    // Create blobs for each file
    const blobs = await Promise.all(
      files.map(async (file) => {
        const { data: blob } = await octokit.rest.git.createBlob({
          owner: repoOwner,
          repo: repoName,
          content: Buffer.from(file.content).toString('base64'),
          encoding: 'base64'
        });
        return {
          path: file.path,
          mode: '100644',
          type: 'blob',
          sha: blob.sha
        };
      })
    );
    
    // Create a new tree
    const { data: tree } = await octokit.rest.git.createTree({
      owner: repoOwner,
      repo: repoName,
      base_tree: baseTreeSha,
      tree: blobs
    });
    
    // Create a new commit
    const { data: newCommit } = await octokit.rest.git.createCommit({
      owner: repoOwner,
      repo: repoName,
      message: 'Add files via API',
      tree: tree.sha,
      parents: [latestCommitSha]
    });
    
    // Update the reference
    await octokit.rest.git.updateRef({
      owner: repoOwner,
      repo: repoName,
      ref: `heads/${defaultBranch}`,
      sha: newCommit.sha
    });
    
    res.json({ 
      success: true, 
      commit: newCommit.sha,
      message: 'Files pushed successfully'
    });
  } catch (error) {
    console.error('Push files error:', error);
    res.status(500).json({ error: error.message });
  }
});

// List user repositories
app.get('/api/github/repos', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '') || req.session.githubToken;
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }
    
    const octokit = new Octokit({ auth: token });
    const { data: repos } = await octokit.rest.repos.listForAuthenticatedUser({
      per_page: 100,
      sort: 'updated'
    });
    
    res.json({ repos });
  } catch (error) {
    console.error('List repos error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Save project to local projects folder
app.post('/api/save-project', async (req, res) => {
  try {
    const { projectName, files } = req.body;
    
    if (!projectName || !files || !Array.isArray(files)) {
      return res.status(400).json({ error: 'Invalid request. Required: projectName, files array' });
    }
    
    // Create projects directory if it doesn't exist
    const projectsDir = path.join(__dirname, '..', 'projects');
    if (!fs.existsSync(projectsDir)) {
      fs.mkdirSync(projectsDir, { recursive: true });
    }
    
    // Create project directory
    const projectDir = path.join(projectsDir, projectName);
    if (!fs.existsSync(projectDir)) {
      fs.mkdirSync(projectDir, { recursive: true });
    }
    
    // Save each file
    for (const file of files) {
      const filePath = path.join(projectDir, file.path);
      const fileDir = path.dirname(filePath);
      
      // Create directory structure if it doesn't exist
      if (!fs.existsSync(fileDir)) {
        fs.mkdirSync(fileDir, { recursive: true });
      }
      
      // Write file content
      fs.writeFileSync(filePath, file.content);
    }
    
    console.log(`Project "${projectName}" saved to ${projectDir}`);
    
    res.json({ 
      success: true, 
      savedPath: projectDir,
      message: `Project "${projectName}" saved successfully`
    });
  } catch (error) {
    console.error('Save project error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Logout endpoint
app.post('/api/github/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Could not log out' });
    }
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});