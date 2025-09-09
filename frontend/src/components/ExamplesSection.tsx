import React from 'react';

interface ExampleApp {
  text: string;
}

interface ExamplesSectionProps {
  exampleApps: ExampleApp[];
  onGenerateExample: (text: string) => void;
  isGenerating: boolean;
}

const ExamplesSection: React.FC<ExamplesSectionProps> = ({
  exampleApps,
  onGenerateExample,
  isGenerating
}) => {
  return (
    <div className="examples-section">
      {exampleApps.map((app, index) => (
        <button 
          key={index}
          className="example-btn"
          onClick={() => onGenerateExample(app.text)}
          disabled={isGenerating}
        >
          {app.text}
        </button>
      ))}
    </div>
  );
};

export default ExamplesSection;