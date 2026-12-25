import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  LIMITS,
  type Channel,
  type ChannelConfig,
  type ChatMessage,
  type Conversation,
  type ConversationStatus,
  type BuyingIntent,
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
  SAMPLE_PRODUCTS,
} from './seedData';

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
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, LIMITS.id);
}

export async function ensureWorkspace(uid: string, displayName?: string | null): Promise<Workspace> {
  const path = `workspaces/${uid}`;
  const ref = doc(db, 'workspaces', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<Workspace, 'id'>) };
    }

    const sellerName = clamp(displayName?.split(' ')[0] || DEFAULT_WORKSPACE_FIELDS.sellerName, LIMITS.sellerName);
    const payload = {
      ownerId: uid,
      storeName: clamp(DEFAULT_WORKSPACE_FIELDS.storeName, LIMITS.storeName),
      sellerName,
      currency: clamp(DEFAULT_WORKSPACE_FIELDS.currency, LIMITS.currency),
      persuasionStyle: DEFAULT_WORKSPACE_FIELDS.persuasionStyle as PersuasionStyle,
      greetingMessage: clamp(DEFAULT_WORKSPACE_FIELDS.greetingMessage, LIMITS.greetingMessage),
      maxDiscountPercent: DEFAULT_WORKSPACE_FIELDS.maxDiscountPercent,
      shippingPolicy: clamp(DEFAULT_WORKSPACE_FIELDS.shippingPolicy, LIMITS.policy),
      returnPolicy: clamp(DEFAULT_WORKSPACE_FIELDS.returnPolicy, LIMITS.policy),
      customInstructions: clamp(DEFAULT_WORKSPACE_FIELDS.customInstructions, LIMITS.customInstructions),
      seededDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);

    // Ensure default channel configs exist in the same boot flow
    for (const ch of DEFAULT_CHANNELS) {
      const chId = `${uid}_${ch.channel}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, LIMITS.id);
      await setDoc(doc(db, 'channels', chId), {
        ownerId: uid,
        channel: ch.channel,
        accountHandle: clamp(ch.accountHandle, LIMITS.accountHandle),
        autoReplyEnabled: ch.autoReplyEnabled,
        replyDelaySec: ch.replyDelaySec,
        businessHoursOnly: ch.businessHoursOnly,
        greetingTemplate: clamp(ch.greetingTemplate, LIMITS.greetingMessage),
        updatedAt: serverTimestamp(),
      });
    }

    return { id: uid, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateWorkspace(
  uid: string,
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
    seededDemo: boolean;
  }>
): Promise<void> {
  const path = `workspaces/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.storeName !== undefined) clean.storeName = clamp(updates.storeName, LIMITS.storeName) || 'My Store';
  if (updates.sellerName !== undefined) clean.sellerName = clamp(updates.sellerName, LIMITS.sellerName) || 'Seller';
  if (updates.currency !== undefined) clean.currency = clamp(updates.currency, LIMITS.currency) || '$';
  if (updates.persuasionStyle !== undefined) clean.persuasionStyle = updates.persuasionStyle;
  if (updates.greetingMessage !== undefined) clean.greetingMessage = clamp(updates.greetingMessage, LIMITS.greetingMessage);
  if (updates.maxDiscountPercent !== undefined) {
    clean.maxDiscountPercent = Math.max(0, Math.min(50, Math.round(Number(updates.maxDiscountPercent) || 0)));
  }
  if (updates.shippingPolicy !== undefined) clean.shippingPolicy = clamp(updates.shippingPolicy, LIMITS.policy);
  if (updates.returnPolicy !== undefined) clean.returnPolicy = clamp(updates.returnPolicy, LIMITS.policy);
  if (updates.customInstructions !== undefined) {
    clean.customInstructions = clamp(updates.customInstructions, LIMITS.customInstructions);
  }
  if (updates.seededDemo !== undefined) clean.seededDemo = Boolean(updates.seededDemo);

  try {
    await updateDoc(doc(db, 'workspaces', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedSampleCatalogAndChats(uid: string): Promise<void> {
  const path = `workspaces/${uid}`;
  try {
    // Check sentinel flag so demo data is only seeded once per user click
    const wsSnap = await getDoc(doc(db, 'workspaces', uid));
    if (wsSnap.exists() && wsSnap.data()?.seededDemo === true) {
      return;
    }

    const batch = writeBatch(db);

    for (const p of SAMPLE_PRODUCTS) {
      const id = makeId('prod');
      batch.set(doc(db, 'products', id), {
        ownerId: uid,
        name: clamp(p.name, LIMITS.productName),
        sku: clamp(p.sku, LIMITS.sku),
        category: clamp(p.category, LIMITS.category),
        price: Number(p.price) || 0,
        compareAtPrice: Number(p.compareAtPrice) || 0,
        stock: Math.max(0, Math.floor(Number(p.stock) || 0)),
        shortPitch: clamp(p.shortPitch, LIMITS.shortPitch),
        benefits: clamp(p.benefits, LIMITS.benefits),
        objectionHandlers: clamp(p.objectionHandlers, LIMITS.objectionHandlers),
        imageUrl: safeImageUrl(p.imageUrl),
        active: Boolean(p.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Create sample conversations first (commit batch before messages subcollection for Master Gate exists())
    const convIds: string[] = [];
    for (const c of SAMPLE_CONVERSATIONS) {
      const convId = makeId('conv');
      convIds.push(convId);
      const lastMsg = c.messages[c.messages.length - 1];
      batch.set(doc(db, 'conversations', convId), {
        ownerId: uid,
        customerName: clamp(c.customerName, LIMITS.customerName),
        customerHandle: clamp(c.customerHandle, LIMITS.customerContact),
        channel: c.channel,
        status: c.status,
        aiAutoReply: c.aiAutoReply,
        buyingIntent: c.buyingIntent,
        detectedObjection: clamp(c.detectedObjection, LIMITS.detectedObjection),
        lastPersuasionStage: c.lastPersuasionStage,
        lastRationale: clamp(c.lastRationale, LIMITS.rationale),
        suggestedProductName: clamp(c.suggestedProductName, LIMITS.productName),
        lastMessageText: clamp(lastMsg?.text || '', LIMITS.messageText),
        unreadCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    // Write messages in a second batch so parent conversations exist for Firestore rules Master Gate
    const msgBatch = writeBatch(db);
    SAMPLE_CONVERSATIONS.forEach((c, idx) => {
      const convId = convIds[idx];
      c.messages.forEach((m, mIdx) => {
        const msgId = makeId(`msg${mIdx}`);
        msgBatch.set(doc(db, 'conversations', convId, 'messages', msgId), {
          ownerId: uid,
          conversationId: convId,
          sender: m.sender,
          text: clamp(m.text, LIMITS.messageText),
          persuasionStage: m.persuasionStage,
          rationale: clamp(m.rationale, LIMITS.rationale),
          createdAt: serverTimestamp(),
        });
      });
    });
    msgBatch.update(doc(db, 'workspaces', uid), {
      seededDemo: true,
      updatedAt: serverTimestamp(),
    });
    await msgBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Subscriptions (bounded with limit)
export function subscribeProducts(
  uid: string,
  onData: (items: Product[]) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeConversations(
  uid: string,
  onData: (items: Conversation[]) => void
): Unsubscribe {
  const path = 'conversations';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }))
        .sort((a, b) => {
          const tA = (a.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tB = (b.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tB - tA;
        });
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeMessages(
  uid: string,
  conversationId: string,
  onData: (items: ChatMessage[]) => void
): Unsubscribe {
  const path = `conversations/${conversationId}/messages`;
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    where('ownerId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, 'id'>),
        }))
        .sort((a, b) => {
          const tA = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tB = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tA - tB;
        });
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeOrders(
  uid: string,
  onData: (items: SalesOrder[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<SalesOrder, 'id'>) }))
        .sort((a, b) => {
          const tA = (a.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tB = (b.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tB - tA;
        });
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeChannels(
  uid: string,
  onData: (items: ChannelConfig[]) => void
): Unsubscribe {
  const path = 'channels';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.data().channel as Channel,
        ...(d.data() as Omit<ChannelConfig, 'id'>),
      }));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

// Product CRUD
export async function saveProduct(
  uid: string,
  input: Omit<Product, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || makeId('prod');
  const path = `products/${id}`;
  const cleanFields = {
    name: clamp(input.name, LIMITS.productName) || 'Untitled Product',
    sku: clamp(input.sku, LIMITS.sku),
    category: clamp(input.category, LIMITS.category) || 'General',
    price: Math.max(0, Math.min(1_000_000, Number(input.price) || 0)),
    compareAtPrice: Math.max(0, Math.min(1_000_000, Number(input.compareAtPrice) || 0)),
    stock: Math.max(0, Math.min(1_000_000, Math.floor(Number(input.stock) || 0))),
    shortPitch: clamp(input.shortPitch, LIMITS.shortPitch),
    benefits: clamp(input.benefits, LIMITS.benefits),
    objectionHandlers: clamp(input.objectionHandlers, LIMITS.objectionHandlers),
    imageUrl: safeImageUrl(input.imageUrl),
    active: Boolean(input.active),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'products', existingId), {
        ...cleanFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'products', id), {
        ownerId: uid,
        ...cleanFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Conversations & Messages
export async function createConversation(
  uid: string,
  input: {
    customerName: string;
    customerHandle: string;
    channel: Channel;
    initialMessage?: string;
  }
): Promise<string> {
  const convId = makeId('conv');
  const path = `conversations/${convId}`;
  const firstText = clamp(input.initialMessage, LIMITS.messageText);

  try {
    await setDoc(doc(db, 'conversations', convId), {
      ownerId: uid,
      customerName: clamp(input.customerName, LIMITS.customerName) || 'New Buyer',
      customerHandle: clamp(input.customerHandle, LIMITS.customerContact) || input.channel,
      channel: input.channel,
      status: 'open' as ConversationStatus,
      aiAutoReply: true,
      buyingIntent: 'medium' as BuyingIntent,
      detectedObjection: '',
      lastPersuasionStage: 'none' as PersuasionStage,
      lastRationale: '',
      suggestedProductName: '',
      lastMessageText: firstText || 'New conversation started',
      unreadCount: firstText ? 1 : 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (firstText) {
      await addMessage(uid, convId, 'customer', firstText, 'none', '');
    }
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addMessage(
  uid: string,
  conversationId: string,
  sender: MessageSender,
  text: string,
  persuasionStage: PersuasionStage = 'none',
  rationale = ''
): Promise<string> {
  const msgId = makeId('msg');
  const path = `conversations/${conversationId}/messages/${msgId}`;
  const cleanText = clamp(text, LIMITS.messageText);
  if (!cleanText) throw new Error('Message text cannot be empty.');

  try {
    await setDoc(doc(db, 'conversations', conversationId, 'messages', msgId), {
      ownerId: uid,
      conversationId,
      sender,
      text: cleanText,
      persuasionStage,
      rationale: clamp(rationale, LIMITS.rationale),
      createdAt: serverTimestamp(),
    });
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationMeta(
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
): Promise<void> {
  const path = `conversations/${conversationId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.status !== undefined) clean.status = updates.status;
  if (updates.aiAutoReply !== undefined) clean.aiAutoReply = Boolean(updates.aiAutoReply);
  if (updates.buyingIntent !== undefined) clean.buyingIntent = updates.buyingIntent;
  if (updates.detectedObjection !== undefined) {
    clean.detectedObjection = clamp(updates.detectedObjection, LIMITS.detectedObjection);
  }
  if (updates.lastPersuasionStage !== undefined) clean.lastPersuasionStage = updates.lastPersuasionStage;
  if (updates.lastRationale !== undefined) clean.lastRationale = clamp(updates.lastRationale, LIMITS.rationale);
  if (updates.suggestedProductName !== undefined) {
    clean.suggestedProductName = clamp(updates.suggestedProductName, LIMITS.productName);
  }
  if (updates.lastMessageText !== undefined) {
    clean.lastMessageText = clamp(updates.lastMessageText, LIMITS.messageText);
  }
  if (updates.unreadCount !== undefined) {
    clean.unreadCount = Math.max(0, Math.min(9999, Math.floor(Number(updates.unreadCount) || 0)));
  }

  try {
    await updateDoc(doc(db, 'conversations', conversationId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversation(uid: string, conversationId: string): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    const msgsSnap = await getDocs(
      query(
        collection(db, 'conversations', conversationId, 'messages'),
        where('ownerId', '==', uid),
        limit(100)
      )
    );
    const batch = writeBatch(db);
    msgsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'conversations', conversationId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Orders
export async function createOrder(
  uid: string,
  input: {
    conversationId: string;
    customerName: string;
    customerContact: string;
    channel: Channel;
    productName: string;
    quantity: number;
    unitPrice: number;
    deliveryAddress: string;
    notes: string;
  }
): Promise<string> {
  const orderId = makeId('ord');
  const path = `orders/${orderId}`;
  const qty = Math.max(1, Math.min(9999, Math.floor(Number(input.quantity) || 1)));
  const unitPrice = Math.max(0, Math.min(1_000_000, Number(input.unitPrice) || 0));
  const totalAmount = Math.round(qty * unitPrice * 100) / 100;

  try {
    await setDoc(doc(db, 'orders', orderId), {
      ownerId: uid,
      conversationId: clamp(input.conversationId, LIMITS.id),
      customerName: clamp(input.customerName, LIMITS.customerName) || 'Customer',
      customerContact: clamp(input.customerContact, LIMITS.customerContact),
      channel: input.channel,
      productName: clamp(input.productName, LIMITS.productName) || 'Order Item',
      quantity: qty,
      unitPrice,
      totalAmount,
      deliveryAddress: clamp(input.deliveryAddress, LIMITS.deliveryAddress),
      status: 'new' as OrderStatus,
      notes: clamp(input.notes, LIMITS.notes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Channel config
export async function saveChannelConfig(
  uid: string,
  config: Omit<ChannelConfig, 'id' | 'ownerId' | 'updatedAt'>
): Promise<void> {
  const chId = `${uid}_${config.channel}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, LIMITS.id);
  const path = `channels/${chId}`;
  try {
    await setDoc(doc(db, 'channels', chId), {
      ownerId: uid,
      channel: config.channel,
      accountHandle: clamp(config.accountHandle, LIMITS.accountHandle),
      autoReplyEnabled: Boolean(config.autoReplyEnabled),
      replyDelaySec: Math.max(0, Math.min(120, Math.floor(Number(config.replyDelaySec) || 0))),
      businessHoursOnly: Boolean(config.businessHoursOnly),
      greetingTemplate: clamp(config.greetingTemplate, LIMITS.greetingMessage),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
