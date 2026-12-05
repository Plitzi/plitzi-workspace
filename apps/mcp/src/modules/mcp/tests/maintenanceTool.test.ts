import { describe, expect, it, vi } from 'vitest';

import { buildSpace } from './helpers';
import { maintenanceTool } from '../tools/maintenance';

import type { ToolContext } from '../tools/shared/tool';

/** A context with the space's maintenance wired as a deployment would, each call seen. */
const contextWith = (maintenance?: ToolContext['maintenance']): ToolContext =>
  ({ space: buildSpace(), ...(maintenance ? { maintenance } : {}) }) as unknown as ToolContext; // only what the tool reads

describe('plitzi_maintenance', () => {
  const wired = () => ({
    status: vi.fn(() => Promise.resolve([{ environment: 'production' as const }])),
    begin: vi.fn(() =>
      Promise.resolve({
        done: true as const,
        status: { environment: 'production' as const, maintenance: { since: '2026-12-05T10:00:00Z' } },
        link: 'https://shop.example/?plitzi-maintenance=t0ken'
      })
    ),
    end: vi.fn(() => Promise.resolve({ done: true as const, status: { environment: 'production' as const } }))
  });

  it('says where each environment stands, and puts one on and off maintenance as asked', async () => {
    const maintenance = wired();
    const ctx = contextWith(maintenance);

    expect(await maintenanceTool.execute({}, ctx)).toEqual({ environments: [{ environment: 'production' }] });
    expect(
      await maintenanceTool.execute({ action: 'on', environment: 'production', message: 'Moving the oven' }, ctx)
    ).toMatchObject({ done: true, link: 'https://shop.example/?plitzi-maintenance=t0ken' });
    expect(maintenance.begin).toHaveBeenCalledWith({ environment: 'production', message: 'Moving the oven' });
    expect(await maintenanceTool.execute({ action: 'off', environment: 'production' }, ctx)).toMatchObject({
      done: true
    });
    expect(maintenance.end).toHaveBeenCalledWith('production');
  });

  it('asks for the environment, and says when the deployment keeps no maintenance', async () => {
    expect(await maintenanceTool.execute({ action: 'on' }, contextWith(wired()))).toEqual({
      done: false,
      reason: '`on` needs the `environment` it is for'
    });
    expect(await maintenanceTool.execute({}, contextWith())).toMatchObject({ done: false });
  });
});
