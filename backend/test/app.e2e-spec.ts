import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('App (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET) returns service metadata', async () => {
    const response = await request(app.getHttpServer()).get('/').expect(200);
    expect(response.body.data).toMatchObject({
      name: 'moneda-api',
      documentation: '/docs',
      health: '/health',
    });
  });

  it('/health (GET) reports liveness', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(response.body.status).toBe('ok');
  });

  afterAll(async () => {
    await app.close();
  });
});
