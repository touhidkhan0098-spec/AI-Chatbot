import { GENERATED_IMAGES, type Channel, type PersuasionStage } from '../types';

export const DEFAULT_WORKSPACE_FIELDS = {
  storeName: 'AI Sellesman',
  sellerName: 'Rafi',
  currency: '$',
  persuasionStyle: 'friendly_advisor' as const,
  greetingMessage:
    'Assalamu Alaikum & welcome ✨💎 Looking for a timeless ring, necklace, earrings, or a special gift? Tell me your vibe & I will help you pick the prettiest piece! 😊🎁',
  maxDiscountPercent: 10,
  shippingPolicy:
    'Free insured delivery on orders over $70 🚚 Arrives safely in 2–4 business days inside our luxury deep-green velvet gift box 🎁',
  returnPolicy:
    '14-day easy exchange & sizing guarantee plus a 1-year anti-tarnish shine warranty ✨✅',
  customInstructions:
    'Always write warm, charming, persuasive replies beautifully formatted with fitting emojis (✨💎💍🎁🚚😊💚). Highlight our luxury deep-green velvet gift box, anti-tarnish finish, and easy size exchange. If a buyer hesitates on price, you may offer up to 10% off to help close today. Reply in the exact language the buyer uses (English, Bangla, Banglish, etc.).',
};

export const SAMPLE_PRODUCTS = [
  {
    name: 'Celeste Solitaire Diamond Ring',
    sku: 'JWL-RG-101',
    category: 'Rings',
    price: 129,
    compareAtPrice: 165,
    stock: 9,
    shortPitch:
      'Timeless 18K gold-vermeil solitaire ring with a radiant lab-grown diamond centerpiece that catches light from every angle.',
    benefits:
      'Hypoallergenic, tarnish-free waterproof shine, comes with authenticity card & luxury velvet gift box. Free ring size exchange.',
    objectionHandlers:
      'Price: At $129 you get true fine-jewellery sparkle at a fraction of boutique markup, plus a 1-year shine warranty. Sizing: Free 14-day size exchange if it feels tight or loose.',
    imageUrl: GENERATED_IMAGES.diamondRing,
    active: true,
  },
  {
    name: 'Aurelia Layered Gold Necklace',
    sku: 'JWL-NK-204',
    category: 'Necklaces',
    price: 84,
    compareAtPrice: 112,
    stock: 16,
    shortPitch:
      'Effortless 3-tier 18K gold pendant necklace featuring a delicate sunburst charm and satin medallion.',
    benefits:
      'Feather-light for everyday wear, sweat- and perfume-resistant finish, adjustable 16–20 inch clasp so it layers seamlessly with any neckline.',
    objectionHandlers:
      'Fade worry: Triple-coated PVD gold finish resists turning green or dulling. Gifting: Arrives gift-ready in our signature deep-green box with ribbon.',
    imageUrl: GENERATED_IMAGES.goldNecklace,
    active: true,
  },
  {
    name: 'Verdi Emerald Drop Earrings',
    sku: 'JWL-ER-308',
    category: 'Earrings',
    price: 72,
    compareAtPrice: 95,
    stock: 6,
    shortPitch:
      'Deep emerald teardrop crystals framed in brushed yellow gold for weddings, dinners, and festive looks.',
    benefits:
      'Ultra-lightweight on ears, nickel-free posts safe for sensitive skin, rich emerald sparkle that photographs beautifully.',
    objectionHandlers:
      'Weight: Designed for all-evening comfort with zero ear pull. Stock: Only 6 pairs left in this batch.',
    imageUrl: GENERATED_IMAGES.emeraldEarrings,
    active: true,
  },
  {
    name: 'Sovereign Gold Cuff & Pavé Stack',
    sku: 'JWL-BG-412',
    category: 'Bracelets',
    price: 115,
    compareAtPrice: 148,
    stock: 12,
    shortPitch:
      'Sculpted mirror-polish 18K gold cuff bangle paired with a dainty diamond pavé stacking band.',
    benefits:
      'Wear together for a statement look or separately every day. Flexible hinge-free opening fits most wrists comfortably.',
    objectionHandlers:
      'Value: You receive both pieces as a matching set for $115 instead of buying separately. Guarantee: 14-day hassle-free exchange.',
    imageUrl: GENERATED_IMAGES.goldBangle,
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
    lastRationale: 'Highlighted luxury sparkle, gift box, and shine warranty with warm emojis to reassure value.',
    suggestedProductName: 'Celeste Solitaire Diamond Ring',
    messages: [
      {
        sender: 'customer',
        text: 'Hi! The solitaire diamond ring looks gorgeous. Does it lose its shine after daily wear?',
        persuasionStage: 'none',
        rationale: '',
      },
      {
        sender: 'ai_bot',
        text: 'Hey Nadia! 😊💍 It keeps its brilliant sparkle every day — it is crafted in tarnish-free, waterproof 18K gold vermeil and backed by our 1-year shine warranty! ✨\n\nRight now it is $129 (down from $165) inside our signature deep-green velvet gift box 🎁 plus free shipping 🚚. What ring size are you looking for? 💛',
        persuasionStage: 'pitch',
        rationale: 'Reassured durability with warranty, framed savings, and asked for ring size to keep momentum.',
      },
      {
        sender: 'customer',
        text: 'Size 7! Is there any chance of a tiny discount if I order today for my anniversary?',
        persuasionStage: 'none',
        rationale: '',
      },
    ],
  },
  {
    customerName: 'Farhana Akter',
    customerHandle: '@farhana.style',
    channel: 'instagram',
    status: 'open',
    aiAutoReply: true,
    buyingIntent: 'high',
    detectedObjection: '',
    lastPersuasionStage: 'closing',
    lastRationale: 'Shared scarcity count and festive styling compliment to encourage immediate order confirmation.',
    suggestedProductName: 'Verdi Emerald Drop Earrings',
    messages: [
      {
        sender: 'customer',
        text: 'Omg those emerald drop earrings!! Are they heavy for a wedding party?',
        persuasionStage: 'none',
        rationale: '',
      },
      {
        sender: 'ai_bot',
        text: 'Aww thank you Farhana! 💚✨ They are feather-light with nickel-free posts, so you can dance all night with zero discomfort! 💎\n\nWe only have 6 pairs left at $72 (was $95) — packed beautifully in our velvet box 🎁. Shall I save a pair for you before they sell out? 😊',
        persuasionStage: 'closing',
        rationale: 'Eliminated comfort hesitation and used real remaining stock count to invite confirmation.',
      },
    ],
  },
  {
    customerName: 'Maya Chen',
    customerHandle: 'fb.com/maya.chen',
    channel: 'messenger',
    status: 'open',
    aiAutoReply: true,
    buyingIntent: 'medium',
    detectedObjection: 'delivery',
    lastPersuasionStage: 'pitch',
    lastRationale: 'Paired layered styling appeal with clear 2–4 day delivery reassurance.',
    suggestedProductName: 'Aurelia Layered Gold Necklace',
    messages: [
      {
        sender: 'customer',
        text: 'Hi! Will the layered gold necklace tarnish with perfume, and how fast is delivery?',
        persuasionStage: 'none',
        rationale: '',
      },
      {
        sender: 'ai_bot',
        text: 'Hi Maya! 🌟💛 No worries at all — our triple-coated PVD gold finish is sweat- and perfume-resistant so it stays glowing! ✨\n\nOrders dispatch quickly and arrive safely in 2–4 business days 🚚 inside a gorgeous gift box 🎁. At $84 (down from $112), would you love me to reserve one for you? 😊',
        persuasionStage: 'pitch',
        rationale: 'Directly solved tarnish concern, gave delivery window, and presented a soft closing prompt.',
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
    replyDelaySec: 2,
    businessHoursOnly: false,
    greetingTemplate:
      'Assalamu Alaikum & welcome to AI Sellesman ✨💎 Let me know which ring, necklace, or gift caught your eye! 😊',
  },
  {
    channel: 'messenger',
    accountHandle: 'facebook.com/aisellesman',
    autoReplyEnabled: true,
    replyDelaySec: 2,
    businessHoursOnly: false,
    greetingTemplate:
      'Hey there! Welcome ✨ Looking for gold, diamond, or emerald jewellery today? Happy to help you pick! 💍🎁',
  },
  {
    channel: 'instagram',
    accountHandle: '@aisellesman.jewels',
    autoReplyEnabled: true,
    replyDelaySec: 2,
    businessHoursOnly: false,
    greetingTemplate:
      'Hey gorgeous! Thanks for the DM ✨💚 Tell me which piece you loved and I will share price & gift box details! 💎',
  },
];

export const SAMPLE_ORDERS = [
  {
    conversationId: '',
    customerName: 'Tasnim Islam',
    customerContact: '+1 415 555 0171',
    channel: 'whatsapp' as Channel,
    productName: 'Sovereign Gold Cuff & Pavé Stack',
    quantity: 1,
    unitPrice: 115,
    totalAmount: 115,
    deliveryAddress: '48 Oakwood Ave, Suite 4B',
    status: 'confirmed' as const,
    notes: 'Include deep-green ribbon gift note 🎁',
  },
];
