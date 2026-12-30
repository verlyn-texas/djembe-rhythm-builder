import { parseRhythm } from '../model/parse';
import type { Rhythm } from '../model/types';
import type { RhythmStore } from './store';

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
      return root.getDirectoryHandle('rhythms', { create: true });
    })().catch((error: unknown) => {
      folder = undefined;
      throw error;
    });
    return folder;
  };

  const read = async (handle: FileSystemFileHandle): Promise<Rhythm> =>
    parseRhythm(JSON.parse(await (await handle.getFile()).text()));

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
            rhythms.push(await read(handle as FileSystemFileHandle));
          } catch {
            unreadable.push(handle.name);
          }
        }
        return { rhythms, unreadable };
      }),

    load: (id) => inOrder(async () => read(await (await open()).getFileHandle(`${id}.json`))),

    save: (rhythm) =>
      inOrder(async () => {
        const handle = await (await open()).getFileHandle(`${rhythm.id}.json`, { create: true });
        // The old content is replaced only when close() succeeds.
        const file = await handle.createWritable();
        await file.write(JSON.stringify(rhythm));
        await file.close();
      }),

    remove: (id) => inOrder(async () => (await open()).removeEntry(`${id}.json`)),
  };
}
