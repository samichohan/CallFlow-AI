"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TabsProps {
  children: React.ReactNode;
  value?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  className?: string;
}

const Tabs = ({ children, value, onValueChange, defaultValue, className, ...props }: TabsProps) => {
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue || "");
  const controlled = value !== undefined;
  const currentValue = controlled ? value : uncontrolledValue;
  
  const handleValueChange = (newValue: string) => {
    if (!controlled) {
      setUncontrolledValue(newValue);
    }
    onValueChange?.(newValue);
  };
  
  return (
    <div {...props} className={className}>
      {React.Children.map(children, (child) => {
        if (!React.isValidElement(child)) return child;
        
        // Pass value and onValueChange to TabsList, TabsTrigger, TabsContent
        if (child.type === TabsList) {
          return React.cloneElement(child, { value: currentValue, onValueChange: handleValueChange });
        }
        if (child.type === TabsTrigger) {
          return React.cloneElement(child, { value: child.props.value, onValueChange: handleValueChange });
        }
        if (child.type === TabsContent) {
          return React.cloneElement(child, { value: child.props.value, activeValue: currentValue });
        }
        return child;
      })}
    </div>
  );
};

const TabsList = ({ children, ...props }: React.ComponentProps<"div">) => {
  return (
    <div
      {...props}
      className={cn(
        "inline-flex h-10 items-center justify-center rounded-md bg-secondary p-1 text-secondary-foreground",
        props.className
      )}
    >
      {children}
    </div>
  );
};

interface TabsTriggerProps extends React.ComponentProps<"button"> {
  value: string;
  onValueChange?: (value: string) => void;
}

const TabsTrigger = ({ className, children, value, onValueChange, ...props }: TabsTriggerProps) => {
  return (
    <button
      {...props}
      value={value}
      onClick={() => onValueChange?.(value)}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm",
        className
      )}
    >
      {children}
    </button>
  );
};

interface TabsContentProps extends React.ComponentProps<"div"> {
  value: string;
  activeValue?: string;
}

const TabsContent = ({ children, value, activeValue, ...props }: TabsContentProps) => {
  // activeValue is passed from the parent Tabs component via cloneElement
  const currentValue = activeValue || "";
  return (
    <div
      {...props}
      className={cn(
        "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        props.className
      )}
      hidden={currentValue !== value}
    >
      {children}
    </div>
  );
};

export { Tabs, TabsList, TabsTrigger, TabsContent };
