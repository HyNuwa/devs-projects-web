import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type EventImage, EventImagesField } from './EventImagesField';

let created = 0;

function Harness() {
  const [images, setImages] = useState<EventImage[]>([]);
  return (
    <EventImagesField
      generatedCover={<p>Portada con el título</p>}
      onChange={setImages}
      value={images}
    />
  );
}

const image = (name: string, type = 'image/png', size = 1024) =>
  new File([new Uint8Array(size)], name, { type });

const previews = () =>
  within(screen.getByRole('list', { name: 'Imágenes del evento' })).queryAllByRole('listitem');

beforeEach(() => {
  created = 0;
  URL.createObjectURL = vi.fn(() => `blob:preview-${++created}`);
  URL.revokeObjectURL = vi.fn();
});

afterEach(cleanup);

describe('EventImagesField', () => {
  it('shows the generated cover until an image is added', () => {
    render(<Harness />);

    expect(screen.getByText('Portada con el título')).toBeInTheDocument();
    expect(previews()).toHaveLength(0);
    expect(
      screen.getByText(
        'Cuadrada o vertical (4:5), hasta 3 imágenes. La primera es la portada. Si no subís ninguna, armamos una portada con el título y el color del tipo.',
      ),
    ).toBeInTheDocument();
  });

  it('previews up to 3 images in order, the first marked as the cover', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.upload(screen.getByLabelText('Agregar imagen'), [
      image('portada.png'),
      image('segunda.jpg', 'image/jpeg'),
    ]);
    await user.upload(screen.getByLabelText('Agregar imagen'), image('tercera.webp', 'image/webp'));

    const items = previews();
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByRole('img')).toHaveAttribute('src', 'blob:preview-1');
    expect(within(items[0]).getByRole('img')).toHaveAccessibleName('Imagen 1: portada.png');
    expect(within(items[0]).getByText('Portada')).toBeInTheDocument();
    expect(within(items[1]).getByRole('img')).toHaveAccessibleName('Imagen 2: segunda.jpg');
    expect(within(items[1]).queryByText('Portada')).not.toBeInTheDocument();
    expect(within(items[2]).getByRole('img')).toHaveAccessibleName('Imagen 3: tercera.webp');
    expect(screen.queryByText('Portada con el título')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Agregar imagen')).not.toBeInTheDocument();
  });

  it('refuses a fourth image, saying the limit is 3', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.upload(screen.getByLabelText('Agregar imagen'), [
      image('1.png'),
      image('2.png'),
      image('3.png'),
      image('4.png'),
    ]);

    expect(previews()).toHaveLength(3);
    expect(screen.getByRole('alert')).toHaveTextContent('Podés subir hasta 3 imágenes.');
  });

  it('refuses a file that is not JPG, PNG or WebP, or weighs more than 5 MB', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<Harness />);

    await user.upload(screen.getByLabelText('Agregar imagen'), image('flyer.gif', 'image/gif'));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Solo se aceptan imágenes JPG, PNG o WebP.',
    );

    await user.upload(
      screen.getByLabelText('Agregar imagen'),
      image('enorme.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Cada imagen puede pesar hasta 5 MB.');
    expect(previews()).toHaveLength(0);
  });

  it('removes an image, so the next one becomes the cover', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.upload(screen.getByLabelText('Agregar imagen'), [
      image('portada.png'),
      image('segunda.png'),
    ]);
    await user.click(screen.getByRole('button', { name: 'Quitar imagen 1' }));

    const items = previews();
    expect(items).toHaveLength(1);
    expect(within(items[0]).getByRole('img')).toHaveAccessibleName('Imagen 1: segunda.png');
    expect(within(items[0]).getByText('Portada')).toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
  });
});
