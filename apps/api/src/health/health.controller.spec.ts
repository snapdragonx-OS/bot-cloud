import { afterEach, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';

import { HealthController } from './health.controller.js';
import { HealthRuntimeState } from './health-runtime.state.js';

describe('HealthController HTTP integration', () => {
  let app: NestNodeApplication | undefined;
  let runtimeState: HealthRuntimeState;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('serves liveness independently of runtime readiness', async () => {
    runtimeState = new HealthRuntimeState();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthRuntimeState, useValue: runtimeState }],
    }).compile();

    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();

    const live = await app.inject({ method: 'GET', url: '/health/live' });
    const ready = await app.inject({ method: 'GET', url: '/health/ready' });

    expect(live.statusCode).toBe(200);
    expect(JSON.parse(live.payload)).toMatchObject({ status: 'ok', service: 'api' });
    expect(ready.statusCode).toBe(503);
    expect(JSON.parse(ready.payload)).toMatchObject({ status: 'not_ready', service: 'api' });
  });

  it('keeps process readiness separate from Master Bot readiness and resets its boundary on shutdown', () => {
    runtimeState = new HealthRuntimeState();
    runtimeState.setProcessReady(true);
    const boundary = runtimeState.getProcessReadyBoundaryMs();

    expect(runtimeState.isProcessReady()).toBe(true);
    expect(boundary).toEqual(expect.any(Number));
    expect(runtimeState.isReady()).toBe(false);

    runtimeState.setMasterBotReady(true);
    expect(runtimeState.isReady()).toBe(true);

    runtimeState.setProcessReady(false);
    expect(runtimeState.isProcessReady()).toBe(false);
    expect(runtimeState.getProcessReadyBoundaryMs()).toBeUndefined();
    expect(runtimeState.isReady()).toBe(false);
  });

  it('reports readiness only after the runtime is connected', async () => {
    runtimeState = new HealthRuntimeState();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthRuntimeState, useValue: runtimeState }],
    }).compile();

    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();

    runtimeState.setReady(true);
    const response = await app.inject({ method: 'GET', url: '/health/ready' });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload)).toMatchObject({ status: 'ok', service: 'api' });
  });
});
