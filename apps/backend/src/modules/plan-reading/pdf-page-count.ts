import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';

import { MAX_PLAN_PDF_PAGES } from './plan-reading.limits';

const PAGE_COUNT_TIMEOUT_MS = 5_000;
const PAGE_COUNT_WORKER = `
const { parentPort, workerData } = require('node:worker_threads');

async function countPages() {
  const { countPageTreeLeaves } = await import(workerData.parserUrl);
  return countPageTreeLeaves(workerData.data, workerData.limit);
}

countPages().then(
  (pages) => parentPort.postMessage(pages),
  () => parentPort.postMessage(null),
);
`;

export async function countPdfPages(data: Buffer): Promise<number | null> {
  const bytes = new Uint8Array(data);
  const requireFromBackend = createRequire(__filename);
  const parserUrl = pathToFileURL(
    requireFromBackend.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs'),
  ).href;
  return new Promise((resolve) => {
    const worker = new Worker(PAGE_COUNT_WORKER, {
      eval: true,
      workerData: { data: bytes, parserUrl, limit: MAX_PLAN_PDF_PAGES },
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
