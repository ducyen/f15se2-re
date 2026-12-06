/** egfileio.c: DOS file handles, backed by the loaded game files. */
import type { CPtr } from '../c/cstd';
import { fclose, fopen } from './egext';

export function openFileWrapper(filename: CPtr, _mode: number): number {
    const h = fopen(filename, 'rb');
    return h === 0 ? -1 : h;
}
export function closeFileWrapper(handle: number): void {
    fclose(handle);
}
