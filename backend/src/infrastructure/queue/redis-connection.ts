import type { ConnectionOptions } from 'bullmq';

export function redisConnectionFromUrl(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  const dbPath = url.pathname.replace(/^\//, '');

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    username: url.username || undefined,
    password: url.password || undefined,
    db: dbPath ? Number(dbPath) : 0,
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}
