import { Moon, Sun } from "lucide-react";

export default function ThemeToggle({ theme, setTheme }) {
  return <button className="icon-button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} title="Toggle theme">
    {theme === "dark" ? <Sun size={19}/> : <Moon size={19}/>}
  </button>;
}