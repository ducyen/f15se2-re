/** egsphere.c: drawProjectionSphere paints the sky and ground; the host renders it. */
import { recordSky } from './eg3dhost';

export function drawProjectionSphere(skyColor: number): void {
    recordSky(skyColor);
}
