import * as React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface Props {
    title: string;
    description?: string;
    onClose: () => void;
    children: React.ReactNode;
}

export function HomeDialog({ title, description, onClose, children }: Props) {
    const opener = React.useRef(document.activeElement);

    return (
        <Dialog open onOpenChange={open => !open && onClose()}>
            <DialogContent
                size="md"
                className="home-dialog"
                onCloseAutoFocus={event => {
                    event.preventDefault();
                    if (opener.current instanceof HTMLElement && !document.querySelector('[role="dialog"][data-state="open"]')) opener.current.focus();
                }}
            >
                <DialogHeader>
                    <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
                    <DialogDescription className={description ? 'wrap-anywhere' : 'sr-only'}>{description || title}</DialogDescription>
                </DialogHeader>
                <div className="min-w-0 px-5 py-4 wrap-anywhere">{children}</div>
            </DialogContent>
        </Dialog>
    );
}
