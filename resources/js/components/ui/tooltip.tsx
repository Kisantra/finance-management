import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const TooltipProvider = TooltipPrimitive.Provider;
const Tooltip = TooltipPrimitive.Root;
const TooltipTrigger = TooltipPrimitive.Trigger;

const TooltipContent = React.forwardRef<
    React.ElementRef<typeof TooltipPrimitive.Content>,
    React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
    <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
            ref={ref}
            sideOffset={sideOffset}
            className={cn(
                'z-50 overflow-hidden rounded-lg bg-ob-invert px-2.5 py-1.5 text-xs text-ob-invert-ink',
                'ob-fade-in',
                className,
            )}
            {...props}
        />
    </TooltipPrimitive.Portal>
));
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

/** Teruskan ref dan event agar tombol juga dapat menjadi pemicu DropdownMenu. */
export const TooltipButton = React.forwardRef<HTMLButtonElement, React.ComponentPropsWithoutRef<typeof Button> & { tip: string }>(
    ({ tip, ...props }, ref) => (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button ref={ref} aria-label={tip} {...props} />
            </TooltipTrigger>
            <TooltipContent>{tip}</TooltipContent>
        </Tooltip>
    ),
);
TooltipButton.displayName = 'TooltipButton';

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
