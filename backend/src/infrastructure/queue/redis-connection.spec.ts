import { redisConnectionFromUrl } from './redis-connection.js';

describe('redisConnectionFromUrl', () => {
  it('parses credentials, host, port and database from a redis URL', () => {
    expect(redisConnectionFromUrl('redis://user:pass@localhost:6380/3')).toEqual({
      host: 'localhost',
      port: 6380,
      username: 'user',
      password: 'pass',
      db: 3,
    });
  });

  it('uses default port and database when they are omitted', () => {
    expect(redisConnectionFromUrl('redis://localhost')).toEqual({
      host: 'localhost',
      port: 6379,
      username: undefined,
      password: undefined,
      db: 0,
    });
  });

  it('enables TLS for rediss URLs', () => {
    expect(redisConnectionFromUrl('rediss://cache.example.com/2')).toEqual({
      host: 'cache.example.com',
      port: 6379,
      username: undefined,
      password: undefined,
      db: 2,
      tls: {},
    });
  });

  it('passes percent-encoded credentials through for non-special schemes', () => {
    expect(redisConnectionFromUrl('redis://user%40mail:p%3Ass@localhost:6379/0')).toMatchObject({
      username: 'user%40mail',
      password: 'p%3Ass',
    });
  });
});
