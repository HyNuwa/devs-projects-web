import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EventMobileDock } from './EventMobileDock';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  window.history.replaceState(null, '', '/');
});

function existingScrollport() {
  const shell = document.createElement('div');
  shell.style.overflowY = 'auto';
  const main = document.createElement('main');
  main.id = 'main-content';
  shell.append(main);
  document.body.append(shell);
  shell.scrollTop = 650;
  return { shell, main };
}

describe('EventMobileDock', () => {
  it('resets a previous route scroll on mount, but not when an action updates', () => {
    const { shell, main } = existingScrollport();
    const view = render(<EventMobileDock mode="detail">Me interesa</EventMobileDock>, {
      container: main,
    });
    expect(shell.scrollTop).toBe(0);
    shell.scrollTop = 300;
    view.rerender(<EventMobileDock mode="detail">Ya me interesa</EventMobileDock>);
    expect(shell.scrollTop).toBe(300);
  });

  it('retains the interest link hash target inside the protected scrollport', () => {
    const { main } = existingScrollport();
    const target = document.createElement('section');
    target.id = 'event-actions';
    target.scrollIntoView = vi.fn();
    main.append(target);
    window.history.replaceState(null, '', '/eventos/example#event-actions');
    render(<EventMobileDock mode="detail">Me interesa</EventMobileDock>, { container: target });
    expect(target.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  });
});
