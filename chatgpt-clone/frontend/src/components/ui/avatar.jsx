export function Avatar({ children, className = "" }) { return <span className={`ui-avatar ${className}`}>{children}</span>; }
export function AvatarFallback({ children }) { return <span>{children}</span>; }
export default Avatar;
