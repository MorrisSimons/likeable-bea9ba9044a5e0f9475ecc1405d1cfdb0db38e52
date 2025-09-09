export interface FileCollection {
  [filePath: string]: string;
}

export type TreeItem = string | [string, ...TreeItem[]];

export interface FileExplorerProps {
  files: FileCollection;
}

export interface CodeViewProps {
  code: string;
  lang: string;
}

export interface TreeViewProps {
  data: TreeItem[];
  value?: string | null;
  onSelect?: (filePath: string) => void;
}

export interface TreeProps {
  item: TreeItem;
  selectedValue?: string | null;
  onSelect?: (value: string) => void;
  parentPath: string;
}

export interface FileBreadcrumbProps {
  filePath: string;
}

export interface UserControlProps {
  showName?: boolean;
}
