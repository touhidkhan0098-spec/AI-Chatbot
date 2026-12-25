import { GENERATED_IMAGES, type Channel, type PersuasionStage } from '../types';

export const DEFAULT_WORKSPACE_FIELDS = {
  storeName: 'Northside Goods',
  sellerName: 'Samir',
  currency: '$',
  persuasionStyle: 'consultative' as const,
  greetingMessage:
    'Hey there! Thanks for reaching out. Tell me what you are looking for and I will help you find the best match right away.',
  maxDiscountPercent: 10,
  shippingPolicy:
    'Free express tracked shipping on orders over $75. Dispatched within 24 hours, arriving in 2-4 business days.',
  returnPolicy:
    '30-day no-questions-asked return & exchange guarantee plus a 12-month warranty on electronics.',
  customInstructions:
    'Always highlight the 30-day guarantee when buyers hesitate on trust. Only offer up to 10% off if a buyer specifically hesitates on price. Keep replies short, natural, and end with one clear next step to confirm the order.',
};

export const SAMPLE_PRODUCTS = [
  {
    name: 'Vance Titanium Smartwatch',
    sku: 'WTCH-TI-01',
    category: 'Wearables',
    price: 189,
    compareAtPrice: 249,
    stock: 14,
    shortPitch:
      'Lightweight brushed titanium smartwatch with 10-day battery life, crisp AMOLED face, and water resistance.',
    benefits:
      'Tracks sleep, heart rate, and workouts accurately. Pairs seamlessly with iPhone and Android. Includes breathable woven band.',
    objectionHandlers:
      'Price: At $189 it replaces watches twice the price and includes a 12-month warranty. Trust: 30-day hassle-free return if it does not feel right on your wrist.',
    imageUrl: GENERATED_IMAGES.smartwatch,
    active: true,
  },
  {
    name: 'Aura ANC Wireless Earbuds',
    sku: 'AUD-ANC-04',
    category: 'Audio',
    price: 94,
    compareAtPrice: 129,
    stock: 28,
    shortPitch:
      'Matte charcoal earbuds with active noise cancellation, 36-hour case battery, and crystal-clear call mics.',
    benefits:
      'Blocks traffic and office noise instantly. Multipoint Bluetooth switches between phone and laptop automatically.',
    objectionHandlers:
      'Fit: Ships with 4 soft silicone tip sizes. Quality: Studio-tuned warm bass and 30-day risk-free trial.',
    imageUrl: GENERATED_IMAGES.earbuds,
    active: true,
  },
  {
    name: 'Mercer Full-Grain Crossbody',
    sku: 'BAG-LG-02',
    category: 'Accessories',
    price: 138,
    compareAtPrice: 175,
    stock: 7,
    shortPitch:
      'Hand-stitched cognac full-grain leather crossbody bag with brushed brass clasp and padded tablet pocket.',
    benefits:
      'Ages beautifully with daily wear, fits an 11-inch tablet plus everyday essentials, adjustable wide strap for all-day comfort.',
    objectionHandlers:
      'Durability: Real full-grain leather, not synthetic PU. Stock: Only 7 pieces left in this batch.',
    imageUrl: GENERATED_IMAGES.leatherBag,
    active: true,
  },
  {
    name: 'Solace Botanical Serum Duo',
    sku: 'SKN-SR-09',
    category: 'Skincare',
    price: 68,
    compareAtPrice: 88,
    stock: 41,
    shortPitch:
      'Morning brightening Vitamin C + overnight barrier repair serum duo formulated for sensitive skin.',
    benefits:
      'Fragrance-free, dermatologist tested, visibly smoother texture in 2 weeks. Lasts roughly 90 days of daily use.',
    objectionHandlers:
      'Sensitive skin: Zero artificial fragrance or harsh drying alcohols. Value: Works out to less than $0.75 per day.',
    imageUrl: GENERATED_IMAGES.skincareSet,
    active: true,
  },
];

export const SAMPLE_CONVERSATIONS: Array<{
  customerName: string;
  customerHandle: string;
  channel: Channel;
  status: 'open' | 'converted' | 'needs_human';
  aiAutoReply: boolean;
  buyingIntent: 'low' | 'medium' | 'high';
  detectedObjection: string;
  lastPersuasionStage: PersuasionStage;
  lastRationale: string;
  suggestedProductName: string;
  messages: Array<{
    sender: 'customer' | 'ai_bot' | 'agent';
    text: string;
    persuasionStage: PersuasionStage;
    rationale: string;
  }>;
}> = [
  {
    customerName: 'Nadia Rahman',
    customerHandle: '+1 415 555 0192',
    channel: 'whatsapp',
    status: 'open',
    aiAutoReply: true,
    buyingIntent: 'high',
    detectedObjection: 'price',
    lastPersuasionStage: 'objection',
    lastRationale: 'Anchored value against original retail and offered the 30-day risk-free guarantee.',
    suggestedProductName: 'Vance Titanium Smartwatch',
    messages: [
      {
        sender: 'customer',
        text: 'Hi! Saw the titanium smartwatch. Looks really clean, how long does the battery actually last?',
        persuasionStage: 'none',
        rationale: '',
      },
      {
        sender: 'ai_bot',
        text: 'Hey Nadia! It gets a full 10 days on normal daily use (sleep tracking + notifications included). Right now it is $189 instead of $249 with free express shipping and a 12-month warranty. Are you pairing it with iPhone or Android?',
        persuasionStage: 'pitch',
        rationale: 'Answered battery question directly, framed discount, and asked an easy engagement question.',
      },
      {
        sender: 'customer',
        text: 'iPhone. Honestly love it but $189 feels a bit steep if I am not sure about the strap comfort.',
        persuasionStage: 'none',
        rationale: '',
      },
    ],
  },
  {
    customerName: 'Daniel Ortiz',
    customerHandle: '@daniel.ortiz',
    channel: 'instagram',
    status: 'open',
    aiAutoReply: true,
    buyingIntent: 'medium',
    detectedObjection: 'delivery',
    lastPersuasionStage: 'discovery',
    lastRationale: 'Matched noise-canceling earbuds to commute use case and confirmed shipping timeline.',
    suggestedProductName: 'Aura ANC Wireless Earbuds',
    messages: [
      {
        sender: 'customer',
        text: 'Yo do the matte earbuds actually block subway noise? And can I get them before Friday?',
        persuasionStage: 'none',
        rationale: '',
      },
      {
        sender: 'ai_bot',
        text: 'Hey Daniel! Yes—active noise cancellation cuts out low engine rumble and chatter easily, and you get 36 hours with the case. We dispatch within 24 hours with 2-4 day tracked shipping, so ordering today puts you right on track for Friday. Want me to reserve a pair at $94?',
        persuasionStage: 'pitch',
        rationale: 'Validated commuting noise cancellation and created timely momentum around Friday delivery.',
      },
    ],
  },
  {
    customerName: 'Maya Chen',
    customerHandle: 'fb.com/maya.chen',
    channel: 'messenger',
    status: 'open',
    aiAutoReply: true,
    buyingIntent: 'high',
    detectedObjection: '',
    lastPersuasionStage: 'closing',
    lastRationale: 'Called out limited batch scarcity gently and asked for delivery details.',
    suggestedProductName: 'Mercer Full-Grain Crossbody',
    messages: [
      {
        sender: 'customer',
        text: 'Hi! Will an 11 inch iPad fit comfortably inside the cognac leather crossbody?',
        persuasionStage: 'none',
        rationale: '',
      },
      {
        sender: 'ai_bot',
        text: 'Hi Maya! Yes, it has a dedicated padded compartment built specifically for an 11-inch tablet plus room for a wallet, keys, and charger. We only have 7 left in this full-grain batch at $138 (down from $175) with free shipping. Would you like me to hold one for you?',
        persuasionStage: 'closing',
        rationale: 'Confirmed exact fit and used real inventory count to move cleanly toward checkout.',
      },
    ],
  },
];

export const DEFAULT_CHANNELS: Array<{
  channel: Channel;
  accountHandle: string;
  autoReplyEnabled: boolean;
  replyDelaySec: number;
  businessHoursOnly: boolean;
  greetingTemplate: string;
}> = [
  {
    channel: 'whatsapp',
    accountHandle: '+1 (415) 555-0148',
    autoReplyEnabled: true,
    replyDelaySec: 3,
    businessHoursOnly: false,
    greetingTemplate: 'Hi! Thanks for messaging Northside Goods on WhatsApp. How can I help you today?',
  },
  {
    channel: 'messenger',
    accountHandle: 'facebook.com/northsidegoods',
    autoReplyEnabled: true,
    replyDelaySec: 2,
    businessHoursOnly: false,
    greetingTemplate: 'Hey! Welcome to Northside Goods. Looking for pricing, sizing, or delivery info?',
  },
  {
    channel: 'instagram',
    accountHandle: '@northsidegoods',
    autoReplyEnabled: true,
    replyDelaySec: 2,
    businessHoursOnly: false,
    greetingTemplate: 'Hey! Thanks for the DM. Let me know which piece caught your eye and I will share details.',
  },
];
