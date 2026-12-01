// Inline robot portraits. Same white head and dark visor as the 3D office.
export function robotAvatar(agent) {
  const accent = agent.accent;
  return `<svg class="bot" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="20" y="36" width="24" height="16" rx="6" fill="#e7eef8"/>
    <rect x="12" y="12" width="40" height="30" rx="12" fill="#f7f9fc"/>
    <rect x="18" y="20" width="28" height="12" rx="6" fill="#141a24"/>
    <circle cx="27" cy="26" r="2.3" fill="${accent}"/>
    <circle cx="37" cy="26" r="2.3" fill="${accent}"/>
    ${propMarkup(agent.id, accent)}
  </svg>`;
}

function propMarkup(id, accent) {
  switch (id) {
    case "dashen":
      return `<path d="M30 36 h4 l2 16 h-8 z" fill="#ffd15c"/>
        <path d="M32 40 l3 4 h-6 z" fill="#1a2744"/>`;
    case "secretary":
      return `<rect x="42" y="32" width="14" height="18" rx="2" fill="#f7f1ff" stroke="${accent}" stroke-width="1.5"/>
        <path d="M42 36 h14" stroke="#ffd15c" stroke-width="2"/>
        <path d="M45 41 h8 M45 45 h6" stroke="#3a2a55" stroke-width="1.2"/>`;
    case "finance":
      return `<rect x="40" y="38" width="16" height="18" rx="2" fill="#12324f" stroke="${accent}" stroke-width="1.4"/>
        <rect x="42" y="40" width="12" height="5" rx="1" fill="${accent}"/>
        <circle cx="44" cy="49" r="1" fill="#d7fff0"/><circle cx="48" cy="49" r="1" fill="#d7fff0"/>
        <circle cx="52" cy="49" r="1" fill="#d7fff0"/><circle cx="44" cy="53" r="1" fill="#d7fff0"/>
        <circle cx="48" cy="53" r="1" fill="#d7fff0"/><circle cx="52" cy="53" r="1" fill="#d7fff0"/>`;
    case "threads_editor":
      return `<path d="M14 18c0-10 8-16 18-16s18 6 18 16" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>
        <rect x="12" y="16" width="8" height="8" rx="2" fill="${accent}"/>
        <rect x="44" y="16" width="8" height="8" rx="2" fill="${accent}"/>`;
    case "sudajiang":
      return `<rect x="44" y="34" width="12" height="16" rx="3" fill="#ff5a7a"/>
        <rect x="46" y="30" width="8" height="5" rx="1.5" fill="#7a2034"/>
        <path d="M47 40 h6 M47 44 h6" stroke="#ffe1e8" stroke-width="1.2"/>`;
    case "job":
      return `<rect x="42" y="34" width="14" height="18" rx="2" fill="#e8f8ff" stroke="${accent}" stroke-width="1.6"/>
        <path d="M45 39 h8 M45 43 h8 M45 47 h5" stroke="#1a3c55" stroke-width="1.2"/>`;
    case "claude":
      return `<path d="M16 20c0-8 7-14 16-14s16 6 16 14" fill="none" stroke="${accent}" stroke-width="3.2" stroke-linecap="round"/>
        <rect x="10" y="18" width="8" height="10" rx="3" fill="${accent}"/>
        <rect x="46" y="18" width="8" height="10" rx="3" fill="${accent}"/>
        <rect x="40" y="44" width="16" height="10" rx="2" fill="#2a211c" stroke="${accent}" stroke-width="1.4"/>`;
    case "dip_sauce":
      return `<ellipse cx="50" cy="48" rx="8" ry="3.2" fill="#fff4c2" stroke="${accent}" stroke-width="1.4"/>
        <rect x="46" y="32" width="8" height="14" rx="3" fill="${accent}"/>
        <rect x="47" y="29" width="6" height="4" rx="1" fill="#fff7d0"/>`;
    case "restaurant_ai":
      return `<rect x="42" y="32" width="14" height="20" rx="1.5" fill="#f4f7ff" stroke="${accent}" stroke-width="1.4"/>
        <path d="M45 37 h8 M45 41 h8 M45 45 h6" stroke="#24324a" stroke-width="1.2"/>
        <path d="M45 49 h5" stroke="${accent}" stroke-width="1.6"/>`;
    default:
      return "";
  }
}
