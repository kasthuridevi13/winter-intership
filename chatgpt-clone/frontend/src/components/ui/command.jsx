export function Command({ children }) { return <div className="ui-command">{children}</div>; }
export function CommandInput(props) { return <input className="ui-input" {...props}/>; }
export function CommandList({ children }) { return <div>{children}</div>; }
export function CommandItem({ children, ...props }) { return <button className="ui-command-item" {...props}>{children}</button>; }
