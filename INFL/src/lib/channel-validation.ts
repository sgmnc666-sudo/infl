// Campaign channels must not be interchangeable. Only HTTPS links on known hosts
// are accepted; content ownership is verified separately.
export type CampaignChannel = '인스타그램' | '블로그';
const hosts: Record<CampaignChannel, readonly string[]> = {
  '인스타그램': ['www.instagram.com', 'instagram.com'],
  '블로그': ['blog.naver.com', 'm.blog.naver.com'],
};

export function allowedChannel(value: unknown, expected: string) {
  if (!Object.hasOwn(hosts, expected) || typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      hosts[expected as CampaignChannel].includes(url.hostname) &&
      url.pathname.split('/').some(Boolean) ? url.href : null;
  } catch { return null; }
}
