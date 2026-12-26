import { afterEach, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';

import { HealthController } from './health.controller.js';

describe('HealthController HTTP integration', () => {
  let app: NestNodeApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('serves a live health response through the approved NodeAdapter', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();

    const response = await app.inject({
      method: 'GET',
      url: '/health/live',
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload)).toMatchObject({
      status: 'ok',
      service: 'api',
    });
  });
});
