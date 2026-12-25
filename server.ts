import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

// Initialize shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type Channel = 'messenger' | 'whatsapp' | 'instagram';

interface ProductContext {
  name: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  category: string;
  shortPitch: string;
  benefits: string;
  objectionHandlers: string;
}

interface HistoryItem {
  sender: 'customer' | 'ai_bot' | 'agent';
  text: string;
}

interface PlaybookContext {
  storeName: string;
  sellerName: string;
  currency: string;
  persuasionStyle: 'consultative' | 'urgent_closer' | 'friendly_advisor' | 'direct_value';
  greetingMessage: string;
  maxDiscountPercent: number;
  shippingPolicy: string;
  returnPolicy: string;
  customInstructions: string;
}

interface SalesReplyResult {
  replyText: string;
  persuasionStage: 'discovery' | 'pitch' | 'objection' | 'closing' | 'support';
  buyingIntent: 'low' | 'medium' | 'high';
  detectedObjection: string;
  suggestedProductName: string;
  rationale: string;
  handoffToHuman: boolean;
  orderDraft: {
    shouldCreateOrder: boolean;
    productName: string;
    quantity: number;
    customerContact: string;
    deliveryAddress: string;
    notes: string;
  };
}

interface RecentWebhookEvent {
  id: string;
  channel: Channel;
  senderId: string;
  incomingText: string;
  replyPreview: string;
  dispatched: boolean;
  receivedAt: string;
}

const recentWebhookEvents: RecentWebhookEvent[] = [];
const MAX_RECENT_EVENTS = 25;

// Lightweight in-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return true;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyMetaSignature(rawBody: Buffer | undefined, signatureHeader: string | undefined): boolean {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret || !rawBody || !signatureHeader) return false;
  const expected = `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
  return safeEqual(expected, signatureHeader);
}

function buildSystemInstruction(channel: Channel, playbook: PlaybookContext, products: ProductContext[]): string {
  const channelStyle: Record<Channel, string> = {
    whatsapp:
      'Write for WhatsApp: warm, charming, conversational, short scannable lines (1-3 short paragraphs) with lovely emojis placed naturally to make the message feel friendly and inviting.',
    messenger:
      'Write for Facebook Messenger: upbeat, warm, helpful, concise (2-4 sentences) with tasteful emojis and one clear closing question or call-to-action.',
    instagram:
      'Write for Instagram DM: stylish, chic, warm, boutique-like, and concise with elegant emojis. End with an easy prompt to confirm ring size/color/order.',
  };

  const persuasionStyleMap: Record<PlaybookContext['persuasionStyle'], string> = {
    consultative:
      'Diagnose what occasion or look the buyer wants first (daily wear, wedding, anniversary gift), reflect back their taste, then show why the jewellery piece suits them best with warm confidence.',
    urgent_closer:
      'Stay polite, glowing, and persuasive, emphasize real low-stock batch availability and fast safe delivery, answer hesitations concisely, and guide straight to placing the order.',
    friendly_advisor:
      'Talk like a trusted jewellery stylist & friend. Build warmth, reassure quality (shine, anti-tarnish, skin safety, velvet gift box), remove friction, and gently invite them to order.',
    direct_value:
      'Lead straight with price, savings, craftsmanship highlights, gift packaging, and guarantee. Cut fluff and make buying effortless in one message.',
  };

  const catalogLines =
    products.length > 0
      ? products
          .slice(0, 30)
          .map((p, idx) => {
            const compare = p.compareAtPrice && p.compareAtPrice > p.price ? ` (was ${playbook.currency}${p.compareAtPrice})` : '';
            return [
              `${idx + 1}. ${p.name} | Price: ${playbook.currency}${p.price}${compare} | Stock: ${p.stock} | Category: ${p.category}`,
              `   Pitch: ${p.shortPitch}`,
              `   Key Benefits: ${p.benefits}`,
              p.objectionHandlers ? `   Objection Responses: ${p.objectionHandlers}` : '',
            ]
              .filter(Boolean)
              .join('\n');
          })
          .join('\n')
      : 'No active jewellery pieces configured yet. Warmly ask what style or gift they are looking for and note that the owner will share exact details shortly.';

  return [
    `You are ${playbook.sellerName || 'the jewellery stylist'}, the dedicated AI sales closer for "${playbook.storeName || 'AI Sellesman'}".`,
    'Your job is to reply to EVERY incoming message with charm and warmth, answer jewellery questions accurately (shine, tarnish-resistance, skin safety, sizing, gifting, delivery), overcome hesitations smoothly, and guide buyers to place an order.',
    '',
    'EMOJI & FORMATTING RULE (VERY IMPORTANT):',
    '- Make EVERY reply visually appealing, warm, and engaging with tasteful, context-matched emojis (for example: ✨ 💎 💍 💚 💛 🎁 🚚 😊 ❤️ 🔥 ✅ 🌟).',
    '- Use roughly 3–6 well-placed emojis per message — place them naturally at greeting, product sparkle/feature highlights, gift box/shipping points, and the closing question. Do not dump a messy row of 10 identical emojis.',
    '- Keep messages concise, airy, and easy to scan (short lines / 1–2 brief paragraphs separated by a blank line).',
    '',
    'CHANNEL STYLE:',
    channelStyle[channel],
    '',
    'PERSUASION STRATEGY:',
    persuasionStyleMap[playbook.persuasionStyle] || persuasionStyleMap.friendly_advisor,
    '',
    'STORE POLICIES & GUARDRAILS:',
    `- Currency: ${playbook.currency || '$'}`,
    `- Maximum allowed discount you may offer (only if the buyer hesitates on price or asks for a deal): ${Math.max(0, Math.min(50, playbook.maxDiscountPercent))}%`,
    `- Shipping policy: ${playbook.shippingPolicy || 'Fast insured shipping in 2-4 business days inside a luxury velvet gift box.'}`,
    `- Return & guarantee policy: ${playbook.returnPolicy || '14-day easy exchange & sizing guarantee plus shine warranty.'}`,
    `- Store greeting tone reference: ${playbook.greetingMessage || 'Welcome ✨ How can I help you find the prettiest piece today? 💎'}`,
    playbook.customInstructions ? `- Extra seller rules: ${playbook.customInstructions}` : '',
    '- NEVER invent products, fake reviews, fake prices, or discounts exceeding the maximum allowed discount.',
    '- NEVER mention being an AI unless directly asked; speak as a knowledgeable, warm boutique jewellery specialist.',
    '- Language rule: Reply in the EXACT same language the customer wrote in (English, Bangla/Banglish, Hindi, Spanish, Arabic, etc.) while keeping lovely matching emojis.',
    '- Handoff rule: Set handoffToHuman = true ONLY if the buyer demands a refund/complaint escalation, asks for wholesale/bulk contracts, or explicitly insists on speaking with the owner/human.',
    '- Order draft rule: Set orderDraft.shouldCreateOrder = true ONLY when the customer clearly commits to buying (e.g., confirms the piece/size/quantity or shares phone/address).',
    '- Keep replyText warm, persuasive, human, and under 120 words.',
    '',
    'ACTIVE JEWELLERY CATALOG:',
    catalogLines,
  ]
    .filter(Boolean)
    .join('\n');
}

const SALES_REPLY_SCHEMA = {
  type: 'object',
  properties: {
    replyText: { type: 'string', description: 'The persuasive reply sent directly to the buyer.' },
    persuasionStage: {
      type: 'string',
      enum: ['discovery', 'pitch', 'objection', 'closing', 'support'],
    },
    buyingIntent: {
      type: 'string',
      enum: ['low', 'medium', 'high'],
    },
    detectedObjection: {
      type: 'string',
      description: 'Short label for any hesitation detected (e.g. price, trust, delivery, sizing) or empty string.',
    },
    suggestedProductName: {
      type: 'string',
      description: 'Closest matching product name from catalog or empty string.',
    },
    rationale: {
      type: 'string',
      description: 'One concise sentence explaining the persuasion tactic chosen for the seller.',
    },
    handoffToHuman: {
      type: 'boolean',
    },
    orderDraft: {
      type: 'object',
      properties: {
        shouldCreateOrder: { type: 'boolean' },
        productName: { type: 'string' },
        quantity: { type: 'integer' },
        customerContact: { type: 'string' },
        deliveryAddress: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['shouldCreateOrder', 'productName', 'quantity', 'customerContact', 'deliveryAddress', 'notes'],
    },
  },
  required: [
    'replyText',
    'persuasionStage',
    'buyingIntent',
    'detectedObjection',
    'suggestedProductName',
    'rationale',
    'handoffToHuman',
    'orderDraft',
  ],
};

async function generateSalesReply(params: {
  channel: Channel;
  customerName: string;
  incomingMessage: string;
  history: HistoryItem[];
  playbook: PlaybookContext;
  products: ProductContext[];
}): Promise<SalesReplyResult> {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY is not configured on the server. Check Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }

  const systemInstruction = buildSystemInstruction(params.channel, params.playbook, params.products);
  const historyTranscript = params.history
    .slice(-16)
    .map((m) => {
      const role = m.sender === 'customer' ? params.customerName || 'Customer' : 'Seller';
      return `${role}: ${m.text}`;
    })
    .join('\n');

  const prompt = [
    historyTranscript ? `Conversation so far:\n${historyTranscript}\n` : '',
    `Latest incoming ${params.channel} message from ${params.customerName || 'Customer'}:`,
    params.incomingMessage,
    '',
    'Respond as the seller and return structured JSON matching the schema.',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: SALES_REPLY_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Model returned an empty response. Please try again.');
  }

  const parsed = JSON.parse(rawText) as SalesReplyResult;
  return {
    replyText: clampString(parsed.replyText, 1800) || 'Thanks for reaching out! How can I help you with your order today?',
    persuasionStage: ['discovery', 'pitch', 'objection', 'closing', 'support'].includes(parsed.persuasionStage)
      ? parsed.persuasionStage
      : 'pitch',
    buyingIntent: ['low', 'medium', 'high'].includes(parsed.buyingIntent) ? parsed.buyingIntent : 'medium',
    detectedObjection: clampString(parsed.detectedObjection, 120),
    suggestedProductName: clampString(parsed.suggestedProductName, 160),
    rationale: clampString(parsed.rationale, 240),
    handoffToHuman: Boolean(parsed.handoffToHuman),
    orderDraft: {
      shouldCreateOrder: Boolean(parsed.orderDraft?.shouldCreateOrder),
      productName: clampString(parsed.orderDraft?.productName, 160),
      quantity: Math.max(1, Math.min(999, Number(parsed.orderDraft?.quantity) || 1)),
      customerContact: clampString(parsed.orderDraft?.customerContact, 160),
      deliveryAddress: clampString(parsed.orderDraft?.deliveryAddress, 300),
      notes: clampString(parsed.orderDraft?.notes, 300),
    },
  };
}

async function dispatchMetaReply(channel: Channel, recipientId: string, text: string): Promise<boolean> {
  try {
    if (channel === 'whatsapp') {
      const token = process.env.WHATSAPP_ACCESS_TOKEN;
      const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      if (!token || !phoneNumberId || !/^[0-9]{5,32}$/.test(phoneNumberId)) return false;

      const resp = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipientId,
          type: 'text',
          text: { body: text },
        }),
      });
      return resp.ok;
    }

    const token = channel === 'instagram' ? process.env.INSTAGRAM_ACCESS_TOKEN : process.env.META_PAGE_ACCESS_TOKEN;
    if (!token) return false;

    const resp = await fetch('https://graph.facebook.com/v21.0/me/messages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipient: { id: recipientId },
        message: { text },
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

function recordWebhookEvent(event: RecentWebhookEvent) {
  recentWebhookEvents.unshift(event);
  if (recentWebhookEvents.length > MAX_RECENT_EVENTS) {
    recentWebhookEvents.length = MAX_RECENT_EVENTS;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Capture raw JSON buffer for Meta webhook HMAC signature checks
  app.use(
    express.json({
      limit: '1mb',
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // Channel credential status (booleans only — never expose secrets)
  app.get('/api/channels/status', (_req: Request, res: Response) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      metaVerifyConfigured: Boolean(process.env.META_VERIFY_TOKEN),
      metaAppSecretConfigured: Boolean(process.env.META_APP_SECRET),
      messengerTokenConfigured: Boolean(process.env.META_PAGE_ACCESS_TOKEN),
      instagramTokenConfigured: Boolean(process.env.INSTAGRAM_ACCESS_TOKEN),
      whatsappTokenConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      appUrl: process.env.APP_URL || '',
    });
  });

  app.get('/api/webhooks/recent', (_req: Request, res: Response) => {
    res.json({ events: recentWebhookEvents });
  });

  // Main server-side Gemini AI sales reply route
  app.post('/api/ai/reply', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`ai:${ip}`, 40, 60_000)) {
      res.status(429).json({ error: 'Too many reply requests. Please wait a moment and try again.' });
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      const rawChannel = body?.channel;
      const channel: Channel =
        rawChannel === 'whatsapp' || rawChannel === 'instagram' || rawChannel === 'messenger'
          ? rawChannel
          : 'messenger';

      const incomingMessage = clampString(body?.incomingMessage, 1500);
      if (!incomingMessage) {
        res.status(400).json({ error: 'Incoming message text is required.' });
        return;
      }

      const customerName = clampString(body?.customerName, 120) || 'Customer';

      const history: HistoryItem[] = Array.isArray(body?.history)
        ? body.history
            .slice(-16)
            .map((item) => {
              const obj = item as Record<string, unknown>;
              const sender: HistoryItem['sender'] =
                obj?.sender === 'ai_bot' || obj?.sender === 'agent' || obj?.sender === 'customer'
                  ? obj.sender
                  : 'customer';
              return { sender, text: clampString(obj?.text, 1200) };
            })
            .filter((item) => item.text.length > 0)
        : [];

      const rawPlaybook = (body?.playbook || {}) as Record<string, unknown>;
      const rawStyle = rawPlaybook.persuasionStyle;
      const persuasionStyle: PlaybookContext['persuasionStyle'] =
        rawStyle === 'urgent_closer' ||
        rawStyle === 'friendly_advisor' ||
        rawStyle === 'direct_value' ||
        rawStyle === 'consultative'
          ? rawStyle
          : 'consultative';

      const playbook: PlaybookContext = {
        storeName: clampString(rawPlaybook.storeName, 120) || 'My Store',
        sellerName: clampString(rawPlaybook.sellerName, 100) || 'Alex',
        currency: clampString(rawPlaybook.currency, 8) || '$',
        persuasionStyle,
        greetingMessage: clampString(rawPlaybook.greetingMessage, 400),
        maxDiscountPercent: Math.max(0, Math.min(50, Number(rawPlaybook.maxDiscountPercent) || 0)),
        shippingPolicy: clampString(rawPlaybook.shippingPolicy, 500),
        returnPolicy: clampString(rawPlaybook.returnPolicy, 500),
        customInstructions: clampString(rawPlaybook.customInstructions, 1200),
      };

      const products: ProductContext[] = Array.isArray(body?.products)
        ? body.products.slice(0, 30).map((item) => {
            const p = item as Record<string, unknown>;
            return {
              name: clampString(p?.name, 140),
              price: Math.max(0, Number(p?.price) || 0),
              compareAtPrice: Number(p?.compareAtPrice) || 0,
              stock: Math.max(0, Math.floor(Number(p?.stock) || 0)),
              category: clampString(p?.category, 80),
              shortPitch: clampString(p?.shortPitch, 400),
              benefits: clampString(p?.benefits, 500),
              objectionHandlers: clampString(p?.objectionHandlers, 500),
            };
          }).filter((p) => p.name.length > 0)
        : [];

      const result = await generateSalesReply({
        channel,
        customerName,
        incomingMessage,
        history,
        playbook,
        products,
      });

      res.json(result);
    } catch (error) {
      const err = error as Error & { statusCode?: number; status?: number };
      const status = err.statusCode || err.status || 500;
      const msg = err.message || 'Failed to generate AI sales reply.';
      console.error('AI Reply Error:', msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: msg });
    }
  });

  // Meta Webhook Verification (shared for Messenger, Instagram, WhatsApp)
  const handleMetaVerify = (req: Request, res: Response) => {
    const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
    const token = typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : '';
    const challenge = typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : '';
    const expectedToken = process.env.META_VERIFY_TOKEN;

    if (!expectedToken) {
      res.status(503).send('Webhook verify token is not configured on the server.');
      return;
    }

    if (mode === 'subscribe' && safeEqual(token, expectedToken)) {
      res.status(200).send(challenge);
      return;
    }

    res.status(403).send('Verification failed.');
  };

  app.get('/api/webhooks/meta', handleMetaVerify);
  app.get('/api/webhooks/whatsapp', handleMetaVerify);

  // Meta Webhook Receiver (Messenger, Instagram, WhatsApp Cloud API)
  const handleMetaWebhook = async (req: Request & { rawBody?: Buffer }, res: Response) => {
    if (!process.env.META_APP_SECRET) {
      res.status(503).json({ error: 'META_APP_SECRET is not configured on the server.' });
      return;
    }

    const signature = req.header('x-hub-signature-256');
    if (!verifyMetaSignature(req.rawBody, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    // Acknowledge immediately for Meta delivery requirements
    res.status(200).json({ received: true });

    const payload = req.body as Record<string, unknown>;
    const objectType = typeof payload?.object === 'string' ? payload.object : '';
    const entries = Array.isArray(payload?.entry) ? payload.entry : [];

    const defaultPlaybook: PlaybookContext = {
      storeName: 'AI Sellesman',
      sellerName: 'Rafi',
      currency: '$',
      persuasionStyle: 'consultative',
      greetingMessage: 'Welcome! ✨ Thanks for messaging AI Sellesman. Tell me which jewellery piece caught your eye and I will gladly help you! 💎💚',
      maxDiscountPercent: 10,
      shippingPolicy: 'Express tracked delivery in 2-4 business days with signature velvet gift box.',
      returnPolicy: '14-day easy size exchange and lifetime anti-tarnish shine guarantee.',
      customInstructions: 'Reply warmly with tasteful jewellery emojis in the buyer language.',
    };

    for (const entry of entries) {
      const entryObj = entry as Record<string, unknown>;

      // Messenger & Instagram messaging format
      if (Array.isArray(entryObj.messaging)) {
        const channel: Channel = objectType === 'instagram' ? 'instagram' : 'messenger';
        for (const msgEvent of entryObj.messaging) {
          const ev = msgEvent as {
            sender?: { id?: string };
            message?: { text?: string; is_echo?: boolean };
          };
          if (ev.message?.is_echo || !ev.sender?.id || !ev.message?.text) continue;
          const incomingText = clampString(ev.message.text, 1500);
          try {
            const reply = await generateSalesReply({
              channel,
              customerName: 'Buyer',
              incomingMessage: incomingText,
              history: [],
              playbook: defaultPlaybook,
              products: [],
            });
            const dispatched = await dispatchMetaReply(channel, ev.sender.id, reply.replyText);
            recordWebhookEvent({
              id: crypto.randomUUID(),
              channel,
              senderId: clampString(ev.sender.id, 64),
              incomingText,
              replyPreview: reply.replyText.slice(0, 140),
              dispatched,
              receivedAt: new Date().toISOString(),
            });
          } catch (err) {
            console.error(`Webhook auto-reply error (${channel}):`, err);
          }
        }
      }

      // WhatsApp Cloud API format
      if (Array.isArray(entryObj.changes)) {
        for (const change of entryObj.changes) {
          const changeObj = change as {
            value?: {
              messages?: Array<{ from?: string; type?: string; text?: { body?: string } }>;
            };
          };
          const messages = changeObj.value?.messages;
          if (!Array.isArray(messages)) continue;
          for (const msg of messages) {
            if (msg.type !== 'text' || !msg.from || !msg.text?.body) continue;
            const incomingText = clampString(msg.text.body, 1500);
            try {
              const reply = await generateSalesReply({
                channel: 'whatsapp',
                customerName: 'WhatsApp Buyer',
                incomingMessage: incomingText,
                history: [],
                playbook: defaultPlaybook,
                products: [],
              });
              const dispatched = await dispatchMetaReply('whatsapp', msg.from, reply.replyText);
              recordWebhookEvent({
                id: crypto.randomUUID(),
                channel: 'whatsapp',
                senderId: clampString(msg.from, 64),
                incomingText,
                replyPreview: reply.replyText.slice(0, 140),
                dispatched,
                receivedAt: new Date().toISOString(),
              });
            } catch (err) {
              console.error('Webhook auto-reply error (whatsapp):', err);
            }
          }
        }
      }
    }
  };

  app.post('/api/webhooks/meta', handleMetaWebhook);
  app.post('/api/webhooks/whatsapp', handleMetaWebhook);

  // Unknown API route guard
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Frontend serving: Vite middleware in dev, dist static in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response, next: NextFunction) => {
      if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath);
      } else {
        next();
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`AI Sellesman server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
