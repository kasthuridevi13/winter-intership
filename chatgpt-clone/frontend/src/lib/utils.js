export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function makeTitle(text = "") {
  const clean = text.trim().replace(/\s+/g, " ");
  return clean.length > 34 ? `${clean.slice(0, 34)}…` : clean || "New chat";
}