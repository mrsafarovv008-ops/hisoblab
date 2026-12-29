export function buildTelegramShareUrl(
  displayName: string,
  score: number,
  contextLabel = 'HisobLab matematika natijam',
): string {
  // Strictly share ONLY display name and score (never email, phone, or private IDs)
  const safeName = (displayName || "O'quvchi").trim().slice(0, 50);
  const safeScore = Math.max(0, Math.round(Number(score) || 0));
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const text = `${safeName} — ${contextLabel}: ${safeScore} ball! Sen ham sinab ko'r:`;
  return `https://t.me/share/url?url=${encodeURIComponent(origin)}&text=${encodeURIComponent(text)}`;
}

export function buildDuelInviteUrl(joinCode: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?duel=${encodeURIComponent(joinCode.trim().toUpperCase())}`;
}

export function buildTeacherInviteUrl(teacherUid: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?teacher=${encodeURIComponent(teacherUid)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
