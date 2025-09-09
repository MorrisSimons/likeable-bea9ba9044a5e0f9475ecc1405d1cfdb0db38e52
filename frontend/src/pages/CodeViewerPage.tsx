import React from "react";
import { FileExplorer } from "../components";
import { FileCollection } from "../types/file-explorer";

// Sample files for demonstration
const sampleFiles: FileCollection = {
  "src/App.tsx": `import React from 'react';
import { FileExplorer } from './components';

function App() {
  return (
    <div className="App">
      <FileExplorer files={files} />
    </div>
  );
}

export default App;`,
  "src/components/Button.tsx": `import React from 'react';

interface ButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary';
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  onClick, 
  variant = 'primary' 
}) => {
  return (
    <button 
      className={\`btn btn-\${variant}\`}
      onClick={onClick}
    >
      {children}
    </button>
  );
};`,
  "src/utils/helpers.ts": `export const formatDate = (date: Date): string => {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};`,
  "package.json": `{
  "name": "my-app",
  "version": "0.1.0",
  "private": true,
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "typescript": "^4.9.5"
  },
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "test": "react-scripts test"
  }
}`,
  "README.md": `# My App

This is a sample application built with React and TypeScript.

## Features

- File explorer with syntax highlighting
- Code viewer with multiple language support
- Responsive design

## Getting Started

\`\`\`bash
npm install
npm start
\`\`\`

## Technologies Used

- React
- TypeScript
- Tailwind CSS
- Prism.js for syntax highlighting`,
  "src/styles/main.css": `.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
}

.btn-primary {
  background-color: #007bff;
  color: white;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn:hover {
  opacity: 0.9;
}`
};

const CodeViewerPage: React.FC = () => {
  return (
    <div className="h-screen w-full">
      <div className="h-16 bg-gray-100 dark:bg-gray-800 border-b flex items-center justify-between px-4">
        <h1 className="text-xl font-semibold">Code Viewer & Editor</h1>
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {Object.keys(sampleFiles).length} files
        </div>
      </div>
      <div className="h-[calc(100vh-4rem)]">
        <FileExplorer files={sampleFiles} />
      </div>
    </div>
  );
};

export default CodeViewerPage;
