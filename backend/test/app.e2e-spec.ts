import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupSwagger } from '../src/docs/swagger';

describe('App (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupSwagger(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns status ok', () =>
    request(app.getHttpServer()).get('/health').expect(200).expect({ status: 'ok' }));

  it('GET /docs serves Swagger UI', () => request(app.getHttpServer()).get('/docs').expect(200));

  it('GET /docs-json documents /health but hides /metrics', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);

    expect(res.body.paths).toHaveProperty('/health');
    expect(res.body.paths).not.toHaveProperty('/metrics');
  });
});
