import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AgentPanel from './AgentPanel';

const MCP = 'https://mcp.plitzi.com/mcp';

const chooseAgent = (agent: string) => fireEvent.change(screen.getByLabelText('Agent'), { target: { value: agent } });

describe('AgentPanel', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens on setting up Claude Code as a collaborator, and writes each agent’s own way of adding Plitzi', () => {
    render(<AgentPanel name="Ceniza" permanentUrl="ceniza" mcpServer={MCP} />);

    expect(screen.getByRole('tab', { name: 'Set up' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(`claude mcp add --transport http --scope user plitzi ${MCP}`)).toBeTruthy();

    chooseAgent('gemini');

    expect(screen.getByText(`gemini mcp add --scope user --transport http plitzi ${MCP}`)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Prompts' }));

    expect(screen.getByText(/What to tell Gemini CLI as a collaborator/)).toBeTruthy();
    expect(screen.queryByText(/gemini mcp add/)).toBeNull();
  });

  it('turns to the computer’s project, and keeps the agent, the way and the tab for the next time it opens', () => {
    const { unmount } = render(<AgentPanel name="Ceniza" permanentUrl="ceniza" mcpServer={MCP} />);
    chooseAgent('opencode');
    fireEvent.click(screen.getByRole('button', { name: 'On your computer' }));

    expect(screen.getAllByText(/plitzi create ceniza --from ceniza/)).toHaveLength(1);

    fireEvent.click(screen.getByRole('tab', { name: 'Prompts' }));

    expect(screen.getByText(/plitzi space pull/)).toBeTruthy();
    unmount();

    render(<AgentPanel name="Ceniza" permanentUrl="ceniza" mcpServer={MCP} />);

    expect(screen.getByLabelText<HTMLSelectElement>('Agent').value).toBe('opencode');
    expect(screen.getByRole('tab', { name: 'Prompts' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/What to tell OpenCode on your computer/)).toBeTruthy();
  });

  it('sets how its changes show here, whichever way it works, the speed only while they are watched', () => {
    const { unmount } = render(<AgentPanel name="Ceniza" permanentUrl="ceniza" mcpServer={MCP} />);
    fireEvent.click(screen.getByRole('button', { name: 'On your computer' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    const speed = screen.getByLabelText<HTMLInputElement>('Build speed');

    expect(speed.getAttribute('aria-valuetext')).toBe('Auto');

    fireEvent.change(speed, { target: { value: '6' } });

    expect(speed.getAttribute('aria-valuetext')).toBe('250 ms');
    expect(screen.getByText(/a page of a hundred takes about 25 s/)).toBeTruthy();
    unmount();

    render(<AgentPanel name="Ceniza" permanentUrl="ceniza" mcpServer={MCP} />);

    expect(screen.getByLabelText('Build speed').getAttribute('aria-valuetext')).toBe('250 ms');

    fireEvent.click(screen.getByLabelText(/Watch it build/));

    expect(screen.queryByLabelText('Build speed')).toBeNull();
  });

  it('offers the computer alone where the deployment runs no MCP server', () => {
    render(<AgentPanel name="Ceniza" permanentUrl="ceniza" />);

    expect(screen.queryByRole('button', { name: 'As a collaborator' })).toBeNull();
    expect(screen.getAllByText(/plitzi create ceniza --from ceniza/)).toHaveLength(1);
  });

  it('says a line was copied — and, with no clipboard, that it was not', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<AgentPanel name="Ceniza" permanentUrl="ceniza" mcpServer={MCP} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy: Add Plitzi to Claude Code' }));
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith(`claude mcp add --transport http --scope user plitzi ${MCP}`);
    expect(screen.getByRole('button', { name: 'Copy: Add Plitzi to Claude Code' }).textContent).toBe('Copied');

    vi.stubGlobal('navigator', {});
    fireEvent.click(screen.getByRole('tab', { name: 'Prompts' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy: To start' }));
      await Promise.resolve();
    });

    expect(screen.getByRole('button', { name: 'Copy: To start' }).textContent).toBe('Not copied');
  });
});
