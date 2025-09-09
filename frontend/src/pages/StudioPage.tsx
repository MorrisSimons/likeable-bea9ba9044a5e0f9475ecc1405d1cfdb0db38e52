import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useUser, useAuth } from '@clerk/clerk-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CodeIcon, EyeIcon, ExternalLink, RefreshCw } from 'lucide-react';
import Navbar from '../components/Navbar.tsx';
import InputSection from '../components/InputSection.tsx';
import ProgressSection from '../components/ProgressSection.tsx';
import TraceSection from '../components/TraceSection.tsx';
import { FileExplorer } from '../components';
import { CodeGenerator } from '../services/codeGenerator.ts';
import { gitCommit, gitPublish, updateProjectWithRepoId } from '../services/git.ts';
import { githubService, GitHubUser } from '../services/github.ts';
import { supabase } from '../lib/supabase.ts';
import { FileCollection } from '../types/file-explorer';

// Default empty state for files
const emptyFiles: FileCollection = {};

interface Message {
  type: 'user' | 'agent';
  content: string;
  timestamp: number;
}

interface Trace {
  id: string;
  timestamp: number;
  toolName: string;
  args: string;
  status: 'start' | 'end' | 'error';
  tokenCount?: number;
  errorText?: string;
  duration?: number;
}

interface Log {
  type: 'output' | 'error' | 'info';
  content: string;
  timestamp: number;
}

export default function StudioPage() {
  const { sandboxId } = useParams<{ sandboxId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUser();
  const { getToken } = useAuth();
  
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [appUrl, setAppUrl] = useState('');
  
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [logs, setLogs] = useState<Log[]>([]);
  const [traces, setTraces] = useState<Trace[]>([]);
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingRepo, setIsCreatingRepo] = useState(false);
  const [repoId, setRepoId] = useState<string | undefined>();
  const [repoUrl, setRepoUrl] = useState<string | undefined>();
  const [tabState, setTabState] = useState<'demo' | 'code'>('demo');
  const [githubDropdownOpen, setGithubDropdownOpen] = useState(false);
  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);
  
  const [codeFiles, setCodeFiles] = useState<FileCollection>({});
  const codeGeneratorRef = useRef<CodeGenerator | null>(null);
  const initialPromptRef = useRef<string | null>(null);
  const isProcessingRef = useRef(false);
  const githubDropdownRef = useRef<HTMLDivElement | null>(null);

  // Function to fetch code files from sandbox
  const fetchCodeFiles = useCallback(async () => {
    console.log('[StudioPage] fetchCodeFiles called');
    console.log('[StudioPage] codeGeneratorRef.current:', codeGeneratorRef.current);
    console.log('[StudioPage] getCurrentSandbox:', codeGeneratorRef.current?.getCurrentSandbox());
    
    if (!codeGeneratorRef.current?.getCurrentSandbox()) {
      console.log('[StudioPage] No sandbox available, setting empty files');
      setCodeFiles(emptyFiles);
      return;
    }
    
    try {
      const sandbox = codeGeneratorRef.current.getCurrentSandbox();
      if (!sandbox) {
        console.log('[StudioPage] Sandbox is null, setting empty files');
        setCodeFiles(emptyFiles);
        return;
      }

      // First check if myapp directory exists
      console.log('[StudioPage] Checking if myapp directory exists...');
      const checkDir = await sandbox.commands.run('ls -la myapp');
      console.log('[StudioPage] Directory check result:', checkDir);

      // Get all files from sandbox (excluding node_modules, .git, dist, build, components/ui, etc.)
      console.log('[StudioPage] Getting files from sandbox...');
      const listResult = await sandbox.commands.run(
        'cd myapp && find . -type f ' +
        '-not -path "./.git/*" ' +
        '-not -path "./node_modules/*" ' +
        '-not -path "./dist/*" ' +
        '-not -path "./build/*" ' +
        '-not -name "*.log"'
      );
      
      console.log('[StudioPage] List command exit code:', listResult.exitCode);
      console.log('[StudioPage] List command stdout:', listResult.stdout);
      console.log('[StudioPage] List command stderr:', listResult.stderr);
      
      if (listResult.exitCode !== 0) {
        console.error('[StudioPage] Failed to list files:', listResult.stderr);
        setCodeFiles(emptyFiles);
        return;
      }
      
      const filePaths = listResult.stdout.trim().split('\n').filter(path => path.trim());
      console.log('[StudioPage] Found file paths:', filePaths.length);
      
      if (filePaths.length === 0) {
        setCodeFiles(emptyFiles);
        return;
      }
      
      const fileCollection: FileCollection = {};
      
      // Read files
      for (const filePath of filePaths) {
        try {
          const contentResult = await sandbox.commands.run(`cd myapp && cat "${filePath}"`);
          if (contentResult.exitCode === 0) {
            const cleanPath = filePath.replace('./', '');
            fileCollection[cleanPath] = contentResult.stdout;
          }
        } catch (error) {
          console.warn(`Failed to read file ${filePath}:`, error);
        }
      }
      
      console.log('[StudioPage] Read files count:', Object.keys(fileCollection).length);
      console.log('[StudioPage] File collection keys:', Object.keys(fileCollection));
      setCodeFiles(fileCollection);
    } catch (error) {
      console.error('Error fetching code files:', error);
      setCodeFiles(emptyFiles);
    }
  }, []);


  // Handle click outside GitHub dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (githubDropdownRef.current && !githubDropdownRef.current.contains(event.target as Node)) {
        setGithubDropdownOpen(false);
      }
    };

    if (githubDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [githubDropdownOpen]);

  // Setup GitHub user authentication
  useEffect(() => {
    const checkGitHubAuth = () => {
      if (githubService.isAuthenticated()) {
        const currentUser = githubService.getUser();
        setGithubUser(currentUser);
        
        githubService.fetchUserDetails().then((detailedUser) => {
          if (detailedUser) {
            setGithubUser(detailedUser);
          }
        });
      } else {
        setGithubUser(null);
      }
    };

    // Check immediately
    checkGitHubAuth();

    // Listen for storage changes (GitHub auth state changes)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'github_token' || e.key === 'github_user') {
        checkGitHubAuth();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Debug dropdown state
  useEffect(() => {
    console.log('GitHub dropdown state changed:', githubDropdownOpen);
  }, [githubDropdownOpen]);

  // Debug GitHub user state
  useEffect(() => {
    console.log('GitHub user state changed:', githubUser);
  }, [githubUser]);

  // Auto-save chat history to Supabase whenever it changes
  useEffect(() => {
    if (!sandboxId || chatHistory.length === 0) return;
    
    const saveHistory = async () => {
      try {
        await supabase
          .from('projects')
          .update({ chat_history: chatHistory })
          .eq('sandbox_id', sandboxId);
      } catch (error) {
        console.error('Error saving chat history:', error);
      }
    };
    
    saveHistory();
  }, [chatHistory, sandboxId]);

  // Setup GitHub service with Clerk authentication when user is available
  useEffect(() => {
    const setupGitHubService = async () => {
      if (user) {
        try {
          const token = await getToken();
          if (token) {
            // Check if GitHub is connected via Clerk with retry logic
            let retries = 3;
            let response;
            
            while (retries > 0) {
              try {
                response = await fetch('http://localhost:3001/api/clerk/github/user', {
                  headers: { 'Authorization': `Bearer ${token}` }
                });
                
                if (response.status === 502 && retries > 1) {
                  console.warn(`Backend temporarily unavailable (502), retrying... (${retries - 1} attempts left)`);
                  await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
                  retries--;
                  continue;
                }
                break;
              } catch (networkError) {
                if (retries === 1) throw networkError;
                console.warn(`Network error, retrying... (${retries - 1} attempts left)`, networkError);
                await new Promise(resolve => setTimeout(resolve, 1000));
                retries--;
              }
            }
            
            if (response && response.ok) {
              const userData = await response.json();
              githubService.setClerkAuth(token, userData.user);
              console.log('GitHub service configured with Clerk authentication');
            } else if (response && response.status !== 401) {
              console.warn(`GitHub service setup failed with status: ${response.status}`);
            }
          }
        } catch (error) {
          console.error('Error setting up GitHub service with Clerk:', error);
        }
      } else {
        // Clear Clerk auth if user is not authenticated
        githubService.clearClerkAuth();
      }
    };

    setupGitHubService();
  }, [user, getToken]);

  // Update sandbox ID in database when real sandbox ID becomes available
  const updateSandboxIdInDatabase = useCallback(async (tempSandboxId: string, realSandboxId: string) => {
    try {
      console.log('StudioPage: Updating sandbox ID from', tempSandboxId, 'to', realSandboxId);
      
      const { error } = await supabase
        .from('projects')
        .update({ sandbox_id: realSandboxId })
        .eq('sandbox_id', tempSandboxId);

      if (error) {
        console.error('Error updating sandbox ID in database:', error);
      } else {
        console.log('StudioPage: Successfully updated sandbox ID in database');
        // Update the URL to use the real sandbox ID
        navigate(`/studio/${realSandboxId}`, { replace: true });
      }
    } catch (error) {
      console.error('Error updating sandbox ID:', error);
    }
  }, [navigate]);

  const handleCreateRepo = async (): Promise<void> => {

    // Generate random repository name based on datetime
    const timestamp = new Date().getTime();
    const repoName = `likeable-project-${timestamp}`;
    
    setIsCreatingRepo(true);
    setGithubDropdownOpen(false);
    setStatusMessage('Preparing code for GitHub...');
    
    try {
      // Get the existing sandbox from the code generator
      let sandbox = codeGeneratorRef.current?.getCurrentSandbox();
      if (!sandbox) {
        throw new Error('No active sandbox found. Please generate some code first.');
      }

      // Get Clerk token if user is authenticated
      let clerkToken: string | null = null;
      if (user) {
        try {
          clerkToken = await getToken();
        } catch (error) {
          console.error('Error getting Clerk token:', error);
        }
      }
      
      const result = await gitPublish(sandbox, repoName, 'Generated with Likeable', clerkToken as string);
      if (result.success) {
        console.log('[StudioPage] Code prepared successfully:', result.output);
        setStatusMessage(`Code prepared for GitHub! Check the console for setup instructions.`);
        
        // Update project with GitHub repository ID if available
        if (result.repoId && sandboxId) {
          try {
            await updateProjectWithRepoId(sandboxId, result.repoId);
            console.log('[StudioPage] Updated project with GitHub repository ID:', result.repoId);
            // Update local state
            setRepoId(result.repoId.toString());
            setRepoUrl(result.repoUrl);
          } catch (error) {
            console.error('[StudioPage] Failed to update project with repository ID:', error);
          }
        }
      } else {
        console.error('[StudioPage] Code preparation failed:', result.error);
        setStatusMessage(`Failed to prepare code: ${result.error}`);
      }
    } catch (error) {
      console.error('[StudioPage] Code preparation error:', error);
      setStatusMessage(`Failed to prepare code: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsCreatingRepo(false);
    }
  };

  // Generate code function with useCallback
  const generateCode = useCallback(async (customPrompt = '') => {
    const actualPrompt = customPrompt || prompt;
    console.log('StudioPage: generateCode called with prompt:', actualPrompt);
    
    // Debug environment variables
    console.log('Environment variables check:');
    console.log('REACT_APP_E2B_API_KEY:', process.env.REACT_APP_E2B_API_KEY ? 'Present' : 'Missing');
    console.log('REACT_APP_ANTHROPIC_API_KEY:', process.env.REACT_APP_ANTHROPIC_API_KEY ? 'Present' : 'Missing');
    
    if (!actualPrompt.trim()) {
      console.log('StudioPage: Empty prompt, returning early');
      return;
    }

    // Prevent duplicate calls using both state and ref
    if (isGenerating || isProcessingRef.current) {
      console.log('StudioPage: Already generating, skipping duplicate call');
      return;
    }

    // Set the processing flag immediately
    isProcessingRef.current = true;

    if (customPrompt) {
      setPrompt(customPrompt);
    }

    // Clear the input
    setPrompt('');

    // Add user message to chat history
    setChatHistory(prev => [...prev, {
      type: 'user',
      content: actualPrompt,
      timestamp: Date.now()
    }]);

    // Reset state (but not the sandbox!)
    console.log('StudioPage: Starting code generation process');
    setIsGenerating(true);
    setProgress(0);
    setStatusMessage('Processing prompt...');
    setLogs([]);
    setTraces([]);

    try {
      // Check if we have a real (non-temp) sandbox ID
      const realSandboxId = sandboxId && !sandboxId.startsWith('temp_') ? sandboxId : undefined;
      
      // Create code generator with existing sandbox ID if available
      if (!codeGeneratorRef.current) {
        console.log('StudioPage: Creating CodeGenerator with sandbox ID:', realSandboxId);
        
        const generator = new CodeGenerator((progressData) => {
          console.log('StudioPage: Progress update received:', progressData.type, progressData.content);
          switch (progressData.type) {
            case 'status':
              setStatusMessage(progressData.content);
              if (progressData.progress) {
                setProgress(progressData.progress);
              }
              break;

            case 'output':
              setLogs(prev => [...prev, { type: 'output', content: progressData.content, timestamp: progressData.timestamp }]);
              break;

            case 'error':
              setLogs(prev => [...prev, { type: 'error', content: progressData.content, timestamp: progressData.timestamp }]);
              break;

            case 'url':
              setAppUrl(progressData.content);
              break;

            case 'sandbox_id':
              // Update the database with the real sandbox ID as soon as it's available
              if (sandboxId && sandboxId.startsWith('temp_')) {
                console.log('StudioPage: Updating database with real sandbox ID:', progressData.content);
                updateSandboxIdInDatabase(sandboxId, progressData.content);
              }
              break;

            case 'complete':
              console.log('StudioPage: Complete event received with content:', progressData.content);
              setProgress(100);
              setStatusMessage('Code generation complete!');
              setIsGenerating(false);
              isProcessingRef.current = false; // Reset the processing flag
              // Add agent response to chat history 
              if (progressData.content && progressData.content.trim()) {
                setChatHistory(prev => [...prev, {
                  type: 'agent',
                  content: progressData.content,
                  timestamp: Date.now()
                }]);
              }
              // Clear the input after generation
              setPrompt('');
              
              // Fetch code files for the code viewer
              fetchCodeFiles();
              
              // Perform git commit after code generation is complete
              if (codeGeneratorRef.current?.getCurrentSandbox()) {
                console.log('[StudioPage] Starting git commit process...');
                setStatusMessage('Committing changes to git...');
                
                gitCommit(codeGeneratorRef.current.getCurrentSandbox()!, actualPrompt)
                  .then(result => {
                    if (result.success) {
                      console.log('[StudioPage] Git commit successful:', result.output);
                      setStatusMessage('Code generated and committed successfully!');
                    } else {
                      console.error('[StudioPage] Git commit failed:', result.error);
                      setStatusMessage(`Code generated but git commit failed: ${result.error}`);
                    }
                  })
                  .catch(error => {
                    console.error('[StudioPage] Git commit error:', error);
                    setStatusMessage(`Code generated but git commit failed: ${error.message}`);
                  });
              }
              
              break;

            case 'trace':
              if (progressData.traceData) {
                setTraces(prev => {
                  const existingIndex = prev.findIndex(trace => trace.id === progressData.traceData!.id);

                  if (existingIndex >= 0) {
                    // Update existing trace
                    const updated = [...prev];
                    updated[existingIndex] = {
                      ...updated[existingIndex],
                      timestamp: progressData.timestamp,
                      status: progressData.traceData!.status,
                      tokenCount: progressData.traceData!.tokenCount,
                      errorText: progressData.traceData!.errorText,
                      duration: progressData.traceData!.duration
                    };
                    return updated;
                  } else {
                    // Add new trace
                    return [...prev, {
                      id: progressData.traceData!.id,
                      timestamp: progressData.timestamp,
                      toolName: progressData.traceData!.toolName,
                      args: progressData.traceData!.args,
                      status: progressData.traceData!.status,
                      tokenCount: progressData.traceData!.tokenCount,
                      errorText: progressData.traceData!.errorText,
                      duration: progressData.traceData!.duration
                    }];
                  }
                });
              }
              break;
          }
        }, realSandboxId);

        codeGeneratorRef.current = generator;
        console.log('StudioPage: CodeGenerator created and stored in ref');
      } else {
        console.log('StudioPage: Using existing CodeGenerator');
      }

      // Generate code using existing or new generator
      console.log('StudioPage: Calling generateCode on CodeGenerator');
      const result = await codeGeneratorRef.current.generateCode(actualPrompt);

      if (!result.success) {
        alert('Error: ' + result.error);
        setIsGenerating(false);
        isProcessingRef.current = false;
      } else {
        // Reset processing flag on success (it should also be reset in complete event)
        isProcessingRef.current = false;
      }
    } catch (error) {
      console.error('Error generating app:', error);
      alert('Error generating app: ' + (error instanceof Error ? error.message : 'Unknown error'));
      setIsGenerating(false);
      isProcessingRef.current = false;
    }
  }, [prompt, sandboxId, isGenerating, updateSandboxIdInDatabase, fetchCodeFiles]);

  // Load project state and chat history from Supabase
  useEffect(() => {
    if (!sandboxId) return;

    const loadProject = async () => {
      try {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .eq('sandbox_id', sandboxId)
          .single();

        if (error) {
          console.error('Error loading project:', error);
          navigate('/');
          return;
        }

        if (data) {
          // Restore chat history
          if (data.chat_history) {
            setChatHistory(data.chat_history);
          }

          // Restore project state
          if (data.project_state) {
            const state = data.project_state;
            if (state.appUrl) setAppUrl(state.appUrl);
            if (state.progress) setProgress(state.progress);
            if (state.statusMessage) setStatusMessage(state.statusMessage);
            if (state.logs) setLogs(state.logs);
            if (state.traces) setTraces(state.traces);
          }

          // Set the project URL if available
          if (data.project_url) {
            setAppUrl(data.project_url);
          }

          // Set repo data if available
          if (data['gh-repo-id']) {
            setRepoId(data['gh-repo-id']);
          }
        }
      } catch (error) {
        console.error('Error loading project:', error);
        navigate('/');
      } finally {
        setIsLoading(false);
      }
    };

    loadProject();
  }, [sandboxId, navigate]);

  // Initialize sandbox connection and fetch files when component loads
  useEffect(() => {
    if (isLoading || !sandboxId) return;

    const initializeSandbox = async () => {
      // Check if we have a real (non-temp) sandbox ID
      const realSandboxId = sandboxId && !sandboxId.startsWith('temp_') ? sandboxId : undefined;
      
      if (realSandboxId && !codeGeneratorRef.current) {
        console.log('[StudioPage] Initializing sandbox connection for:', realSandboxId);
        
        try {
          // Create code generator with existing sandbox ID
          const generator = new CodeGenerator((progressData) => {
            console.log('[StudioPage] Sandbox progress:', progressData.type, progressData.content);
            
            if (progressData.type === 'sandbox_id') {
              console.log('[StudioPage] Sandbox connected, fetching files...');
              // Fetch files as soon as sandbox is connected
              setTimeout(() => fetchCodeFiles(), 1000);
            }
          }, realSandboxId);

          codeGeneratorRef.current = generator;
          
          // Wait a bit for the async connection to complete, then check
          setTimeout(() => {
            const sandbox = generator.getCurrentSandbox();
            if (sandbox) {
              console.log('[StudioPage] Sandbox available after connection, fetching files...');
              fetchCodeFiles();
            } else {
              console.log('[StudioPage] Sandbox not yet available, will fetch when connected');
            }
          }, 2000);
        } catch (error) {
          console.error('[StudioPage] Error initializing sandbox:', error);
        }
      }
    };

    initializeSandbox();
  }, [isLoading, sandboxId, fetchCodeFiles]);

  // Handle initial prompt from URL parameters (from LandingPage)
  useEffect(() => {
    if (isLoading) return; // Wait for project to load first

    const urlParams = new URLSearchParams(location.search);
    const initialPrompt = urlParams.get('prompt');
    
    // Check if we have a prompt in URL and haven't processed it yet
    if (initialPrompt && !initialPromptRef.current) {
      console.log('StudioPage: Found initial prompt from URL:', initialPrompt);
      // Store the prompt to trigger generation after component is ready
      initialPromptRef.current = initialPrompt;
      // Clear the URL parameter to avoid re-triggering
      navigate(`/studio/${sandboxId}`, { replace: true });
    }
  }, [isLoading, location.search, sandboxId, navigate]);

  // Trigger initial code generation if we have a stored prompt
  useEffect(() => {
    if (!isLoading && initialPromptRef.current && !isProcessingRef.current) {
      const prompt = initialPromptRef.current;
      initialPromptRef.current = null; // Clear the ref to avoid re-triggering
      console.log('StudioPage: Triggering initial code generation for prompt:', prompt);
      generateCode(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]); // Intentionally omit generateCode to prevent re-runs

  // Poll for URL updates if we don't have a URL yet
  useEffect(() => {
    if (!sandboxId || appUrl) return;

    const pollForUrl = async () => {
      try {
        const { data, error } = await supabase
          .from('projects')
          .select('project_url, sandbox_id')
          .eq('sandbox_id', sandboxId)
          .single();

        if (!error && data) {
          if (data.project_url) {
            console.log('Found project URL:', data.project_url);
            setAppUrl(data.project_url);
          }
          
          // Check if sandbox_id changed (from temp to real)
          if (data.sandbox_id !== sandboxId && !data.sandbox_id.startsWith('temp_')) {
            console.log('Sandbox ID changed, redirecting to:', data.sandbox_id);
            navigate(`/studio/${data.sandbox_id}`, { replace: true });
          }
        }
      } catch (error) {
        console.error('Error polling for URL:', error);
      }
    };

    // Poll every 2 seconds
    const interval = setInterval(pollForUrl, 2000);

    return () => clearInterval(interval);
  }, [sandboxId, appUrl, navigate]);

  // Auto-save project state when it changes
  useEffect(() => {
    const saveProjectState = async () => {
      if (!sandboxId || isLoading) return;

      const projectState = {
        appUrl,
        progress,
        statusMessage,
        logs,
        traces
      };

      try {
        await supabase
          .from('projects')
          .update({ project_state: projectState })
          .eq('sandbox_id', sandboxId);
      } catch (error) {
        console.error('Error saving project state:', error);
      }
    };

    saveProjectState();
  }, [sandboxId, appUrl, progress, statusMessage, logs, traces, isLoading]);

  // Handle iframe reload when appUrl changes with simple delay
  useEffect(() => {
    if (appUrl) {
      // Wait 2 seconds before loading iframe
      setTimeout(() => {
        const iframe = document.querySelector('.website-iframe') as HTMLIFrameElement;
        if (iframe) {
          iframe.src = appUrl;
        }
      }, 2000);
    }
  }, [appUrl]);


  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      generateCode();
    }
  };

  const handleRefreshPage = () => {
    const iframe = document.querySelector('.website-iframe') as HTMLIFrameElement;
    if (iframe && appUrl) {
      iframe.src = appUrl + '?t=' + new Date().getTime();
    }
  };

  const handleViewPage = () => {
    if (sandboxId) {
      const sandboxUrl = `https://3000-${sandboxId}.e2b.app`;
      window.open(sandboxUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleViewProject = () => {
    if (repoUrl) {
      window.open(repoUrl, '_blank', 'noopener,noreferrer');
    }
    setGithubDropdownOpen(false);
  };

  const handleGithubDropdownToggle = () => {
    console.log('GitHub dropdown toggle clicked, current state:', githubDropdownOpen);
    setGithubDropdownOpen(!githubDropdownOpen);
  };

  const handleGithubLogin = () => {
    githubService.login();
    // Close dropdown after login attempt
    setGithubDropdownOpen(false);
  };

  const handleGithubLogout = async () => {
    await githubService.logout();
    setGithubUser(null);
    setGithubDropdownOpen(false);
    window.location.reload();
  };

  if (isLoading) {
    return (
      <div className="App">
        <Navbar onCreateRepo={handleCreateRepo} repoId={repoId} repoUrl={repoUrl} onRefreshPage={handleRefreshPage} />
        <div className="container">
          <div className="main-content">
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <p>Loading project...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <Navbar onCreateRepo={handleCreateRepo} repoId={repoId} repoUrl={repoUrl} onRefreshPage={handleRefreshPage} />
      
      <div className="two-pane-container">
        <div className="chat-pane">
          <div className="chat-content">
            {/* Chat History */}
            <div className="chat-history">
              {chatHistory.map((message, index) => (
                <div key={index} className={`chat-message ${message.type === 'user' ? 'user-message' : 'agent-message'}`}>
                  <div className="message-content">
                    {message.type === 'agent' ? (
                      <div className="markdown-content">
                        <ReactMarkdown 
                          remarkPlugins={[remarkGfm]}
                        >
                          {message.content}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      message.content
                    )}
                  </div>
                </div>
              ))}
            </div>

            {isGenerating && (
              <ProgressSection
                progress={progress}
                statusMessage={statusMessage}
                logs={logs}
              />
            )}

            <TraceSection
              traces={traces}
              isGenerating={isGenerating}
            />

            {/* New Message Input at Bottom */}
            <div className="chat-input-bottom">
              <InputSection
                prompt={prompt}
                setPrompt={setPrompt}
                onGenerate={generateCode}
                onKeyPress={handleKeyPress}
                isGenerating={isGenerating}
                placeholder="ask likeable..."
              />
            </div>
          </div>
        </div>

        <div className="website-pane">
          <div className="h-full flex flex-col">
            <div style={{padding: '16px', borderBottom: '1px solid #e5e7eb'}}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                flexWrap: 'nowrap',
                overflow: 'visible'
              }}>
                <button
                  onClick={() => {
                    setTabState('demo');
                    if (Object.keys(codeFiles).length === 0 && codeGeneratorRef.current?.getCurrentSandbox()) {
                      fetchCodeFiles();
                    }
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '500',
                    border: '1px solid #d1d5db',
                    backgroundColor: tabState === 'demo' ? 'white' : '#f3f4f6',
                    color: tabState === 'demo' ? '#111827' : '#6b7280',
                    cursor: 'pointer',
                    flexShrink: 0,
                    whiteSpace: 'nowrap'
                  }}
                >
                  <EyeIcon style={{width: '16px', height: '16px', marginRight: '8px'}} />
                  Demo
                </button>
                
                <button
                  onClick={() => {
                    setTabState('code');
                    if (Object.keys(codeFiles).length === 0 && codeGeneratorRef.current?.getCurrentSandbox()) {
                      fetchCodeFiles();
                    }
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: '500',
                    border: '1px solid #d1d5db',
                    backgroundColor: tabState === 'code' ? 'white' : '#f3f4f6',
                    color: tabState === 'code' ? '#111827' : '#6b7280',
                    cursor: 'pointer',
                    flexShrink: 0,
                    whiteSpace: 'nowrap'
                  }}
                >
                  <CodeIcon style={{width: '16px', height: '16px', marginRight: '8px'}} />
                  Code
                </button>
                
                <div style={{flex: '1', minWidth: '20px'}}></div>
                
                <button
                  onClick={handleViewPage}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '500',
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: 'rgb(73, 73, 73)',
                    cursor: 'pointer',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                    textShadow: '0 1px 2px rgba(0, 0, 0, 0.1)',
                    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.1)',
                    transition: 'all 0.3s ease'
                  }}
                  title="View page in new tab"
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(0, 0, 0, 0.15)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.15)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.1)';
                  }}
                >
                  <ExternalLink style={{width: '16px', height: '16px', marginRight: '8px'}} />
                  View Page
                </button>
                
                <button
                  onClick={handleRefreshPage}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: '500',
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: 'rgb(73, 73, 73)',
                    cursor: 'pointer',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                    textShadow: '0 1px 2px rgba(0, 0, 0, 0.1)',
                    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.1)',
                    transition: 'all 0.3s ease'
                  }}
                  title="Refresh page"
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.25)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(0, 0, 0, 0.15)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.15)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.1)';
                  }}
                >
                  <RefreshCw style={{width: '16px', height: '16px', marginRight: '8px'}} />
                  Refresh
                </button>
                
                <div className="github-section" ref={githubDropdownRef}>
                  <button 
                    className={`nav-btn github-btn ${githubDropdownOpen ? 'active' : ''}`}
                    onClick={handleGithubDropdownToggle}
                    title={githubUser ? `Connected as ${githubUser.login}` : "Connect GitHub for repository features"}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                    </svg>
                    GitHub
                    <svg 
                      width="12" 
                      height="12" 
                      viewBox="0 0 24 24" 
                      fill="none" 
                      stroke="currentColor" 
                      strokeWidth="2"
                      className={`dropdown-arrow ${githubDropdownOpen ? 'open' : ''}`}
                    >
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </button>
                  
                  {githubDropdownOpen && (
                    <div className="github-dropdown">
                      {githubUser ? (
                        <>
                          <div className="dropdown-header">
                            <div className="user-info">
                              {githubUser.avatar_url && (
                                <img src={githubUser.avatar_url} alt={githubUser.login} className="user-avatar" />
                              )}
                              <div className="user-details">
                                <div className="username">@{githubUser.login}</div>
                                {githubUser.name && <div className="display-name">{githubUser.name}</div>}
                              </div>
                            </div>
                            <div className="connected-status">
                              <span className="status-dot"></span>
                              Connected
                            </div>
                          </div>
                          
                          {repoId ? (
                            <>
                              <button className="dropdown-item" onClick={handleViewProject}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
                                </svg>
                                View Repository
                              </button>
                              <div className="dropdown-divider"></div>
                            </>
                          ) : (
                            <>
                              <button 
                                className="dropdown-item"
                                onClick={handleCreateRepo}
                                disabled={isCreatingRepo}
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <circle cx="12" cy="12" r="10"></circle>
                                  <line x1="12" y1="8" x2="12" y2="16"></line>
                                  <line x1="8" y1="12" x2="16" y2="12"></line>
                                </svg>
                                {isCreatingRepo ? 'Creating Repository...' : 'Create Repository'}
                              </button>
                              <div className="dropdown-divider"></div>
                            </>
                          )}
                          
                          <button className="dropdown-item disconnect-item" onClick={handleGithubLogout}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                              <polyline points="16 17 21 12 16 7"></polyline>
                              <line x1="21" y1="12" x2="9" y2="12"></line>
                            </svg>
                            Disconnect GitHub
                          </button>
                        </>
                      ) : (
                        <button className="dropdown-item connect-item" onClick={handleGithubLogin}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                          </svg>
                          Connect GitHub
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {tabState === 'demo' ? (
              <div className="flex-1 m-0 mt-0 overflow-hidden bg-white flex flex-col">
                {appUrl && appUrl !== '' ? (
                  <iframe
                    src={appUrl}
                    className="website-iframe w-full h-full border-0 flex-1"
                    title="Generated Website"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  />
                ) : (
                  <div 
                    className="flex-1 bg-gray-50" 
                    style={{
                      width: '100%',
                      height: '80vh',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <div 
                      style={{
                        textAlign: 'center',
                        color: '#6b7280'
                      }}
                    >
                      <p style={{ fontSize: '25px', fontWeight: '500', margin: '0 0 4px 0', color: '#6b7280' }}>Creating your sandbox...</p>
                      <p style={{ fontSize: '14px', color: '#6b7280', margin: '0' }}>This may take a few moments</p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 m-0 overflow-hidden bg-white">
                {Object.keys(codeFiles).length > 0 ? (
                  <div className="h-full">
                    <FileExplorer files={codeFiles} />
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center bg-gray-50">
                    <div className="text-center text-gray-500">
                      <h3 className="text-sm font-medium text-gray-700">No Code Files Yet</h3>
                      <p className="text-xs text-gray-500 mt-1">Generate code to see your files here</p>
                      <p className="text-xs text-gray-400 mt-2">Files count: {Object.keys(codeFiles).length}</p>
                      <p className="text-xs text-gray-400">Sandbox available: {codeGeneratorRef.current?.getCurrentSandbox() ? 'Yes' : 'No'}</p>
                      <p className="text-xs text-gray-400">E2B API Key: {process.env.REACT_APP_E2B_API_KEY ? 'Present' : 'Missing'}</p>
                      <p className="text-xs text-gray-400">Anthropic API Key: {process.env.REACT_APP_ANTHROPIC_API_KEY ? 'Present' : 'Missing'}</p>
                      <button 
                        onClick={() => {
                          console.log('[StudioPage] Manual refresh files clicked');
                          fetchCodeFiles();
                        }}
                        className="mt-4 px-4 py-2 bg-blue-500 text-white text-xs rounded hover:bg-blue-600 transition-colors"
                      >
                        Connect & Refresh Files
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}