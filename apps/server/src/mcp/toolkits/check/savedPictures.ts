/** team-layer: what each picture the browser saved showed, kept until the server restarts. */
import type { PictureFacts } from "@t3tools/shared/checkReport";

const MAX_PICTURES = 500;
const pictures = new Map<string, PictureFacts>();

export const remember = (path: string, takenAt: number, { screenWidth, faults }: PictureFacts) => {
  pictures.set(path, { takenAt, screenWidth, faults });
  const [oldest] = pictures.keys();
  if (pictures.size > MAX_PICTURES && oldest !== undefined) pictures.delete(oldest);
};

export const factsOf = (path: string): PictureFacts | undefined => pictures.get(path);

export const markAskedToFix = (path: string) => {
  const facts = pictures.get(path);
  if (facts !== undefined) pictures.set(path, { ...facts, askedToFix: true });
};
