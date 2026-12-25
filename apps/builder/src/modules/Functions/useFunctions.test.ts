import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useFunctions from './useFunctions';

const network = vi.hoisted(() => ({ mutate: vi.fn(), read: vi.fn() }));

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: network.mutate }) }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: () => ({ data: { version: 'v1', files: {} }, error: undefined, isLoading: false, mutate: network.read })
}));

const FILES = { 'index.ts': 'export default {};' };
const save = async () => {
  const { result } = renderHook(() => useFunctions());

  return act(() => result.current.save(FILES));
};

beforeEach(() => vi.clearAllMocks());

describe('saving a space’s functions', () => {
  it('goes over the copy that was read, and reads the one it left', async () => {
    const manifest = { hosts: [], tasks: [], routes: [] };
    network.mutate.mockResolvedValue({ success: true, result: { ok: true, version: 'v2', manifest } });

    expect(await save()).toEqual({ ok: true, version: 'v2', manifest });
    expect(network.mutate).toHaveBeenCalledWith('SpaceSaveFunctions', { files: FILES, base: 'v1' });
    expect(network.read).toHaveBeenCalledOnce();
  });

  it('reads the newer copy it was refused for, and nothing for another refusal', async () => {
    const refusal = { status: 409, error: 'Saved since', limit: 'version' };
    network.mutate.mockResolvedValue({ success: true, result: { ok: false, refusal } });
    expect(await save()).toEqual({ ok: false, refusal });
    expect(network.read).toHaveBeenCalledOnce();

    network.read.mockClear();
    const full = { status: 402, error: 'Full', limit: 'storage' };
    network.mutate.mockResolvedValue({ success: true, result: { ok: false, refusal: full } });
    expect(await save()).toEqual({ ok: false, refusal: full });
    expect(network.read).not.toHaveBeenCalled();
  });

  it('answers the code’s problems, and nothing when the server did not answer', async () => {
    const problems = [{ file: 'index.ts', line: 3, message: 'Unexpected token' }];
    network.mutate.mockResolvedValue({ success: true, result: { ok: false, refusal: null, problems } });
    expect(await save()).toEqual({ ok: false, problems });

    network.mutate.mockResolvedValue({ success: false, error: new Error('Down') });
    expect(await save()).toBeUndefined();
  });
});
