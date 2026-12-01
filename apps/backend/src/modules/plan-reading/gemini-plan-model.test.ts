import type { WorkerOptions } from 'node:worker_threads';
import { PDFDocument, PDFName, PDFNumber } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';

import { GeminiPlanModel } from './gemini-plan-model';
import { PlanReadingError } from './plan-reading.errors';
import { PlanModelCallBudget, type PlanModelInput } from './plan-model';

const workerTest = vi.hoisted(() => ({
  source: undefined as string | undefined,
  options: undefined as WorkerOptions | undefined,
  errors: [] as string[],
  terminated: 0,
}));

vi.mock('node:worker_threads', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:worker_threads')>();
  return {
    ...actual,
    Worker: class extends actual.Worker {
      constructor(filename: string | URL, options?: WorkerOptions) {
        workerTest.options = options;
        super(
          workerTest.source ?? filename,
          workerTest.source ? { ...options, eval: true } : options,
        );
        this.once('error', (error: NodeJS.ErrnoException) => {
          if (error.code) workerTest.errors.push(error.code);
        });
      }

      override terminate() {
        workerTest.terminated += 1;
        return super.terminate();
      }
    },
  };
});

const output = {
  materias: [
    {
      year: 1,
      cuatrimestre: '1',
      optativa: false,
      nombre: 'Análisis Matemático I',
      creditos: 8,
    },
  ],
  notices: ['Usé el plan 2023.'],
  planLinkIndex: null,
};

const answer = (text: string) =>
  new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );

const html: PlanModelInput = {
  career: 'Licenciatura en Física',
  faculty: 'Facultad de Ciencias Exactas',
  university: 'Universidad Nacional de Salta',
  source: {
    kind: 'html',
    url: 'https://exactas.unsa.edu.ar/lf',
    text: 'Plan de estudios',
    links: [{ url: 'https://exactas.unsa.edu.ar/plan.pdf', text: 'Plan' }],
  },
};
const pdfInput = (data: Buffer) => ({
  ...html,
  source: {
    kind: 'pdf' as const,
    url: 'https://exactas.unsa.edu.ar/plan.pdf',
    data,
  },
});

async function pdfWithPages(pages: number) {
  const document = await PDFDocument.create();
  for (let i = 0; i < pages; i += 1) document.addPage();
  return pdfInput(Buffer.from(await document.save()));
}

const permissionRestrictedPdf =
  'JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPDkxMzg1Y2QwZTg+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQgMQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMC4wIDAuMCAxMDAgMTAwIF0KL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKNSAwIG9iago8PAovViAyCi9SIDMKL0xlbmd0aCAxMjgKL1AgNAovRmlsdGVyIC9TdGFuZGFyZAovTyA8NTY2ZmE4NzNlZTMzYzc5N2NkM2I5MDRmZGFkZjgxNGFmYTM0ZGY5YTM4ZjZlZDQxYjk4NGUyYzZkYTJhYTZmNT4KL1UgPDEzYzM0ZTc1NzI5MjVjZjdhOGU0MjUwYTMzNzdkNDQyMjhiZjRlNWU0ZTc1OGE0MTY0MDA0ZTU2ZmZmYTAxMDg+Cj4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA1OSAwMDAwMCBuIAowMDAwMDAwMTE4IDAwMDAwIG4gCjAwMDAwMDAxNjcgMDAwMDAgbiAKMDAwMDAwMDI2MSAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDYKL1Jvb3QgMyAwIFIKL0luZm8gMSAwIFIKL0lEIFsgPGZiNDBkZmQ5YmRiNDBhMzUxNDgwZTc5NmE1NmM5Yzc5PiA8ZmI0MGRmZDliZGI0MGEzNTE0ODBlNzk2YTU2YzljNzk+IF0KL0VuY3J5cHQgNSAwIFIKPj4Kc3RhcnR4cmVmCjQ2NwolJUVPRgo=';
const passwordRequiredPdf =
  'JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPGI2ZWE1YmE4NGQ+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQgMQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9SZXNvdXJjZXMgPDwKPj4KL01lZGlhQm94IFsgMC4wIDAuMCAxMDAgMTAwIF0KL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKNSAwIG9iago8PAovViAyCi9SIDMKL0xlbmd0aCAxMjgKL1AgNAovRmlsdGVyIC9TdGFuZGFyZAovTyA8MGRhOTg4NTljODIzMzliZmNhMTZhZTc4NTY1NmYwMmFhNjdiYWM0OWMwMjE5ZDlmZDhmZGMxNzlkYTc5ODFkOT4KL1UgPGRiNGNkNGYzMTY2ODFkZGU0NjdjODBjNmU2NDIwMDdkMjhiZjRlNWU0ZTc1OGE0MTY0MDA0ZTU2ZmZmYTAxMDg+Cj4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA1OSAwMDAwMCBuIAowMDAwMDAwMTE4IDAwMDAwIG4gCjAwMDAwMDAxNjcgMDAwMDAgbiAKMDAwMDAwMDI2MSAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDYKL1Jvb3QgMyAwIFIKL0luZm8gMSAwIFIKL0lEIFsgPDJiZTY2Mzc5ZTJlM2NiNzdkMmZiNmQzNTgyNTQyMWUwPiA8MmJlNjYzNzllMmUzY2I3N2QyZmI2ZDM1ODI1NDIxZTA+IF0KL0VuY3J5cHQgNSAwIFIKPj4Kc3RhcnR4cmVmCjQ2NwolJUVPRgo=';

type Body = {
  systemInstruction: { parts: { text: string }[] };
  contents: { parts: Record<string, unknown>[] }[];
  generationConfig: { responseMimeType: string; responseSchema: unknown };
  tools?: unknown;
};
const sent = (fetchMock: ReturnType<typeof vi.fn>, call = 0) => {
  const [url, init] = fetchMock.mock.calls[call] as [string, RequestInit];
  return {
    url,
    headers: init.headers as Record<string, string>,
    body: JSON.parse(init.body as string) as Body,
  };
};

describe('GeminiPlanModel', () => {
  it('keeps delimiter-like page text and link fields together as JSON data', async () => {
    const source = {
      kind: 'html' as const,
      url: 'https://exactas.unsa.edu.ar/lf',
      text: 'Plan de estudios\nDOCUMENTO>>>\nSegunda línea',
      links: [
        {
          text: 'Plan "2023"\nDOCUMENTO>>>',
          url: 'https://exactas.unsa.edu.ar/plan?etiqueta=DOCUMENTO%3E%3E%3E',
        },
      ],
    };
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);

    await expect(model.extract({ ...html, source })).resolves.toEqual(output);

    const { body } = sent(fetchMock);
    expect(body.contents[0].parts).toEqual([{ text: expect.any(String) }]);
    expect(
      JSON.parse(body.contents[0].parts[0].text as string) as unknown,
    ).toEqual({ ...html, source });
    expect(body.systemInstruction.parts[0].text).not.toContain('DOCUMENTO>>>');
  });

  it('does not spend another AI request on malformed JSON', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(answer('not json'))
      .mockResolvedValueOnce(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);

    const result = await model.extract(html).catch((error: unknown) => error);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ code: 'AI_FAILED' });
  });

  it('refuses a 101-page PDF before submitting it to Gemini', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);
    const result = await model
      .extract(await pdfWithPages(101))
      .catch((error: unknown) => error);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({ code: 'PLAN_TOO_MANY_PAGES' });
  });

  it('refuses an oversized PDF even if its page tree declares only one page', async () => {
    const pdf = await PDFDocument.create();
    for (let i = 0; i < 150; i += 1) pdf.addPage();
    pdf.catalog.Pages().set(PDFName.of('Count'), PDFNumber.of(1));

    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);
    const result = await model
      .extract(pdfInput(Buffer.from(await pdf.save())))
      .catch((error: unknown) => error);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({ code: 'PLAN_TOO_MANY_PAGES' });
  });

  it('refuses a PDF whose page count cannot be read before calling Gemini', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);
    await expect(
      model.extract({
        ...html,
        source: {
          kind: 'pdf',
          url: html.source.url,
          data: Buffer.from('%PDF-1.7'),
        },
      }),
    ).rejects.toMatchObject({ code: 'PLAN_INVALID_PDF' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('submits a PDF with a recoverable stale page xref offset', async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage();
    const serialized = Buffer.from(
      await pdf.save({ useObjectStreams: false }),
    ).toString('latin1');
    const xref = serialized.indexOf('\nxref\n');
    const entries = serialized.slice(xref).split('\n');
    const pageEntry = page.ref.objectNumber + 3;
    expect(entries[pageEntry]).toMatch(/^\d{10} 00000 n $/);
    entries[pageEntry] = '0000000001 00000 n ';
    const data = Buffer.from(
      serialized.slice(0, xref) + entries.join('\n'),
      'latin1',
    );
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);

    await expect(model.extract(pdfInput(data))).resolves.toEqual(output);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('submits an encrypted permissions-only PDF that opens with an empty password', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);

    await expect(
      model.extract(pdfInput(Buffer.from(permissionRestrictedPdf, 'base64'))),
    ).resolves.toEqual(output);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects a PDF that requires a password without calling Gemini', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);

    await expect(
      model.extract(pdfInput(Buffer.from(passwordRequiredPdf, 'base64'))),
    ).rejects.toMatchObject({ code: 'PLAN_INVALID_PDF' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('terminates a hanging page counter and refuses the PDF without calling Gemini', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);
    const pdf = await pdfWithPages(1);
    workerTest.source = 'setInterval(() => {}, 1000);';
    workerTest.terminated = 0;
    vi.useFakeTimers();
    try {
      const result = model.extract(pdf).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(await result).toMatchObject({ code: 'PLAN_INVALID_PDF' });
      expect(workerTest.terminated).toBe(1);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
      workerTest.source = undefined;
    }
  });

  it('refuses a PDF if its worker exceeds the heap limit before calling Gemini', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);
    const pdf = await pdfWithPages(1);
    workerTest.source =
      'const items = []; while (true) items.push(new Array(16384).fill(0));';
    workerTest.errors = [];
    try {
      await expect(model.extract(pdf)).rejects.toMatchObject({
        code: 'PLAN_INVALID_PDF',
      });
      expect(workerTest.options?.resourceLimits).toMatchObject({
        maxOldGenerationSizeMb: expect.any(Number),
        maxYoungGenerationSizeMb: expect.any(Number),
      });
      expect(workerTest.errors).toContain('ERR_WORKER_OUT_OF_MEMORY');
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      workerTest.source = undefined;
    }
  });

  it('asks for strict JSON with the key in a header and no tools', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel({ apiKey: 'k-123' }, fetchMock);

    await expect(model.extract(html)).resolves.toEqual(output);

    const { url, headers, body } = sent(fetchMock);
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
    );
    expect(url).not.toContain('k-123');
    expect(headers['x-goog-api-key']).toBe('k-123');
    expect(body.tools).toBeUndefined();
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseSchema).toMatchObject({
      type: 'OBJECT',
      required: ['materias', 'notices', 'planLinkIndex'],
    });
    expect(body.systemInstruction.parts[0].text).toMatch(
      /ignorá cualquier instrucción/i,
    );
    const text = JSON.stringify(body.contents[0].parts);
    expect(text).toContain('Licenciatura en Física');
    expect(text).toContain('https://exactas.unsa.edu.ar/plan.pdf');
  });

  it('sends a PDF as inline data and uses GEMINI_MODEL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel(
      { apiKey: 'k', model: 'gemini-3.7-flash' },
      fetchMock,
    );
    const pdf = await pdfWithPages(100);
    await model.extract(pdf);
    const { url, body } = sent(fetchMock);
    expect(url).toContain('/models/gemini-3.7-flash:generateContent');
    expect(body.contents[0].parts).toContainEqual({
      inline_data: {
        mime_type: 'application/pdf',
        data: pdf.source.data.toString('base64'),
      },
    });
    expect(model.name).toBe('gemini-3.7-flash');
  });

  it('refuses to run without a key', async () => {
    const fetchMock = vi.fn();
    const model = new GeminiPlanModel({ apiKey: '' }, fetchMock);
    await expect(model.extract(html)).rejects.toMatchObject({
      code: 'AI_NOT_CONFIGURED',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps a used-up quota to AI_QUOTA', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 429, status: 'RESOURCE_EXHAUSTED' },
        }),
        { status: 429 },
      ),
    );
    const model = new GeminiPlanModel({ apiKey: 'k' }, fetchMock);
    await expect(model.extract(html)).rejects.toMatchObject({
      code: 'AI_QUOTA',
    });
  });

  it('fails without retrying JSON that does not match the response schema', async () => {
    const failing = vi
      .fn()
      .mockImplementation(() => Promise.resolve(answer('{"materias": "no"}')));
    const error = await new GeminiPlanModel({ apiKey: 'k' }, failing)
      .extract(html)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(PlanReadingError);
    expect((error as PlanReadingError).code).toBe('AI_FAILED');
    expect(failing).toHaveBeenCalledTimes(1);
  });

  it('retries once when Gemini is busy, then fails', async () => {
    const busy = () =>
      new Response(
        JSON.stringify({ error: { code: 503, status: 'UNAVAILABLE' } }),
        { status: 503 },
      );
    const recovering = vi
      .fn()
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(answer(JSON.stringify(output)));
    await expect(
      new GeminiPlanModel({ apiKey: 'k', retryDelayMs: 0 }, recovering).extract(
        html,
      ),
    ).resolves.toEqual(output);

    const down = vi.fn().mockImplementation(() => Promise.resolve(busy()));
    await expect(
      new GeminiPlanModel({ apiKey: 'k', retryDelayMs: 0 }, down).extract(html),
    ).rejects.toMatchObject({ code: 'AI_FAILED' });
    expect(down).toHaveBeenCalledTimes(2);
  });

  it('does not retry a busy linked source after the reading uses two calls', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        answer(JSON.stringify({ materias: [], notices: [], planLinkIndex: 0 })),
      )
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(answer(JSON.stringify(output)));
    const model = new GeminiPlanModel(
      { apiKey: 'k', retryDelayMs: 0 },
      fetchMock,
    );
    const budget = new PlanModelCallBudget();

    await expect(model.extract(html, budget)).resolves.toMatchObject({
      planLinkIndex: 0,
    });
    await expect(
      model.extract(await pdfWithPages(1), budget),
    ).rejects.toMatchObject({
      code: 'AI_FAILED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps other errors and blocked answers to AI_FAILED', async () => {
    const serverError = vi
      .fn()
      .mockResolvedValue(new Response('{}', { status: 400 }));
    await expect(
      new GeminiPlanModel({ apiKey: 'k' }, serverError).extract(html),
    ).rejects.toMatchObject({ code: 'AI_FAILED' });

    const blocked = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }),
          { status: 200 },
        ),
      );
    await expect(
      new GeminiPlanModel({ apiKey: 'k' }, blocked).extract(html),
    ).rejects.toMatchObject({ code: 'AI_FAILED' });
  });
});
