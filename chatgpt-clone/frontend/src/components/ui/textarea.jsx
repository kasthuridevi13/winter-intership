import React from "react";
export const Textarea = React.forwardRef((props, ref) => <textarea ref={ref} className={`ui-textarea ${props.className || ""}`} {...props}/>);
Textarea.displayName = "Textarea"; export default Textarea;
