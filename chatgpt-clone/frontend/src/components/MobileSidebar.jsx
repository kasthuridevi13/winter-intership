import { X } from "lucide-react";
import Sidebar from "./Sidebar";

export default function MobileSidebar(props) {
  if (!props.open) return null;
  return <div className="mobile-sidebar-overlay" onClick={props.onClose}>
    <div className="mobile-sidebar-content" onClick={(event) => event.stopPropagation()}>
      <button className="mobile-close icon-button" onClick={props.onClose} aria-label="Close menu"><X size={20}/></button>
      <Sidebar {...props}/>
    </div>
  </div>;
}