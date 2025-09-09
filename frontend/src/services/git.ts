import { Sandbox } from '@e2b/code-interpreter';
import { supabase } from '../lib/supabase.ts';

interface GitCommitResult {
  success: boolean;
  error?: string;
  output?: string;
}

interface GitPublishResult {
  success: boolean;
  error?: string;
  output?: string;
  repoUrl?: string;
  repoId?: number;
}

/**
 * Executes Git add and commit commands in the E2B sandbox.
 * @param sandbox - The E2B sandbox instance
 * @param userPrompt - The commit message provided by the user
 * @returns Promise<GitCommitResult> - Result of the git commit operation
 */
export async function gitCommit(sandbox: Sandbox, userPrompt: string): Promise<GitCommitResult> {
  try {
    console.log('[GitService] Starting git commit process with message:', userPrompt);
    
    // Run 'git add .' command to stage all changes
    const addResult = await sandbox.commands.run('cd myapp && git add .');

    if (addResult.exitCode !== 0) {
      const errorMsg = `Error during git add: ${addResult.stderr}`;
      console.error('[GitService]', errorMsg);
      return {
        success: false,
        error: errorMsg,
        output: addResult.stdout
      };
    }

    // Run 'cd myapp && git commit -m "{userPrompt}"'
    const commitCommand = `cd myapp && git commit -m "${userPrompt}"`;
    const commitResult = await sandbox.commands.run(commitCommand);
    
    if (commitResult.exitCode !== 0) {
      const errorMsg = `Error during git commit: ${commitResult.stderr}`;
      console.error('[GitService]', errorMsg);
      return {
        success: false,
        error: errorMsg,
        output: commitResult.stdout
      };
    }
    
    console.log('[GitService] Git commit successful:', commitResult.stdout);
    
    return {
      success: true,
      output: commitResult.stdout
    };
    
  } catch (error) {
    const errorMsg = `An error occurred during git commit: ${error instanceof Error ? error.message : String(error)}`;
    console.error('[GitService]', errorMsg);
    return {
      success: false,
      error: errorMsg
    };
  }
}

/**
 * Publishes an existing Git repository to GitHub using the GitHub API.
 * @param sandbox - The E2B sandbox instance
 * @param repoName - Name for the repository
 * @param description - Optional description for the repository
 * @param clerkToken - Optional Clerk token for authentication
 * @returns Promise<GitPublishResult> - Result of the GitHub publish operation
 */
export async function gitPublish(sandbox: Sandbox, repoName: string, description?: string, clerkToken?: string): Promise<GitPublishResult> {
  try {
    console.log('[GitService] Publishing to GitHub:', repoName);
    
    // Get GitHub token - prefer Clerk token if provided
    let token: string | null = null;
    let useClerkAPI = false;
    
    if (clerkToken) {
      token = clerkToken;
      useClerkAPI = true;
    } else {
      token = localStorage.getItem('github_token');
    }
    
    if (!token) {
      return {
        success: false,
        error: 'GitHub authentication required'
      };
    }

    // Get all files from sandbox (excluding node_modules, .git, dist, build, components/ui, etc.)
    console.log('[GitService] Getting files from sandbox...');
    const listResult = await sandbox.commands.run(
      'cd myapp && find . -type f ' +
      '-not -path "./.git/*" ' +
      '-not -path "./node_modules/*" ' +
      '-not -path "./dist/*" ' +
      '-not -path "./build/*" ' +
      '-not -path "./src/components/ui/*" ' +
      '-not -name "*.log"'
    );
    console.log('[GitService] List result:', listResult);
    const filePaths = listResult.stdout.trim().split('\n').filter(path => path.trim());
    console.log('[GitService] Found file paths:', filePaths);
    // Read files
    const files: { path: string; content: string }[] = [];
    for (const filePath of filePaths) {
      console.log('[GitService] Reading file:', filePath);
      const contentResult = await sandbox.commands.run(`cd myapp && cat "${filePath}"`);
      if (contentResult.exitCode === 0) {
        files.push({
          path: filePath.replace('./', ''),
          content: contentResult.stdout
        });
      }
    }
    console.log('[GitService] Read files count:', files.length);

    // Get username with retry logic
    let userResponse: Response | undefined;
    let retries = 3;
    
    while (retries > 0) {
      try {
        const endpoint = useClerkAPI ? 'http://localhost:3001/api/clerk/github/user' : 'http://localhost:3001/api/github/user';
        userResponse = await fetch(endpoint, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (userResponse.status === 502 && retries > 1) {
          console.warn(`Backend temporarily unavailable (502), retrying user fetch... (${retries - 1} attempts left)`);
          await new Promise(resolve => setTimeout(resolve, 1000));
          retries--;
          continue;
        }
        break;
      } catch (networkError) {
        if (retries === 1) throw networkError;
        console.warn(`Network error during user fetch, retrying... (${retries - 1} attempts left)`, networkError);
        await new Promise(resolve => setTimeout(resolve, 1000));
        retries--;
      }
    }
    
    if (!userResponse) {
      return {
        success: false,
        error: 'Failed to fetch user details after retries'
      };
    }
    
    if (!userResponse.ok) {
      const errorData = await userResponse.json();
      return {
        success: false,
        error: `Failed to fetch user details: ${errorData.error || 'Unknown error'}`
      };
    }
    
    const userData = await userResponse.json();
    if (!userData.user || !userData.user.login) {
      return {
        success: false,
        error: 'Invalid user data received from GitHub API'
      };
    }
    
    const username = userData.user.login;

    // Create private repository with retry logic
    let createResponse: Response | undefined;
    retries = 3;
    
    while (retries > 0) {
      try {
        const endpoint = useClerkAPI ? 'http://localhost:3001/api/clerk/github/repos' : 'http://localhost:3001/api/github/repos';
        createResponse = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            name: repoName,
            description: description || 'Generated with Likeable',
            private: true
          })
        });
        
        if (createResponse.status === 502 && retries > 1) {
          console.warn(`Backend temporarily unavailable (502), retrying repo creation... (${retries - 1} attempts left)`);
          await new Promise(resolve => setTimeout(resolve, 1000));
          retries--;
          continue;
        }
        break;
      } catch (networkError) {
        if (retries === 1) throw networkError;
        console.warn(`Network error during repo creation, retrying... (${retries - 1} attempts left)`, networkError);
        await new Promise(resolve => setTimeout(resolve, 1000));
        retries--;
      }
    }

    if (!createResponse) {
      return {
        success: false,
        error: 'Failed to create repository after retries'
      };
    }

    if (!createResponse.ok) {
      const errorData = await createResponse.json();
      return {
        success: false,
        error: `Failed to create repository: ${errorData.error}`
      };
    }

    const repoData = await createResponse.json();
    const repoId = repoData.repository.id;

    // Push files to GitHub with retry logic
    let pushResponse: Response | undefined;
    retries = 3;
    
    while (retries > 0) {
      try {
        const endpoint = useClerkAPI ? 'http://localhost:3001/api/clerk/github/push' : 'http://localhost:3001/api/github/push';
        pushResponse = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            repoName,
            username,
            files
          })
        });
        
        if (pushResponse.status === 502 && retries > 1) {
          console.warn(`Backend temporarily unavailable (502), retrying push... (${retries - 1} attempts left)`);
          await new Promise(resolve => setTimeout(resolve, 1000));
          retries--;
          continue;
        }
        break;
      } catch (networkError) {
        if (retries === 1) throw networkError;
        console.warn(`Network error during push, retrying... (${retries - 1} attempts left)`, networkError);
        await new Promise(resolve => setTimeout(resolve, 1000));
        retries--;
      }
    }

    if (!pushResponse) {
      return {
        success: false,
        error: 'Failed to push files after retries'
      };
    }

    if (!pushResponse.ok) {
      const errorData = await pushResponse.json();
      return {
        success: false,
        error: `Failed to push files: ${errorData.error}`
      };
    }
    
    return {
      success: true,
      output: `Repository created and files pushed successfully`,
      repoUrl: repoData.repository.html_url,
      repoId: repoId
    };
    
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Updates a Supabase project with GitHub repository ID
 * @param sandboxId - The sandbox ID to find the project
 * @param repoId - The GitHub repository ID
 * @returns Promise<boolean> - Success status
 */
export async function updateProjectWithRepoId(sandboxId: string, repoId: number): Promise<boolean> {
  try {
    console.log('[GitService] Updating project with GitHub repo ID:', { sandboxId, repoId });
    
    // First, find the project by sandbox_id
    const { data: project, error: findError } = await supabase
      .from('projects')
      .select('id')
      .eq('sandbox_id', sandboxId)
      .single();

    if (findError || !project) {
      console.error('[GitService] Error finding project by sandbox_id:', findError);
      return false;
    }

    // Now update the project with the GitHub repository ID
    const updateData: any = { 
      'gh-repo-id': repoId.toString(),
      updated_at: new Date().toISOString()
    };
    
    const { error } = await supabase
      .from('projects')
      .update(updateData)
      .eq('id', project.id);

    if (error) {
      console.error('[GitService] Error updating project with repo ID:', error);
      return false;
    }

    console.log('[GitService] Successfully updated project with GitHub repo ID');
    return true;
  } catch (error) {
    console.error('[GitService] Error updating project with repo ID:', error);
    return false;
  }
}
