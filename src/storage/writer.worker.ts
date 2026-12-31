/** Saves a file in browsers without createWritable, where only a worker can write to OPFS. */

/** Not in TypeScript's DOM library, because it only exists in workers. */
interface SyncAccessHandle {
  truncate(size: number): void;
  write(data: Uint8Array, options: { at: number }): number;
  flush(): void;
  close(): void;
}
type WorkerFileHandle = FileSystemFileHandle & {
  createSyncAccessHandle(): Promise<SyncAccessHandle>;
};

export interface WriteRequest {
  folder: string;
  name: string;
  content: string;
}

async function write(folder: FileSystemDirectoryHandle, name: string, data: Uint8Array) {
  const handle = (await folder.getFileHandle(name, { create: true })) as WorkerFileHandle;
  const file = await handle.createSyncAccessHandle();
  try {
    file.truncate(0);
    if (file.write(data, { at: 0 }) !== data.length) throw new Error('Storage is full.');
    file.flush();
  } finally {
    file.close();
  }
}

self.onmessage = async ({ data }: MessageEvent<WriteRequest>) => {
  try {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle(data.folder, { create: true });
    const content = new TextEncoder().encode(data.content);
    // This overwrites in place, so keep a second copy until the real file is complete.
    const spare = `${data.name}.tmp`;
    await write(folder, spare, content);
    await write(folder, data.name, content);
    await folder.removeEntry(spare);
    self.postMessage(null);
  } catch (error) {
    self.postMessage(error instanceof Error ? error.message : String(error));
  }
};
