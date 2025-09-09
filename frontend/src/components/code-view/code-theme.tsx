import Prism from "prismjs";
import { useEffect, useRef } from "react";

import "prismjs/components/prism-javascript";
import "prismjs/components/prism-jsx";
import "prismjs/components/prism-python";
import "prismjs/components/prism-tsx";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-css";
import "prismjs/components/prism-json";
import "prismjs/components/prism-markdown";

import "./code-theme.css";

interface CodeViewProps {
  code: string;
  lang: string;
}

const CodeView = ({ code, lang }: CodeViewProps) => {
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (codeRef.current && code) {
      Prism.highlightElement(codeRef.current);
    }
  }, [code, lang]);

  if (!code || code.trim() === '') {
    return (
      <div className="h-full flex items-center justify-center bg-gray-900 text-gray-400">
        <p>No content to display</p>
      </div>
    );
  }

  return (
    <pre className="language-code p-4 h-full overflow-auto max-w-full">
      <code ref={codeRef} className={`language-${lang}`}>
        {code}
      </code>
    </pre>
  );
};

export { CodeView };
