import { paintPicture, type Order } from './flights';
import { Painter } from '@onplot/drawings';
import { ON_PROCESSOR } from './sprites';

export interface Job extends Order {
  id: number;
  w: number;
  h: number;
  ratio: number;
}

/** Paints flight pictures away from the page, so scrolling never waits for them. */
self.onmessage = ({ data: job }: MessageEvent<Job>) => {
  const canvas = new OffscreenCanvas(Math.ceil(job.w * job.ratio), Math.ceil(job.h * job.ratio));
  const g = canvas.getContext('2d', { alpha: false, ...ON_PROCESSOR })!;
  g.setTransform(job.ratio, 0, 0, job.ratio, 0, 0);
  // The same drawing commands, on a canvas that is not part of a page
  paintPicture(new Painter(g as unknown as CanvasRenderingContext2D), job, { x: 0, y: 0, w: job.w, h: job.h });
  const image = canvas.transferToImageBitmap();
  self.postMessage({ id: job.id, image }, { transfer: [image] });
};
