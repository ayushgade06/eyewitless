/** Rules the main process enforces. Kept free of Electron so they can be tested. */

/** The camera, and only the camera, and only for our own page. */
export function mayUse(permission: string, mediaTypes: readonly string[] | undefined, url: string, ownPage: string): boolean {
  return permission === 'media' && mediaTypes?.length === 1 && mediaTypes[0] === 'video' && sameFile(url, ownPage);
}

/** Electron reports the page as a file URL, sometimes only its origin. */
export function sameFile(url: string, ownPage: string): boolean {
  const bare = url.split(/[?#]/)[0];
  return bare === ownPage || bare === 'file:///';
}

const LINKS = ['https://physiology.presagetech.com/', 'https://presagetech.com/legal/terms-of-service'];
export const mayOpen = (url: string): boolean => LINKS.includes(url);

export const cleanKey = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const k = v.trim();
  return k.length > 0 && k.length <= 512 && !/\s/.test(k) ? k : null;
};
