import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { FileCollection, TreeItem } from "../types/file-explorer";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function convertFilesToTreeItems(files: FileCollection): TreeItem[] {
  const tree: { [key: string]: any } = {};

  Object.keys(files).forEach((filePath) => {
    const parts = filePath.split("/");
    let current = tree;

    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        // It's a file
        current[part] = part;
      } else {
        // It's a directory
        if (!current[part]) {
          current[part] = {};
        }
        current = current[part];
      }
    });
  });

  return convertObjectToTreeItems(tree);
}

function convertObjectToTreeItems(obj: any): TreeItem[] {
  const items: TreeItem[] = [];

  Object.keys(obj).forEach((key) => {
    const value = obj[key];
    if (typeof value === "string") {
      // It's a file
      items.push(key);
    } else {
      // It's a directory
      const subItems = convertObjectToTreeItems(value);
      items.push([key, ...subItems]);
    }
  });

  return items;
}
