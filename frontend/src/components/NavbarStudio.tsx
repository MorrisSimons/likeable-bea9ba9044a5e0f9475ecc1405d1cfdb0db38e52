import React, { useState, useEffect, useRef } from 'react';
import { githubService, GitHubUser } from '../services/github.ts';

interface NavbarStudioProps {
  repoId?: string;
  repoUrl?: string;
  isCreatingRepo: boolean;
  onCreateRepo: () => Promise<void>;
  onViewProject: () => void;
}

const NavbarStudio: React.FC<NavbarStudioProps> = ({
  repoId,
  repoUrl,
  isCreatingRepo,
  onCreateRepo,
  onViewProject
}) => {
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (githubService.isAuthenticated()) {
      const currentUser = githubService.getUser();
      setUser(currentUser);
      
      githubService.fetchUserDetails().then((detailedUser) => {
        if (detailedUser) {
          setUser(detailedUser);
        }
      });
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogin = () => {
    githubService.login();
  };

  const handleLogout = async () => {
    await githubService.logout();
    setUser(null);
    setDropdownOpen(false);
    window.location.reload();
  };

  const handleCreateRepo = async () => {
    if (!user) return;
    
    setDropdownOpen(false);
    await onCreateRepo();
  };

  const handleViewProject = () => {
    onViewProject();
    setDropdownOpen(false);
  };

  const handleDropdownToggle = () => {
    setDropdownOpen(!dropdownOpen);
  };

  return (
    <div className="github-section" ref={dropdownRef}>
      <button 
        className={`nav-btn github-btn ${dropdownOpen ? 'active' : ''}`}
        onClick={handleDropdownToggle}
        title={user ? `Connected as ${user.login}` : "Connect GitHub for repository features"}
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
          className={`dropdown-arrow ${dropdownOpen ? 'open' : ''}`}
        >
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </button>
      
      {dropdownOpen && (
        <div className="github-dropdown">
          {user ? (
            <>
              <div className="dropdown-header">
                <div className="user-info">
                  {user.avatar_url && (
                    <img src={user.avatar_url} alt={user.login} className="user-avatar" />
                  )}
                  <div className="user-details">
                    <div className="username">@{user.login}</div>
                    {user.name && <div className="display-name">{user.name}</div>}
                  </div>
                </div>
                <div className="connected-status">
                  <span className="status-dot"></span>
                  Connected
                </div>
              </div>
              
              {repoId ? (
                // Show View Repository if repo already exists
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
                // Show Create Repository if no repo exists yet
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
              <button className="dropdown-item disconnect-item" onClick={handleLogout}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                  <polyline points="16 17 21 12 16 7"></polyline>
                  <line x1="21" y1="12" x2="9" y2="12"></line>
                </svg>
                Disconnect GitHub
              </button>
            </>
          ) : (
            <button className="dropdown-item connect-item" onClick={handleLogin}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
              </svg>
              Connect GitHub
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default NavbarStudio;