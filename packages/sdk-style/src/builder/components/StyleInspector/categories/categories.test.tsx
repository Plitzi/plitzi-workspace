import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import Border from './Border';
import DisplayFlexAlignItems from './Display/DisplayFlexAlignItems';
import DisplayFlexDirection from './Display/DisplayFlexDirection';
import Position from './Position';
import StyleInspectorProvider from '../StyleInspectorProvider';
import PositionAdvancedButtons from './Position/PositionAdvancedButtons';

import type { StyleCategory, StyleObject, StyleValue } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

const inspecting = (rules: StyleObject, children: ReactNode) => {
  const onChange = vi.fn();
  render(
    <StoreProvider value={{}}>
      <StyleInspectorProvider
        displayMode="desktop"
        selector={{ name: 'card', type: 'class', attributes: { base: { default: rules } }, cache: '' }}
        inheritData={{ tree: [], style: {}, parentStyle: {} }}
        onChange={onChange}
      >
        {children}
      </StyleInspectorProvider>
    </StoreProvider>
  );

  return onChange;
};

const pressed = () => screen.getAllByRole('button', { pressed: true }).map(button => button.title);

describe('what a category shows as chosen', () => {
  it('is baseline for align-items: baseline', () => {
    inspecting({}, <DisplayFlexAlignItems value="baseline" isRow isReverse={false} />);

    expect(pressed()).toEqual(['Align baseline']);
  });

  it('is the corner the offsets pin it to, and only that one', () => {
    const value = { top: 'auto', left: 'auto', bottom: '0%', right: '0%' } as Record<StyleCategory, StyleValue>;
    inspecting({}, <PositionAdvancedButtons value={value} />);

    expect(pressed()).toEqual(['Bottom right']);
  });
});

describe('Direction', () => {
  it('keeps what is chosen when it is reversed, and stays reversed when another is chosen', () => {
    const onChange = vi.fn();
    inspecting({}, <DisplayFlexDirection value="column" isReverse={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reverse direction' }));
    expect(onChange).toHaveBeenLastCalledWith('flex-direction', 'column-reverse');

    cleanup();
    inspecting({}, <DisplayFlexDirection value="column-reverse" isReverse onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Row' }));
    expect(onChange).toHaveBeenLastCalledWith('flex-direction', 'row-reverse');
    fireEvent.click(screen.getByRole('button', { name: 'Reverse direction' }));
    expect(onChange).toHaveBeenLastCalledWith('flex-direction', 'column');
  });
});

describe('a property’s name', () => {
  it('is a button that takes its value away, only when it has one', () => {
    const onChange = inspecting({ position: 'absolute' }, <Position isCollapsed={false} />);
    expect(screen.queryByRole('button', { name: 'Z-index' })).toBeNull();
    fireEvent.click(screen.getByText('Position', { selector: '.inspector__label button' }));

    expect(onChange).toHaveBeenCalled();
    expect(JSON.stringify(onChange.mock.calls.at(-1))).not.toContain('absolute');
  });
});

describe('Position', () => {
  it('asks for the offsets once the element is placed, or one is written', () => {
    inspecting({}, <Position isCollapsed={false} />);
    expect(screen.queryByText('Offsets')).toBeNull();
  });

  it.each<StyleObject>([{ position: 'absolute' }, { top: '4px' }])('shows them for %o', rules => {
    inspecting(rules, <Position isCollapsed={false} />);

    expect(screen.getByText('Offsets')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Top' })).toBeTruthy();
  });
});

describe('Border', () => {
  it('keeps what each side has of its own when one part is set on the four', () => {
    const onChange = inspecting(
      { 'border-top-color': '#ff0000', 'border-right-color': '#00ff00' },
      <Border isCollapsed={false} />
    );
    fireEvent.click(screen.getByTitle('Dashed'));

    const written = JSON.stringify(onChange.mock.calls);
    expect(written).toContain('"border-top-color":"#ff0000"');
    expect(written).toContain('"border-right-color":"#00ff00"');
  });

  it('writes only the side chosen', () => {
    const onChange = inspecting({}, <Border isCollapsed={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Left border' }));
    fireEvent.click(screen.getByTitle('Dotted'));

    const written = JSON.stringify(onChange.mock.calls);
    expect(written).toContain('"border-left-style":"dotted"');
    expect(written).not.toContain('border-top');
  });

  it('opens a radius for each corner, and starts open when they differ', () => {
    inspecting({}, <Border isCollapsed={false} />);
    expect(screen.queryByText('Corners')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'A radius for each corner' }));

    expect(screen.getByRole('textbox', { name: 'Bottom left' })).toBeTruthy();
  });
});
