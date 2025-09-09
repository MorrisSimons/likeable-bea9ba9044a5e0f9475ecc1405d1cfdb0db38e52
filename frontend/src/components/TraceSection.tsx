import React from 'react';

interface TraceEntry {
  id: string;
  timestamp: number;
  toolName: string;
  args: string;
  status: 'start' | 'end' | 'error';
  tokenCount?: number;
  errorText?: string;
  duration?: number;
}

interface TraceSectionProps {
  traces: TraceEntry[];
  isGenerating: boolean;
}

const TraceSection: React.FC<TraceSectionProps> = ({ traces, isGenerating }) => {
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const formatDuration = (duration?: number) => {
    if (!duration) return '';
    return `${(duration / 1000).toFixed(1)}s`;
  };

  return (
    <div className="trace-section">
      <div className="trace-container">
        <div className="trace-header">
          <h3>Agent Trace</h3>
          {isGenerating && (
            <div className="trace-status">
              <div className="trace-dot"></div>
              <span>Live</span>
            </div>
          )}
        </div>
        
        <div className="trace-content">
          {traces.length === 0 ? (
            <div className="trace-empty">
              <p>Waiting for agent activity...</p>
            </div>
          ) : (
            <div className="trace-list">
              {traces.map((trace) => (
                <div key={trace.id} className={`trace-entry trace-${trace.status}`}>
                  <div className="trace-time">
                    {formatTime(trace.timestamp)}
                    {trace.duration && (
                      <span className="trace-duration"> ({formatDuration(trace.duration)})</span>
                    )}
                  </div>
                  
                  <div className="trace-tool">
                    <span className="tool-name">{trace.toolName}</span>
                    {trace.args && (
                      <span className="tool-args">({trace.args})</span>
                    )}
                  </div>
                  
                  <div className="trace-status-badge">
                    <span className={`status-${trace.status}`}>
                      {trace.status === 'start' ? '▶' : trace.status === 'end' ? '✓' : '✗'}
                    </span>
                  </div>
                  
                  {trace.tokenCount && (
                    <div className="trace-tokens">
                      {trace.tokenCount} tokens
                    </div>
                  )}
                  
                  {trace.errorText && (
                    <div className="trace-error">
                      {trace.errorText}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TraceSection;
