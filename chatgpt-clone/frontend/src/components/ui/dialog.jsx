export function Dialog({ open, children }) { return open ? <div className="ui-dialog-backdrop"><div className="ui-dialog">{children}</div></div> : null; }
export function DialogContent({ children }) { return <div>{children}</div>; }
export function DialogHeader({ children }) { return <div>{children}</div>; }
export function DialogTitle({ children }) { return <h2>{children}</h2>; }
export function DialogDescription({ children }) { return <p>{children}</p>; }
