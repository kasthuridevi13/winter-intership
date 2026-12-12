import React from "react";
export const Input = React.forwardRef((props, ref) => <input ref={ref} className={`ui-input ${props.className || ""}`} {...props}/>);
Input.displayName = "Input"; export default Input;
