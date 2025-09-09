import React from 'react';

interface LogEntry {
  type: 'output' | 'error' | 'info';
  content: string;
  timestamp: number;
}

interface ProgressSectionProps {
  progress: number;
  statusMessage: string;
  logs: LogEntry[];
}

const ProgressSection: React.FC<ProgressSectionProps> = ({
  progress,
  statusMessage,
  logs
}) => {
  return (
    <div className="progress-section">
      <div className="progress-container">
        <div className="progress-header">
          <h3>Generating Your App</h3>
          <span className="progress-percent">{progress}%</span>
        </div>
        <div className="progress-bar">
          <div 
            className="progress-fill" 
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <p className="status-message">{statusMessage}</p>
        
        {logs.length > 0 && (
          <div className="logs-container">
            <div className="logs-header">Output Log:</div>
            <div className="logs-content">
              {logs.slice(-10).map((log, index) => (
                <div key={index} className={`log-entry log-${log.type}`}>
                  {log.content}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProgressSection;