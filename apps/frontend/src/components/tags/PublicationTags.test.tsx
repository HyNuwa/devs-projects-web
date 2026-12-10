import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { TagField, TagChips } from './PublicationTags';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn().mockResolvedValue({ data: [] }) } }));

it('turns equivalent entries into one removable chip without submitting', () => {
  const submit = vi.fn();
  function Form() {
    const [tags, setTags] = useState<string[]>([]);
    return (
      <form onSubmit={submit}>
        <TagField id="tags" values={tags} onChange={setTags} />
      </form>
    );
  }
  render(<Form />);
  const field = screen.getByRole('textbox', { name: /Etiquetas/ });
  for (const value of [' #LÍMITES ', 'limites']) {
    fireEvent.change(field, { target: { value } });
    fireEvent.keyDown(field, { key: 'Enter' });
  }
  expect(screen.getAllByRole('button', { name: 'Quitar #límites' })).toHaveLength(1);
  expect(submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar #límites' }));
  expect(screen.queryByRole('button', { name: 'Quitar #límites' })).not.toBeInTheDocument();
});

it('uses a folded key in the listing URL, keeping the accented chip label', () => {
  render(<TagChips tags={[{ key: 'limites', label: 'límites' }]} href="/eventos" />);
  expect(screen.getByRole('link', { name: '#límites' })).toHaveAttribute(
    'href',
    '/eventos?tag=limites',
  );
});

it('prevents the mouse press on a suggestion from blurring the input before click', async () => {
  vi.mocked(api.get).mockResolvedValueOnce({ data: [{ key: 'limites', label: 'límites' }] });
  render(<TagField id="tags" values={[]} onChange={vi.fn()} />);
  const input = screen.getByRole('textbox', { name: /Etiquetas/ });
  act(() => input.focus());
  const suggestion = await screen.findByRole('button', { name: '#límites' });
  const press = createEvent.mouseDown(suggestion, { button: 0, cancelable: true });
  fireEvent(suggestion, press);
  expect(press.defaultPrevented).toBe(true);
});
