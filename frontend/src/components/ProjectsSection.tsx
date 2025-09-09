import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '../lib/supabase.ts';

interface Project {
  id: string;
  name: string;
  description?: string;
  status: string;
  sandbox_id?: string;
  project_url?: string;
  'gh - repo - id'?: string;
  user_id: string;
  created_at: string;
  updated_at: string;
}

const ProjectsSection = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProjects = async () => {
      // Only fetch projects if user is authenticated
      if (!user) {
        setProjects([]);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        console.log('Fetching projects for user ID:', user.id);
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .eq('user_id', user.id) // Filter by current user's ID
          .order('created_at', { ascending: false });

        if (error) {
          throw error;
        }

        setProjects(data || []);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching projects:', err);
        if (err && typeof err === 'object' && 'details' in err) {
          console.error('Error details:', {
            message: (err as any).message,
            details: (err as any).details,
            hint: (err as any).hint,
            code: (err as any).code
          });
        }
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [user]); // Re-fetch when user changes

  const handleProjectClick = async (project: Project) => {
    if (project.sandbox_id) {
      navigate(`/studio/${project.sandbox_id}`);
    }
  };

  // Don't show anything for unauthenticated users
  if (!user) {
    return null;
  }

  if (loading) {
    return (
      <div className="projects-section">
        <div className="projects-header">
          <h2>My Projects</h2>
        </div>
        <div className="loading">Loading projects...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="projects-section">
        <div className="projects-header">
          <h2>My Projects</h2>
        </div>
        <div className="error">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="projects-section">
      <div className="projects-header">
        <h2>My Projects</h2>
      </div>
      
      <div className="projects-grid">
        {projects.map((project) => (
          <div 
            key={project.id} 
            className={`project-card ${project.sandbox_id ? 'clickable' : ''}`}
            onClick={() => handleProjectClick(project)}
          >
            <div className="project-preview">
              <div className="preview-placeholder">
                <div className="preview-content">
                  <div className="preview-line"></div>
                  <div className="preview-line short"></div>
                  <div className="preview-button"></div>
                </div>
              </div>
            </div>
            
            
            <div className="project-info">
              <h3 className="project-name">{project.name}</h3>
              
              {project.description && (
                <p className="project-description">{project.description}</p>
              )}
              <div className="project-actions">
                {project.sandbox_id && (
                  <button 
                    className="studio-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleProjectClick(project);
                    }}
                  >
                    Open Studio
                  </button>
                )}
                {project.project_url && (
                  <a 
                    href={project.project_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="project-url"
                    onClick={(e) => e.stopPropagation()}
                  >
                    View Live
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProjectsSection;