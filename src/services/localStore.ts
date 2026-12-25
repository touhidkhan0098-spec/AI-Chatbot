import {
  LIMITS,
  type BuyingIntent,
  type Channel,
  type ChannelConfig,
  type ChatMessage,
  type Conversation,
  type ConversationStatus,
  type MessageSender,
  type OrderStatus,
  type PersuasionStage,
  type PersuasionStyle,
  type Product,
  type SalesOrder,
  type Workspace,
} from '../types';
import {
  DEFAULT_CHANNELS,
  DEFAULT_WORKSPACE_FIELDS,
  SAMPLE_CONVERSATIONS,
  SAMPLE_ORDERS,
  SAMPLE_PRODUCTS,
} from './seedData';

const STORAGE_KEY = 'ai_sellesman_store_v1';

interface StoreState {
  workspace: Workspace;
  products: Product[];
  conversations: Conversation[];
  messages: Record<string, ChatMessage[]>;
  orders: SalesOrder[];
  channels: ChannelConfig[];
}

type Listener = (state: StoreState) => void;
const listeners = new Set<Listener>();

function clamp(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function safeImageUrl(url: string | undefined): string {
  const cleaned = clamp(url, LIMITS.imageUrl);
  if (!cleaned) return '';
  if (cleaned.startsWith('/') || cleaned.startsWith('https://')) {
    return cleaned;
  }
  return '';
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildInitialState(): StoreState {
  const now = Date.now();
  const workspace: Workspace = {
    id: 'local',
    storeName: DEFAULT_WORKSPACE_FIELDS.storeName,
    sellerName: DEFAULT_WORKSPACE_FIELDS.sellerName,
    currency: DEFAULT_WORKSPACE_FIELDS.currency,
    persuasionStyle: DEFAULT_WORKSPACE_FIELDS.persuasionStyle as PersuasionStyle,
    greetingMessage: DEFAULT_WORKSPACE_FIELDS.greetingMessage,
    maxDiscountPercent: DEFAULT_WORKSPACE_FIELDS.maxDiscountPercent,
    shippingPolicy: DEFAULT_WORKSPACE_FIELDS.shippingPolicy,
    returnPolicy: DEFAULT_WORKSPACE_FIELDS.returnPolicy,
    customInstructions: DEFAULT_WORKSPACE_FIELDS.customInstructions,
    seededDemo: true,
    createdAt: now,
    updatedAt: now,
  };

  const products: Product[] = SAMPLE_PRODUCTS.map((p, idx) => ({
    id: `prod_seed_${idx + 1}`,
    ...p,
    createdAt: now - (SAMPLE_PRODUCTS.length - idx) * 60_000,
    updatedAt: now - (SAMPLE_PRODUCTS.length - idx) * 60_000,
  }));

  const conversations: Conversation[] = [];
  const messages: Record<string, ChatMessage[]> = {};

  SAMPLE_CONVERSATIONS.forEach((c, idx) => {
    const convId = `conv_seed_${idx + 1}`;
    const baseTime = now - (idx + 1) * 900_000;
    const convMessages: ChatMessage[] = c.messages.map((m, mIdx) => ({
      id: `msg_seed_${idx + 1}_${mIdx + 1}`,
      conversationId: convId,
      sender: m.sender,
      text: m.text,
      persuasionStage: m.persuasionStage,
      rationale: m.rationale,
      createdAt: baseTime + mIdx * 120_000,
    }));
    const lastMsg = convMessages[convMessages.length - 1];
    messages[convId] = convMessages;
    conversations.push({
      id: convId,
      customerName: c.customerName,
      customerHandle: c.customerHandle,
      channel: c.channel,
      status: c.status,
      aiAutoReply: c.aiAutoReply,
      buyingIntent: c.buyingIntent,
      detectedObjection: c.detectedObjection,
      lastPersuasionStage: c.lastPersuasionStage,
      lastRationale: c.lastRationale,
      suggestedProductName: c.suggestedProductName,
      lastMessageText: lastMsg?.text || '',
      unreadCount: idx === 0 ? 1 : 0,
      createdAt: baseTime,
      updatedAt: lastMsg?.createdAt || baseTime,
    });
  });

  const orders: SalesOrder[] = SAMPLE_ORDERS.map((o, idx) => ({
    id: `ord_seed_${idx + 1}`,
    ...o,
    createdAt: now - 3_600_000,
    updatedAt: now - 3_600_000,
  }));

  const channels: ChannelConfig[] = DEFAULT_CHANNELS.map((ch) => ({
    id: ch.channel,
    ...ch,
    updatedAt: now,
  }));

  return { workspace, products, conversations, messages, orders, channels };
}

function loadState(): StoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    if (!parsed.workspace || !Array.isArray(parsed.products) || !Array.isArray(parsed.conversations)) {
      const seeded = buildInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return {
      workspace: parsed.workspace,
      products: parsed.products,
      conversations: parsed.conversations,
      messages: parsed.messages && typeof parsed.messages === 'object' ? parsed.messages : {},
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      channels: Array.isArray(parsed.channels) ? parsed.channels : DEFAULT_CHANNELS.map((ch) => ({ id: ch.channel, ...ch, updatedAt: Date.now() })),
    };
  } catch {
    return buildInitialState();
  }
}

let currentState: StoreState | null = null;

function getState(): StoreState {
  if (!currentState) {
    currentState = loadState();
  }
  return currentState;
}

function commit(next: StoreState): void {
  currentState = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors gracefully
  }
  listeners.forEach((cb) => cb(next));
}

export function subscribeStore(listener: Listener): () => void {
  listeners.add(listener);
  listener(getState());
  return () => {
    listeners.delete(listener);
  };
}

export function updateWorkspace(
  updates: Partial<{
    storeName: string;
    sellerName: string;
    currency: string;
    persuasionStyle: PersuasionStyle;
    greetingMessage: string;
    maxDiscountPercent: number;
    shippingPolicy: string;
    returnPolicy: string;
    customInstructions: string;
  }>
): void {
  const s = getState();
  const nextWs: Workspace = {
    ...s.workspace,
    storeName: updates.storeName !== undefined ? clamp(updates.storeName, LIMITS.storeName) || 'AI Sellesman' : s.workspace.storeName,
    sellerName: updates.sellerName !== undefined ? clamp(updates.sellerName, LIMITS.sellerName) || 'Rafi' : s.workspace.sellerName,
    currency: updates.currency !== undefined ? clamp(updates.currency, LIMITS.currency) || '$' : s.workspace.currency,
    persuasionStyle: updates.persuasionStyle ?? s.workspace.persuasionStyle,
    greetingMessage: updates.greetingMessage !== undefined ? clamp(updates.greetingMessage, LIMITS.greetingMessage) : s.workspace.greetingMessage,
    maxDiscountPercent:
      updates.maxDiscountPercent !== undefined
        ? Math.max(0, Math.min(50, Math.round(Number(updates.maxDiscountPercent) || 0)))
        : s.workspace.maxDiscountPercent,
    shippingPolicy: updates.shippingPolicy !== undefined ? clamp(updates.shippingPolicy, LIMITS.policy) : s.workspace.shippingPolicy,
    returnPolicy: updates.returnPolicy !== undefined ? clamp(updates.returnPolicy, LIMITS.policy) : s.workspace.returnPolicy,
    customInstructions:
      updates.customInstructions !== undefined
        ? clamp(updates.customInstructions, LIMITS.customInstructions)
        : s.workspace.customInstructions,
    updatedAt: Date.now(),
  };
  commit({ ...s, workspace: nextWs });
}

export function saveProduct(
  input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): string {
  const s = getState();
  const now = Date.now();
  const id = existingId || makeId('prod');
  const cleanFields = {
    name: clamp(input.name, LIMITS.productName) || 'Untitled Piece',
    sku: clamp(input.sku, LIMITS.sku),
    category: clamp(input.category, LIMITS.category) || 'Jewellery',
    price: Math.max(0, Math.min(1_000_000, Number(input.price) || 0)),
    compareAtPrice: Math.max(0, Math.min(1_000_000, Number(input.compareAtPrice) || 0)),
    stock: Math.max(0, Math.min(1_000_000, Math.floor(Number(input.stock) || 0))),
    shortPitch: clamp(input.shortPitch, LIMITS.shortPitch),
    benefits: clamp(input.benefits, LIMITS.benefits),
    objectionHandlers: clamp(input.objectionHandlers, LIMITS.objectionHandlers),
    imageUrl: safeImageUrl(input.imageUrl),
    active: Boolean(input.active),
  };

  const products = existingId
    ? s.products.map((p) => (p.id === existingId ? { ...p, ...cleanFields, updatedAt: now } : p))
    : [{ id, ...cleanFields, createdAt: now, updatedAt: now }, ...s.products];

  commit({ ...s, products });
  return id;
}

export function deleteProduct(productId: string): void {
  const s = getState();
  commit({ ...s, products: s.products.filter((p) => p.id !== productId) });
}

export function createConversation(input: {
  customerName: string;
  customerHandle: string;
  channel: Channel;
  initialMessage?: string;
}): Conversation {
  const s = getState();
  const now = Date.now();
  const convId = makeId('conv');
  const firstText = clamp(input.initialMessage, LIMITS.messageText);

  const conv: Conversation = {
    id: convId,
    customerName: clamp(input.customerName, LIMITS.customerName) || 'New Buyer',
    customerHandle: clamp(input.customerHandle, LIMITS.customerContact) || input.channel,
    channel: input.channel,
    status: 'open',
    aiAutoReply: true,
    buyingIntent: 'medium',
    detectedObjection: '',
    lastPersuasionStage: 'none',
    lastRationale: '',
    suggestedProductName: '',
    lastMessageText: firstText || 'New conversation started',
    unreadCount: firstText ? 1 : 0,
    createdAt: now,
    updatedAt: now,
  };

  const initialMsgs: ChatMessage[] = firstText
    ? [
        {
          id: makeId('msg'),
          conversationId: convId,
          sender: 'customer',
          text: firstText,
          persuasionStage: 'none',
          rationale: '',
          createdAt: now,
        },
      ]
    : [];

  commit({
    ...s,
    conversations: [conv, ...s.conversations],
    messages: { ...s.messages, [convId]: initialMsgs },
  });
  return conv;
}

export function addMessage(
  conversationId: string,
  sender: MessageSender,
  text: string,
  persuasionStage: PersuasionStage = 'none',
  rationale = ''
): ChatMessage {
  const s = getState();
  const cleanText = clamp(text, LIMITS.messageText);
  const msg: ChatMessage = {
    id: makeId('msg'),
    conversationId,
    sender,
    text: cleanText,
    persuasionStage,
    rationale: clamp(rationale, LIMITS.rationale),
    createdAt: Date.now(),
  };

  const prev = s.messages[conversationId] || [];
  const conversations = s.conversations
    .map((c) =>
      c.id === conversationId
        ? { ...c, lastMessageText: cleanText, updatedAt: msg.createdAt }
        : c
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);

  commit({
    ...s,
    conversations,
    messages: { ...s.messages, [conversationId]: [...prev, msg] },
  });
  return msg;
}

export function updateConversationMeta(
  conversationId: string,
  updates: Partial<{
    status: ConversationStatus;
    aiAutoReply: boolean;
    buyingIntent: BuyingIntent;
    detectedObjection: string;
    lastPersuasionStage: PersuasionStage;
    lastRationale: string;
    suggestedProductName: string;
    lastMessageText: string;
    unreadCount: number;
  }>
): void {
  const s = getState();
  const now = Date.now();
  const conversations = s.conversations.map((c) => {
    if (c.id !== conversationId) return c;
    return {
      ...c,
      status: updates.status ?? c.status,
      aiAutoReply: updates.aiAutoReply ?? c.aiAutoReply,
      buyingIntent: updates.buyingIntent ?? c.buyingIntent,
      detectedObjection:
        updates.detectedObjection !== undefined
          ? clamp(updates.detectedObjection, LIMITS.detectedObjection)
          : c.detectedObjection,
      lastPersuasionStage: updates.lastPersuasionStage ?? c.lastPersuasionStage,
      lastRationale:
        updates.lastRationale !== undefined
          ? clamp(updates.lastRationale, LIMITS.rationale)
          : c.lastRationale,
      suggestedProductName:
        updates.suggestedProductName !== undefined
          ? clamp(updates.suggestedProductName, LIMITS.productName)
          : c.suggestedProductName,
      lastMessageText:
        updates.lastMessageText !== undefined
          ? clamp(updates.lastMessageText, LIMITS.messageText)
          : c.lastMessageText,
      unreadCount:
        updates.unreadCount !== undefined
          ? Math.max(0, Math.floor(Number(updates.unreadCount) || 0))
          : c.unreadCount,
      updatedAt: now,
    };
  });
  commit({ ...s, conversations });
}

export function deleteConversation(conversationId: string): void {
  const s = getState();
  const nextMessages = { ...s.messages };
  delete nextMessages[conversationId];
  commit({
    ...s,
    conversations: s.conversations.filter((c) => c.id !== conversationId),
    messages: nextMessages,
  });
}

export function createOrder(input: {
  conversationId: string;
  customerName: string;
  customerContact: string;
  channel: Channel;
  productName: string;
  quantity: number;
  unitPrice: number;
  deliveryAddress: string;
  notes: string;
}): SalesOrder {
  const s = getState();
  const now = Date.now();
  const qty = Math.max(1, Math.min(9999, Math.floor(Number(input.quantity) || 1)));
  const unitPrice = Math.max(0, Math.min(1_000_000, Number(input.unitPrice) || 0));
  const order: SalesOrder = {
    id: makeId('ord'),
    conversationId: clamp(input.conversationId, LIMITS.id),
    customerName: clamp(input.customerName, LIMITS.customerName) || 'Customer',
    customerContact: clamp(input.customerContact, LIMITS.customerContact),
    channel: input.channel,
    productName: clamp(input.productName, LIMITS.productName) || 'Jewellery Order',
    quantity: qty,
    unitPrice,
    totalAmount: Math.round(qty * unitPrice * 100) / 100,
    deliveryAddress: clamp(input.deliveryAddress, LIMITS.deliveryAddress),
    status: 'new',
    notes: clamp(input.notes, LIMITS.notes),
    createdAt: now,
    updatedAt: now,
  };
  commit({ ...s, orders: [order, ...s.orders] });
  return order;
}

export function updateOrderStatus(orderId: string, status: OrderStatus): void {
  const s = getState();
  const now = Date.now();
  commit({
    ...s,
    orders: s.orders.map((o) => (o.id === orderId ? { ...o, status, updatedAt: now } : o)),
  });
}

export function saveChannelConfig(
  config: Omit<ChannelConfig, 'id' | 'updatedAt'>
): void {
  const s = getState();
  const now = Date.now();
  const next: ChannelConfig = {
    id: config.channel,
    channel: config.channel,
    accountHandle: clamp(config.accountHandle, LIMITS.accountHandle),
    autoReplyEnabled: Boolean(config.autoReplyEnabled),
    replyDelaySec: Math.max(0, Math.min(120, Math.floor(Number(config.replyDelaySec) || 0))),
    businessHoursOnly: Boolean(config.businessHoursOnly),
    greetingTemplate: clamp(config.greetingTemplate, LIMITS.greetingMessage),
    updatedAt: now,
  };
  const exists = s.channels.some((c) => c.channel === config.channel);
  const channels = exists
    ? s.channels.map((c) => (c.channel === config.channel ? next : c))
    : [...s.channels, next];
  commit({ ...s, channels });
}

export function resetDemoStore(): void {
  commit(buildInitialState());
}
