import React from "react";
export const Button = React.forwardRef(({ className = "", variant = "default", ...props }, ref) => <button ref={ref} className={`ui-button ${variant} ${className}`} {...props}/>);
Button.displayName = "Button";
export default Button;
