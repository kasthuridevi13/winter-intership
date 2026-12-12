export function Sheet({ open, children }) { return open ? <div className="ui-sheet">{children}</div> : null; }
export function SheetContent({ children }) { return <div className="ui-sheet-content">{children}</div>; }
export function SheetHeader({ children }) { return <div className="ui-sheet-header">{children}</div>; }
export function SheetTitle({ children }) { return <h2>{children}</h2>; }
