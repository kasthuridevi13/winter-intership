export function DropdownMenu({ children }) { return <div className="ui-dropdown">{children}</div>; }
export function DropdownMenuTrigger({ children, ...props }) { return <button {...props}>{children}</button>; }
export function DropdownMenuContent({ children }) { return <div className="ui-dropdown-content">{children}</div>; }
export function DropdownMenuItem({ children, ...props }) { return <button className="ui-dropdown-item" {...props}>{children}</button>; }
