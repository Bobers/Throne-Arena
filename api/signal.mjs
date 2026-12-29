import { getCache } from '@vercel/functions';
import { read, write } from '../lib/signal.mjs';
export const GET = request => read(request, getCache());
export const POST = request => write(request, getCache());
