// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AssetPicker from './AssetPicker';

let cdns: unknown[] = [];
const files = [
  { id: '1', type: 'image', name: 'hero.jpg', path: 'https://cdn.example.com/hero.jpg' },
  { id: '2', type: 'video', name: 'tour.mp4', path: 'https://cdn.example.com/tour.mp4' }
];

vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: (name: string) => ({
    data: name === 'SpaceCdns' ? { SpaceCdns: { edges: cdns } } : files,
    isLoading: false,
    mutate: vi.fn()
  })
}));

afterEach(cleanup);

describe('AssetPicker', () => {
  it('offers the files of the kind asked for, and answers the address of the one chosen', () => {
    cdns = [{ identifier: 'r2', name: 'Mine', buckets: [{ identifier: 'b1', bucketName: 'site' }] }];
    const onChoose = vi.fn();
    render(<AssetPicker kind="image" onChoose={onChoose} />);

    expect(screen.queryByRole('button', { name: 'tour.mp4' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'hero.jpg' }));

    expect(onChoose).toHaveBeenCalledExactlyOnceWith('https://cdn.example.com/hero.jpg');
  });

  it('says where files are kept to a space that keeps none', () => {
    cdns = [];
    render(<AssetPicker kind="image" onChoose={vi.fn()} />);

    expect(screen.getByText('Nowhere to keep files yet')).toBeTruthy();
  });
});
