import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@clerk/clerk-react';
import Navbar from '../components/Navbar.tsx';
import HeroSection from '../components/HeroSection.tsx';
import InputSection from '../components/InputSection.tsx';
import ExamplesSection from '../components/ExamplesSection.tsx';
import ProjectsSection from '../components/ProjectsSection.tsx';
import { supabase } from '../lib/supabase.ts';

export default function LandingPage() {
  const navigate = useNavigate();
  const { user } = useUser();
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [projectsRefreshKey, setProjectsRefreshKey] = useState(0);

  // Save project to Supabase
  const saveProjectToSupabase = async (prompt: string, sandboxId: string, projectUrl: string) => {
    // Require user to be authenticated
    if (!user) {
      console.error('User must be authenticated to save projects');
      return null;
    }

    try {
      const { data, error } = await supabase
        .from('projects')
        .insert({
          name: 'Project Name', // Mock data as requested
          description: prompt, // First prompt as description
          sandbox_id: sandboxId,
          project_url: projectUrl,
          status: 'active',
          user_id: user.id, // Associate project with authenticated user
          chat_history: [
            { type: 'user', content: prompt, timestamp: Date.now() }
          ]
        })
        .select();

      if (error) {
        console.error('Error saving project to Supabase:', error);
        console.error('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        return null;
      }

      console.log('Project saved successfully:', data);
      setProjectsRefreshKey(prev => prev + 1); // Trigger refresh of ProjectsSection
      return data[0];
    } catch (error) {
      console.error('Error saving project:', error);
      return null;
    }
  };

  const generateCode = async (customPrompt = '') => {
    const actualPrompt = customPrompt || prompt;
    console.log('LandingPage: Creating project with prompt:', actualPrompt);
    
    if (!actualPrompt.trim()) {
      console.log('Empty prompt, returning early');
      return;
    }

    // Require user authentication to create projects
    if (!user) {
      alert('Please sign in to create projects');
      return;
    }

    if (customPrompt) {
      setPrompt(customPrompt);
    }

    // Clear the input
    setPrompt('');

    // Start generating state for UI feedback
    setIsGenerating(true);
    console.log('LandingPage: Starting project creation process');

    try {
      // Create a temporary sandbox ID for immediate navigation
      const tempSandboxId = `temp_${Date.now()}`;
      console.log('LandingPage: Generated temporary sandbox ID:', tempSandboxId);
      
      // Save initial project with temporary ID and navigate immediately
      const initialProject = await saveProjectToSupabase(
        actualPrompt, 
        tempSandboxId, 
        '' // Empty URL initially
      );
      
      if (initialProject) {
        console.log('LandingPage: Project saved, navigating to studio');
        // Navigate to StudioPage - it will handle the actual code generation
        navigate(`/studio/${tempSandboxId}?prompt=${encodeURIComponent(actualPrompt)}`);
        setIsGenerating(false);
      } else {
        console.error('Failed to save initial project');
        alert('Failed to save project');
        setIsGenerating(false);
      }
    } catch (error) {
      console.error('Error in LandingPage generateCode:', error);
      alert('Error creating project: ' + (error instanceof Error ? error.message : 'Unknown error'));
      setIsGenerating(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      generateCode();
    }
  };

  const exampleApps = [
    { text: "Build a hello world pages" },
    { text: "Build a tic tac toe game" },
    { text: "Build a kanban board" },
    { text: "Build a file manager" },
    { text: "Build a YouTube clone" },
    { text: "Build a store page" },
    { text: "Build an Airbnb clone" },
    { text: "Build a Spotify clone" }
  ];

  return (
    <div className="App">
      <Navbar />
      
      <div className="container">
        <div className="main-content">
          <HeroSection />
          
          <InputSection
            prompt={prompt}
            setPrompt={setPrompt}
            onGenerate={() => generateCode()}
            onKeyPress={handleKeyPress}
            isGenerating={isGenerating}
          />
          
          <ExamplesSection
            exampleApps={exampleApps}
            onGenerateExample={generateCode}
            isGenerating={isGenerating}
          />
          
          <ProjectsSection key={projectsRefreshKey} />
        </div>
      </div>
    </div>
  );
}