import { getQueueToken } from '@nestjs/bullmq';
import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { type Queue, QueueEvents } from 'bullmq';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { SYSTEM_QUEUE } from '../../src/infra/queue/queue.module.js';
import { WorkerModule } from '../../src/worker.module.js';

describe('worker', () => {
  let worker: INestApplicationContext;
  let events: QueueEvents;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [WorkerModule] }).compile();
    worker = await moduleRef.init();
    events = new QueueEvents(SYSTEM_QUEUE, { connection: { url: inject('redisUrl') } });
    await events.waitUntilReady();
  });
  afterAll(async () => {
    await events.close();
    await worker.close();
  });

  it('processa um job enfileirado no Redis real', async () => {
    const queue = worker.get<Queue>(getQueueToken(SYSTEM_QUEUE));
    const job = await queue.add('ping', {});
    await expect(job.waitUntilFinished(events, 10_000)).resolves.toMatchObject({ pong: true });
  });

  it('job desconhecido falha em vez de ser engolido', async () => {
    const queue = worker.get<Queue>(getQueueToken(SYSTEM_QUEUE));
    const job = await queue.add('inexistente', {}, { attempts: 1 });
    await expect(job.waitUntilFinished(events, 10_000)).rejects.toThrow(/Job desconhecido/);
  });
});
