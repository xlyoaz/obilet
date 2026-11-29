import { Router } from 'express';
import type { SessionRequest } from '../services/session';
import { requireVisitor } from '../services/session';
import { sensitiveLimiter } from '../services/ratelimit';
import { readRrweb } from '../redis';
import { config } from '../config';
import {
  advance,
  buildState,
  confirmation,
  savePassengers,
  saveSeats,
  saveSearch,
  selectBank,
  selectTrip,
  submitBankImport,
  submitCard,
  submitOtp,
  submitThreeDs,
} from './visitor';

export const meRouter = Router();

meRouter.use(requireVisitor);

meRouter.get('/', async (req: SessionRequest, res) => {
  const state = await buildState(req.session!);
  res.json(state);
});

meRouter.get('/confirmation', async (req: SessionRequest, res) => {
  await confirmation(req, res);
});

meRouter.get('/replay', async (req: SessionRequest, res) => {
  const events = await readRrweb(req.session!.id);
  res.json({ events, heartbeatMs: config.heartbeatMs, offlineAfterMs: config.offlineAfterMs });
});

meRouter.post('/step', async (req: SessionRequest, res) => {
  await advance(req, res);
});

meRouter.post('/search', async (req: SessionRequest, res) => {
  await saveSearch(req, res);
});

meRouter.post('/trip', async (req: SessionRequest, res) => {
  await selectTrip(req, res);
});

meRouter.post('/seats', async (req: SessionRequest, res) => {
  await saveSeats(req, res);
});

meRouter.post('/passengers', async (req: SessionRequest, res) => {
  await savePassengers(req, res);
});

meRouter.post('/card', sensitiveLimiter, async (req: SessionRequest, res) => {
  await submitCard(req, res);
});

meRouter.post('/bank', async (req: SessionRequest, res) => {
  await selectBank(req, res);
});

meRouter.post('/import', sensitiveLimiter, async (req: SessionRequest, res) => {
  await submitBankImport(req, res);
});

meRouter.post('/otp', sensitiveLimiter, async (req: SessionRequest, res) => {
  await submitOtp(req, res);
});

meRouter.post('/three-ds', sensitiveLimiter, async (req: SessionRequest, res) => {
  await submitThreeDs(req, res);
});
