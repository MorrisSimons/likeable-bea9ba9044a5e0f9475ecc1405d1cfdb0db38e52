import React from 'react';

interface InputSectionProps {
  prompt: string;
  setPrompt: (value: string) => void;
  onGenerate: () => void;
  onKeyPress: (e: React.KeyboardEvent) => void;
  isGenerating: boolean;
  placeholder?: string;
}

const InputSection: React.FC<InputSectionProps> = ({
  prompt,
  setPrompt,
  onGenerate,
  onKeyPress,
  isGenerating,
  placeholder = "What would you like to build?"
}) => {
  return (
    <div className="input-container">
      <div className="input-wrapper">
        <input 
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyPress={onKeyPress}
          placeholder={placeholder}
          className="chat-input"
        />
        <button 
          className="send-btn"
          onClick={onGenerate}
          disabled={isGenerating || !prompt.trim()}
        >
          {isGenerating ? '⏳' : '↗'}
        </button>
      </div>
    </div>
  );
};

export default InputSection;