export type Channel = 'messenger' | 'whatsapp' | 'instagram';

export type PersuasionStyle =
  | 'consultative'
  | 'urgent_closer'
  | 'friendly_advisor'
  | 'direct_value';

export type PersuasionStage =
  | 'discovery'
  | 'pitch'
  | 'objection'
  | 'closing'
  | 'support'
  | 'none';

export type BuyingIntent = 'low' | 'medium' | 'high';

export type ConversationStatus = 'open' | 'converted' | 'needs_human';

export type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'cancelled';

export type MessageSender = 'customer' | 'ai_bot' | 'agent';

export type NavTab = 'inbox' | 'products' | 'orders' | 'salesman' | 'channels';

export const LIMITS = {
  id: 128,
  storeName: 120,
  sellerName: 100,
  currency: 8,
  greetingMessage: 400,
  policy: 500,
  customInstructions: 1200,
  productName: 140,
  sku: 60,
  category: 80,
  shortPitch: 400,
  benefits: 500,
  objectionHandlers: 500,
  imageUrl: 500,
  customerName: 120,
  customerContact: 160,
  messageText: 1800,
  detectedObjection: 120,
  rationale: 240,
  deliveryAddress: 300,
  notes: 300,
  accountHandle: 120,
} as const;

export interface Workspace {
  id: string;
  storeName: string;
  sellerName: string;
  currency: string;
  persuasionStyle: PersuasionStyle;
  greetingMessage: string;
  maxDiscountPercent: number;
  shippingPolicy: string;
  returnPolicy: string;
  customInstructions: string;
  seededDemo: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  compareAtPrice: number;
  stock: number;
  shortPitch: string;
  benefits: string;
  objectionHandlers: string;
  imageUrl: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Conversation {
  id: string;
  customerName: string;
  customerHandle: string;
  channel: Channel;
  status: ConversationStatus;
  aiAutoReply: boolean;
  buyingIntent: BuyingIntent;
  detectedObjection: string;
  lastPersuasionStage: PersuasionStage;
  lastRationale: string;
  suggestedProductName: string;
  lastMessageText: string;
  unreadCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  sender: MessageSender;
  text: string;
  persuasionStage: PersuasionStage;
  rationale: string;
  createdAt: number;
}

export interface SalesOrder {
  id: string;
  conversationId: string;
  customerName: string;
  customerContact: string;
  channel: Channel;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  deliveryAddress: string;
  status: OrderStatus;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChannelConfig {
  id: Channel;
  channel: Channel;
  accountHandle: string;
  autoReplyEnabled: boolean;
  replyDelaySec: number;
  businessHoursOnly: boolean;
  greetingTemplate: string;
  updatedAt: number;
}

export interface AiReplyResponse {
  replyText: string;
  persuasionStage: Exclude<PersuasionStage, 'none'>;
  buyingIntent: BuyingIntent;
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

export interface ChannelServerStatus {
  geminiConfigured: boolean;
  metaVerifyConfigured: boolean;
  metaAppSecretConfigured: boolean;
  messengerTokenConfigured: boolean;
  instagramTokenConfigured: boolean;
  whatsappTokenConfigured: boolean;
  appUrl: string;
}

export interface RecentWebhookEvent {
  id: string;
  channel: Channel;
  senderId: string;
  incomingText: string;
  replyPreview: string;
  dispatched: boolean;
  receivedAt: string;
}

export const GENERATED_IMAGES = {
  diamondRing: '/src/assets/images/jewel_diamond_ring_1798209123421.jpg',
  goldNecklace: '/src/assets/images/jewel_gold_necklace_1798209123462.jpg',
  emeraldEarrings: '/src/assets/images/jewel_emerald_earrings_1798209124063.jpg',
  goldBangle: '/src/assets/images/jewel_gold_bangle_1798209124475.jpg',
  sellerAvatar: '/src/assets/images/avatar_seller_1797937797347.jpg',
} as const;
