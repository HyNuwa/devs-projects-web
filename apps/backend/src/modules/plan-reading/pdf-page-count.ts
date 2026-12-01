import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';

import { MAX_PLAN_PDF_PAGES } from './plan-reading.limits';

const PAGE_COUNT_TIMEOUT_MS = 5_000;
const PAGE_COUNT_WORKER = `
const { parentPort, workerData } = require('node:worker_threads');

async function countPages() {
  const { getDocument } = await import(workerData.pdfjsUrl);
  const task = getDocument({
    data: workerData.data.slice(),
    password: '',
    stopAtErrors: true,
    verbosity: 0,
  });
  let declaredPages;
  try {
    declaredPages = (await task.promise).numPages;
  } finally {
    await task.destroy();
  }
  if (declaredPages > workerData.limit) return declaredPages;

  const { PDFDocument } = require(workerData.pdfLibPath);
  const pdf = await PDFDocument.load(workerData.data, {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  const actualPages = pdf.getPageCount();
  return actualPages > 0 ? Math.max(declaredPages, actualPages) : null;
}

countPages().then(
  (pages) => parentPort.postMessage(pages),
  () => parentPort.postMessage(null),
);
`;

export async function countPdfPages(data: Buffer): Promise<number | null> {
  const bytes = new Uint8Array(data);
  const requireFromBackend = createRequire(__filename);
  const pdfjsUrl = pathToFileURL(
    requireFromBackend.resolve('pdfjs-dist/legacy/build/pdf.mjs'),
  ).href;
  const pdfLibPath = requireFromBackend.resolve('pdf-lib');
  return new Promise((resolve) => {
    const worker = new Worker(PAGE_COUNT_WORKER, {
      eval: true,
      workerData: {
        data: bytes,
        pdfjsUrl,
        pdfLibPath,
        limit: MAX_PLAN_PDF_PAGES,
      },
      transferList: [bytes.buffer],
      resourceLimits: {
        maxOldGenerationSizeMb: 112,
        maxYoungGenerationSizeMb: 16,
      },
    });
    let settled = false;
    const timeout = setTimeout(() => finish(null), PAGE_COUNT_TIMEOUT_MS);
    function finish(pages: unknown) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      void worker.terminate().catch(() => undefined);
      resolve(
        typeof pages === 'number' && Number.isSafeInteger(pages) && pages > 0
          ? pages
          : null,
      );
    }
    const failed = () => finish(null);
    worker.once('message', finish);
    worker.once('error', failed);
    worker.once('exit', failed);
  });
}
