import { 
  ChevronRightIcon, 
  FileIcon, 
  FolderIcon,
  FileTextIcon,
  CodeIcon,
  ImageIcon,
  SettingsIcon,
  PackageIcon
} from "lucide-react";

import { TreeItem } from "../../types/file-explorer";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../ui/collapsible";

// Function to get file type from filename
const getFileType = (filename: string): string => {
  const extension = filename.split('.').pop()?.toLowerCase();
  return extension || 'unknown';
};

// Function to get appropriate icon for file type
const getFileIcon = (filename: string) => {
  const extension = filename.split('.').pop()?.toLowerCase();
  
  switch (extension) {
    case 'tsx':
    case 'ts':
    case 'jsx':
    case 'js':
      return CodeIcon;
    case 'css':
    case 'scss':
    case 'sass':
      return FileTextIcon;
    case 'html':
    case 'htm':
      return FileTextIcon;
    case 'json':
    case 'yaml':
    case 'yml':
      return SettingsIcon;
    case 'md':
    case 'txt':
      return FileTextIcon;
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'gif':
    case 'svg':
      return ImageIcon;
    case 'package.json':
    case 'package-lock.json':
      return PackageIcon;
    case 'config.js':
    case 'config.ts':
    case 'eslint.config.js':
    case 'tailwind.config.js':
    case 'tailwind.config.ts':
    case 'vite.config.js':
    case 'vite.config.ts':
    case 'postcss.config.js':
      return SettingsIcon;
    case 'gitignore':
    case 'env':
    case 'env.local':
      return FileTextIcon;
    default:
      return FileIcon;
  }
};

interface TreeViewProps {
  data: TreeItem[];
  value?: string | null;
  onSelect?: (filePath: string) => void;
}

const TreeView = ({ data, onSelect, value }: TreeViewProps) => {
  return (
    <div className="file-tree-wrapper">
      <div className="file-tree-header">
        <span className="file-tree-title">Files</span>
      </div>
      <div className="file-tree-content">
        {data.map((item, index) => (
          <Tree
            key={index}
            item={item}
            selectedValue={value}
            onSelect={onSelect}
            parentPath=""
          />
        ))}
      </div>
    </div>
  );
};

interface TreeProps {
  item: TreeItem;
  selectedValue?: string | null;
  onSelect?: (value: string) => void;
  parentPath: string;
}

const Tree = ({ item, parentPath, onSelect, selectedValue }: TreeProps) => {
  const [name, ...items] = Array.isArray(item) ? item : [item];
  const currentPath = parentPath ? `${parentPath}/${name}` : name;

  if (!items.length) {
    // it's a file
    const isSelected = selectedValue === currentPath;
    const fileType = getFileType(name);
    const FileIconComponent = getFileIcon(name);

    return (
      <div
        className={`file-item ${isSelected ? 'selected' : ''}`}
        onClick={() => onSelect?.(currentPath)}
        data-file-type={fileType}
      >
        <FileIconComponent className="file-icon" />
        <span className="file-name">{name}</span>
      </div>
    );
  }

  // It's a folder
  return (
    <div className="folder-container">
      <Collapsible
        className="folder-collapsible"
        defaultOpen
      >
        <CollapsibleTrigger asChild>
          <div className="folder-item">
            <ChevronRightIcon className="chevron-icon" />
            <FolderIcon className="folder-icon" />
            <span className="folder-name">{name}</span>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="folder-content">
            {items.map((subItem, index) => (
              <Tree
                key={index}
                item={subItem}
                selectedValue={selectedValue}
                onSelect={onSelect}
                parentPath={currentPath}
              />
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};

export { TreeView };
