/** A bar's shadow onto the content: "up" from the footer, "down" from the title bar. (`shadow-*` classes only cast down.) */
export const barShadow = (to: "up" | "down") => `0 ${to === "up" ? -2 : 2}px 8px rgba(0, 0, 0, 0.08)`;
