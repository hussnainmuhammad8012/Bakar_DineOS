import React from 'react';
import { cn } from './badge';
import { Modal } from './Modal';

// Very basic wrapper mapping Dialog to the existing Modal
export const DialogContext = React.createContext<{ open: boolean; onOpenChange: (o: boolean) => void }>({ open: false, onOpenChange: () => {} });

export const Dialog = ({ open, onOpenChange, children }: { open: boolean, onOpenChange: (o: boolean) => void, children: React.ReactNode }) => {
  return <DialogContext.Provider value={{ open, onOpenChange }}>{children}</DialogContext.Provider>;
}

export const DialogTrigger = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }>(
  ({ className, asChild, ...props }, ref) => {
    const { onOpenChange } = React.useContext(DialogContext);
    if (asChild) {
      return React.cloneElement(props.children as React.ReactElement, {
        onClick: (e: any) => {
          onOpenChange(true);
          if ((props.children as React.ReactElement).props.onClick) {
            (props.children as React.ReactElement).props.onClick(e);
          }
        }
      });
    }
    return <button ref={ref} className={className} onClick={() => onOpenChange(true)} {...props} />;
  }
)
DialogTrigger.displayName = "DialogTrigger"

export const DialogContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => {
    const { open, onOpenChange } = React.useContext(DialogContext);
    
    // Find Title and Description
    let title = 'Dialog';
    let contentChildren: React.ReactNode[] = [];
    
    React.Children.forEach(children, (child) => {
      if (React.isValidElement(child) && child.type === DialogHeader) {
        React.Children.forEach(child.props.children, (headerChild) => {
           if (React.isValidElement(headerChild) && headerChild.type === DialogTitle) {
               title = (headerChild as React.ReactElement).props.children;
           }
        });
        contentChildren.push(child);
      } else {
        contentChildren.push(child);
      }
    });

    return (
      <Modal isOpen={open} onClose={() => onOpenChange(false)} title={title as string} size="lg">
        <div ref={ref} className={cn("flex flex-col gap-4", className)} {...props}>
          {children}
        </div>
      </Modal>
    )
  }
)
DialogContent.displayName = "DialogContent"

export const DialogHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props} />
  )
)
DialogHeader.displayName = "DialogHeader"

export const DialogFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 pt-4 border-t border-slate-700/60 mt-4", className)} {...props} />
  )
)
DialogFooter.displayName = "DialogFooter"

export const DialogTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3 ref={ref} className={cn("text-lg font-semibold leading-none tracking-tight hidden", className)} {...props} />
  )
)
DialogTitle.displayName = "DialogTitle"

export const DialogDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn("text-sm text-slate-400 mt-2", className)} {...props} />
  )
)
DialogDescription.displayName = "DialogDescription"
