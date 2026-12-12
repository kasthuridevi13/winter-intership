export function InputGroup({ children }) { return <div className="ui-input-group">{children}</div>; }
export function InputGroupAddon({ children }) { return <span>{children}</span>; }
export function InputGroupInput(props) { return <input className="ui-input" {...props}/>; }
