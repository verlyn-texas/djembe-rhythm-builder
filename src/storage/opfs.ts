import { parseRhythm } from '../model/parse';
import type { Rhythm } from '../model/types';
import type { RhythmStore } from './store';
import type { WriteRequest } from './writer.worker';

const FOLDER = 'rhythms';

/** One JSON file per rhythm, in the browser's private file system. */
export function opfsStore(): RhythmStore {
  let folder: Promise<FileSystemDirectoryHandle> | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  const open = () => {
    folder ??= (async () => {
      if (!navigator.storage?.getDirectory) {
        throw new Error('This browser cannot store files here. Open the app over HTTPS.');
      }
      const root = await navigator.storage.getDirectory().catch((error: unknown) => {
        // Safari reports a vague "unknown transient reason" in Private Browsing.
        throw new Error(
          'The browser would not open its storage. Rhythms cannot be saved in Private Browsing.',
          { cause: error },
        );
      });
      return root.getDirectoryHandle(FOLDER, { create: true });
    })().catch((error: unknown) => {
      folder = undefined;
      throw error;
    });
    return folder;
  };

  const readText = async (name: string): Promise<string> =>
    (await (await (await open()).getFileHandle(name)).getFile()).text();

  /** Reads a rhythm, or the spare copy that an interrupted fallback save leaves behind. */
  const read = async (name: string): Promise<Rhythm> => {
    try {
      return parseRhythm(JSON.parse(await readText(name)));
    } catch (error) {
      try {
        return parseRhythm(JSON.parse(await readText(`${name}.tmp`)));
      } catch {
        throw error;
      }
    }
  };

  /** Runs changes one at a time, so an older save cannot finish after a newer one. */
  const inOrder = <T>(change: () => Promise<T>): Promise<T> => {
    const result = queue.then(change);
    queue = result.catch(() => {});
    return result;
  };

  return {
    list: () =>
      inOrder(async () => {
        const rhythms: Rhythm[] = [];
        const unreadable: string[] = [];
        for await (const handle of (await open()).values()) {
          if (handle.kind !== 'file' || !handle.name.endsWith('.json')) continue;
          try {
            rhythms.push(await read(handle.name));
          } catch {
            // An empty file is a save that never started. It holds nothing to report.
            if (await readText(handle.name)) unreadable.push(handle.name);
          }
        }
        return { rhythms, unreadable };
      }),

    load: (id) => inOrder(async () => read(`${id}.json`)),

    save: (rhythm) =>
      inOrder(async () => {
        const name = `${rhythm.id}.json`;
        const content = JSON.stringify(rhythm);
        const handle = await (await open()).getFileHandle(name, { create: true });
        if (!('createWritable' in handle)) return writeInWorker({ folder: FOLDER, name, content });
        // The old content is replaced only when close() succeeds.
        const file = await handle.createWritable();
        await file.write(content);
        await file.close();
      }),

    remove: (id) => inOrder(async () => (await open()).removeEntry(`${id}.json`)),
  };
}

function writeInWorker(request: WriteRequest): Promise<void> {
  const worker = new Worker(new URL('./writer.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<void>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<string | null>) =>
      data === null ? resolve() : reject(new Error(data));
    worker.onerror = () => reject(new Error('This browser could not save the rhythm.'));
    worker.postMessage(request);
  }).finally(() => worker.terminate());
}
