import React from 'react';
import { cn } from './badge';

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn(
          "mb-1 block text-sm font-medium text-slate-300",
          className
        )}
        {...props}
      />
    );
  }
);
Label.displayName = "Label";
