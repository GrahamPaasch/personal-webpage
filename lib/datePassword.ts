import { createHash } from 'node:crypto';

/** Shared password for /date ("date graham", either order, any case or spacing). */
export const DATE_COOKIE = 'date_pw';
const ACCEPTED = new Set([
  'f50d0a126a0dc2f8890e6d6bc29ec63d442f8ed8d0c5e0e2a391b7132db405ce',
  '91c0f6592e8d077d8a6190df6004502c5a47bbff0270aaa26dd7bf26d3880be7',
]);

export const normalizeDatePw = (pw: string) => pw.toLowerCase().replace(/[^a-z]/g, '');
export const dateAccepted = (pw: string | undefined | null) =>
  !!pw && ACCEPTED.has(createHash('sha256').update(`date:${normalizeDatePw(pw)}`).digest('hex'));
export const dateCookie = (req: Request) => {
  const c = req.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${DATE_COOKIE}=([^;]+)`))?.[1];
  return c ? decodeURIComponent(c) : undefined;
};
