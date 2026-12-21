import crypto from 'crypto';
import {Router} from 'express';
import {db} from '../db';
import {verifySameOrigin} from '../middleware/auth';

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ALLOWED_TOPICS = new Set([
  'Platform Overview',
  'Multi-Site Rollout',
  'Quality & Compliance',
  'Supply Chain Visibility',
  'Enterprise Security & SSO',
]);

router.post('/', verifySameOrigin, (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email =
    typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';
  const company =
    typeof req.body?.company === 'string' ? req.body.company.trim() : '';
  const topic =
    typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  const message =
    typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (name.length < 2 || name.length > 120) {
    res.status(400).json({error: 'Please enter your full name.'});
    return;
  }
  if (!EMAIL_REGEX.test(email) || email.length > 160) {
    res.status(400).json({error: 'Please enter a valid work email address.'});
    return;
  }
  if (company.length < 2 || company.length > 140) {
    res.status(400).json({error: 'Please enter your company or plant name.'});
    return;
  }
  if (!ALLOWED_TOPICS.has(topic)) {
    res.status(400).json({error: 'Please select a valid inquiry topic.'});
    return;
  }
  if (message.length < 10 || message.length > 2000) {
    res
      .status(400)
      .json({error: 'Please enter a message between 10 and 2,000 characters.'});
    return;
  }

  const refSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const referenceCode = `FIQ-${refSuffix}`;

  db.prepare(
    `INSERT INTO contact_inquiries (reference_code, name, email, company, topic, message)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(referenceCode, name, email, company, topic, message);

  res.status(201).json({
    referenceCode,
    message:
      'Your inquiry has been saved to our portal queue. No automated email has been sent.',
  });
});

export default router;
