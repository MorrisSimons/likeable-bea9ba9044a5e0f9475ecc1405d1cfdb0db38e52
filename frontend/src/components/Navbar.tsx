import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { 
  SignInButton, 
  SignUpButton, 
  UserButton, 
  SignedIn, 
  SignedOut,
  useUser,
  useAuth
} from '@clerk/clerk-react';
import { githubService, GitHubUser } from '../services/github.ts';

interface NavbarProps {
  onCreateRepo?: () => Promise<void>;
  repoId?: string;
  repoUrl?: string;
  onRefreshPage?: () => void;
}

const Navbar = ({ onCreateRepo, repoId, repoUrl, onRefreshPage }: NavbarProps) => {
  const { user: clerkUser } = useUser();
  const { getToken } = useAuth();
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();
  
  // Check if we're in the Studio page
  const isInStudio = location.pathname.startsWith('/studio/');
  
  // Extract sandbox ID from the URL path
  const sandboxId = isInStudio ? location.pathname.split('/studio/')[1] : null;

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

  return (
    <nav className="navbar">
      <div className="navbar-content">
        <a href="/" className="navbar-brand">
          <img 
            src="/our logo.png" 
            alt="Incredibles Logo" 
            className="brand-icon"
            width="32"
            height="32"
          />
          <span className="brand-text">A Incredible Clone</span>
        </a>
        <div className="navbar-actions">
          <SignedIn>
            <a href="/pricing" className="nav-btn">
              Subscribe to Pro
            </a>
            <div className="clerk-user-section">
              <UserButton 
                appearance={{
                  elements: {
                    avatarBox: "w-8 h-8"
                  }
                }}
              />
            </div>
          </SignedIn>

          <SignedOut>
            <div className="auth-buttons">
              <SignInButton mode="modal">
                <button className="nav-btn signin-btn">
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button className="nav-btn signup-btn">
                  Sign Up
                </button>
              </SignUpButton>
            </div>
          </SignedOut>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;