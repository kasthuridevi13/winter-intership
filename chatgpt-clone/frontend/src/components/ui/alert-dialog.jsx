export function AlertDialog({ open, children }) { return open ? <div className="ui-dialog-backdrop"><div className="ui-dialog">{children}</div></div> : null; }
export function AlertDialogContent({ children }) { return <div>{children}</div>; }
export function AlertDialogTitle({ children }) { return <h2>{children}</h2>; }
export function AlertDialogAction({ children, ...props }) { return <button {...props}>{children}</button>; }
export function AlertDialogCancel({ children, ...props }) { return <button {...props}>{children}</button>; }
