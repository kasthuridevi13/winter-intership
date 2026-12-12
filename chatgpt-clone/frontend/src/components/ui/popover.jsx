export function Popover({ children }) { return <div className="ui-popover">{children}</div>; }
export function PopoverTrigger({ children, ...props }) { return <button {...props}>{children}</button>; }
export function PopoverContent({ children }) { return <div className="ui-popover-content">{children}</div>; }
