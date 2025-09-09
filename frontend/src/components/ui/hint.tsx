import * as React from "react";
import { cn } from "../../lib/utils";

interface HintProps {
  text: string;
  side?: "top" | "right" | "bottom" | "left";
  children: React.ReactNode;
}

const Hint = ({ text, side = "top", children }: HintProps) => {
  const [isVisible, setIsVisible] = React.useState(false);

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <div
          className={cn(
            "absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg whitespace-nowrap",
            {
              "bottom-full left-1/2 transform -translate-x-1/2 mb-1": side === "top",
              "left-full top-1/2 transform -translate-y-1/2 ml-1": side === "right",
              "top-full left-1/2 transform -translate-x-1/2 mt-1": side === "bottom",
              "right-full top-1/2 transform -translate-y-1/2 mr-1": side === "left",
            }
          )}
        >
          {text}
          <div
            className={cn(
              "absolute w-0 h-0 border-4 border-transparent",
              {
                "top-full left-1/2 transform -translate-x-1/2 border-t-gray-900": side === "top",
                "left-0 top-1/2 transform -translate-y-1/2 border-r-gray-900": side === "right",
                "bottom-full left-1/2 transform -translate-x-1/2 border-b-gray-900": side === "bottom",
                "right-0 top-1/2 transform -translate-y-1/2 border-l-gray-900": side === "left",
              }
            )}
          />
        </div>
      )}
    </div>
  );
};

export { Hint };
