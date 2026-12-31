import { describe, expect, it } from 'vitest';
import { FileSaver, type WritableTarget } from './fileSaver';

function fakeFile() {
  const file: { modified: number; writes: number[]; failing: boolean; target: WritableTarget } = {
    modified: 1,
    writes: [] as number[],
    failing: false,
    target: {
      getFile: async () => ({ lastModified: file.modified }),
      createWritable: async () => {
        let data: Uint8Array;
        return {
          write: async (bytes: Uint8Array) => {
            if (file.failing) throw new Error('disk full');
            data = bytes;
          },
          close: async () => {
            file.writes.push(data[0]);
            file.modified += 1;
          },
          abort: async () => {},
        };
      },
    },
  };
  return file;
}

const bytes = (value: number) => new Uint8Array([value]);

describe('FileSaver', () => {
  it('writes one at a time and skips snapshots that are already stale', async () => {
    const file = fakeFile();
    const saver = new FileSaver(file.target, 1);
    await Promise.all([saver.save(bytes(1)), saver.save(bytes(2)), saver.save(bytes(3))]);
    expect(file.writes).toEqual([1, 3]);
    expect(saver.status).toBe('saved');
  });

  it('keeps the data after a failed write and writes it on retry', async () => {
    const file = fakeFile();
    const saver = new FileSaver(file.target, 1);
    file.failing = true;
    await saver.save(bytes(7));
    expect(saver.status).toBe('error');
    file.failing = false;
    await saver.flush();
    expect(file.writes).toEqual([7]);
    expect(saver.status).toBe('saved');
  });

  it('never overwrites a file that someone else changed', async () => {
    const file = fakeFile();
    const saver = new FileSaver(file.target, 1);
    file.modified = 50;
    await saver.save(bytes(1));
    await saver.save(bytes(2));
    await saver.flush();
    expect(file.writes).toEqual([]);
    expect(saver.status).toBe('conflict');
  });
});
