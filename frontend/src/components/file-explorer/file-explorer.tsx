import { Fragment, useCallback, useMemo, useState } from "react";

import { convertFilesToTreeItems } from "../../lib/utils";
import { FileCollection } from "../../types/file-explorer";
import { CodeView } from "../code-view/code-theme";
import { TreeView } from "../tree-view/tree-view";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "../ui/resizable";

function getLanguageFromExtension(filename: string): string {
  const extension = filename.split(".")?.pop()?.toLowerCase();
  
  const languageMap: { [key: string]: string } = {
    'js': 'javascript',
    'jsx': 'jsx',
    'ts': 'typescript',
    'tsx': 'tsx',
    'py': 'python',
    'css': 'css',
    'scss': 'scss',
    'sass': 'sass',
    'html': 'html',
    'htm': 'html',
    'json': 'json',
    'md': 'markdown',
    'yml': 'yaml',
    'yaml': 'yaml',
    'xml': 'xml',
    'sql': 'sql',
    'sh': 'bash',
    'bash': 'bash',
    'zsh': 'bash',
    'fish': 'bash',
    'php': 'php',
    'rb': 'ruby',
    'go': 'go',
    'rs': 'rust',
    'cpp': 'cpp',
    'c': 'c',
    'h': 'c',
    'hpp': 'cpp',
    'java': 'java',
    'kt': 'kotlin',
    'swift': 'swift',
    'dart': 'dart',
    'vue': 'vue',
    'svelte': 'svelte',
    'astro': 'astro'
  };
  
  return languageMap[extension || ''] || 'text';
}

interface FileBreadcrumbProps {
  filePath: string;
}

const FileBreadcrumb = ({ filePath }: FileBreadcrumbProps) => {
  const pathSegments = filePath.split("/");

  return (
    <div className="file-breadcrumb">
      {pathSegments.map((segment, index) => (
        <Fragment key={index}>
          <span className="breadcrumb-segment">{segment}</span>
          {index < pathSegments.length - 1 && (
            <span className="breadcrumb-separator">&gt;</span>
          )}
        </Fragment>
      ))}
    </div>
  );
};

interface FileExplorerProps {
  files: FileCollection;
}

const FileExplorer = ({ files }: FileExplorerProps) => {
  const [selectedFile, setSelectedFile] = useState<string | null>(() => {
    const fileKeys = Object.keys(files);
    return fileKeys.length > 0 ? fileKeys[0] : null;
  });

  const treeData = useMemo(() => {
    return convertFilesToTreeItems(files);
  }, [files]);

  const handleFileSelect = useCallback(
    (filePath: string) => {
      if (files[filePath] && files[filePath].trim() !== '') {
        setSelectedFile(filePath);
      }
    },
    [files]
  );


  return (
    <ResizablePanelGroup direction="horizontal">
      <ResizablePanel defaultSize={30} minSize={20} maxSize={50}>
        <TreeView
          data={treeData}
          value={selectedFile}
          onSelect={handleFileSelect}
        />
      </ResizablePanel>
      <ResizableHandle className="hover:bg-primary transition-colors" />
      <ResizablePanel defaultSize={70} minSize={50}>
        {selectedFile && files[selectedFile] ? (
          <div className="code-editor-panel">
            <FileBreadcrumb filePath={selectedFile} />
            <div className="code-editor-content">
              <CodeView
                code={files[selectedFile]}
                lang={getLanguageFromExtension(selectedFile)}
              />
            </div>
          </div>
        ) : (
          <div className="code-editor-panel flex items-center justify-center text-muted-foreground">
            Select a file to view it&apos;s content
          </div>
        )}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
};

export { FileExplorer };
