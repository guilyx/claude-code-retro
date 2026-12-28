export type Device = 'phone' | 'computer';

/** Phones and tablets can't open folders or run Claude Code, so they get their own steps. */
export function detectDevice(): Device {
  if (typeof navigator === 'undefined') return 'computer';
  const ua = navigator.userAgent;
  const ipadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) || ipadOS) return 'phone';
  const coarseOnly = window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia?.('(pointer: fine)').matches;
  return coarseOnly ? 'phone' : 'computer';
}

export type OS = 'mac' | 'windows' | 'linux' | 'other';

export function detectOS(): OS {
  if (typeof navigator === 'undefined') return 'other';
  const p = ((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || navigator.userAgent).toLowerCase();
  if (p.includes('mac')) return 'mac';
  if (p.includes('win')) return 'windows';
  if (p.includes('linux') || p.includes('x11') || p.includes('cros')) return 'linux';
  return 'other';
}

/** Where a folder lives, written the way each OS's file picker accepts it when pasted. */
export function folderPath(os: OS, folder: 'claude' | 'downloads'): string {
  const name = folder === 'claude' ? '.claude' : 'Downloads';
  return os === 'windows' ? `%USERPROFILE%\\${name}` : `~/${name}`;
}

/** The keys that open "go to folder" in each OS's file picker. */
export function goToKeys(os: OS): { keys: string[]; then: string } {
  if (os === 'mac') return { keys: ['⌘', '⇧', 'G'], then: 'then ⌘ V, Enter, and Open' };
  if (os === 'windows') return { keys: ['Alt', 'D'], then: 'then Ctrl V, Enter, and Select Folder' };
  return { keys: ['Ctrl', 'L'], then: 'then Ctrl V, Enter, and Select' };
}
