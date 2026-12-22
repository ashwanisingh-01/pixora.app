const DEFAULT_AVATAR_ICON = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="48" fill="%2327272A"/><circle cx="48" cy="36" r="16" fill="%23A1A1AA"/><path d="M20 82 C20 62 32 54 48 54 C64 54 76 62 76 82 Z" fill="%23A1A1AA"/></svg>`;
const MALE_AVATAR_ICON = DEFAULT_AVATAR_ICON;
const FEMALE_AVATAR_ICON = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="48" fill="%233F1D2E"/><circle cx="48" cy="36" r="15" fill="%23FDA4AF"/><path d="M22 82 C22 63 34 55 48 55 C62 55 74 63 74 82 Z" fill="%23FDA4AF"/></svg>`;

function isDefaultAvatar(avatar) {
  if (!avatar || typeof avatar !== "string") return true;
  const trimmed = avatar.trim();
  if (!trimmed) return true;
  return (
    trimmed === DEFAULT_AVATAR_ICON ||
    trimmed === FEMALE_AVATAR_ICON ||
    trimmed.includes("%232563EB") ||
    trimmed.includes("unsplash.com/photo-") ||
    trimmed.includes("images.unsplash")
  );
}

function getAvatarUrl(avatar, gender) {
  if (avatar && typeof avatar === "string") {
    const trimmed = avatar.trim();
    if (
      trimmed &&
      !trimmed.includes("unsplash.com/photo-") &&
      !trimmed.includes("images.unsplash") &&
      !trimmed.includes("%232563EB")
    ) {
      return trimmed;
    }
  }
  return gender === "female" ? FEMALE_AVATAR_ICON : DEFAULT_AVATAR_ICON;
}

export {
  DEFAULT_AVATAR_ICON,
  FEMALE_AVATAR_ICON,
  MALE_AVATAR_ICON,
  getAvatarUrl,
  isDefaultAvatar
};
