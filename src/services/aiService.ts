import type {
  AiReplyResponse,
  Channel,
  ChannelServerStatus,
  ChatMessage,
  Product,
  RecentWebhookEvent,
  Workspace,
} from '../types';

export async function requestAiSalesReply(params: {
  channel: Channel;
  customerName: string;
  incomingMessage: string;
  history: Pick<ChatMessage, 'sender' | 'text'>[];
  workspace: Workspace;
  products: Product[];
}): Promise<AiReplyResponse> {
  const response = await fetch('/api/ai/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      channel: params.channel,
      customerName: params.customerName,
      incomingMessage: params.incomingMessage,
      history: params.history.slice(-16).map((m) => ({
        sender: m.sender,
        text: m.text,
      })),
      playbook: {
        storeName: params.workspace.storeName,
        sellerName: params.workspace.sellerName,
        currency: params.workspace.currency,
        persuasionStyle: params.workspace.persuasionStyle,
        greetingMessage: params.workspace.greetingMessage,
        maxDiscountPercent: params.workspace.maxDiscountPercent,
        shippingPolicy: params.workspace.shippingPolicy,
        returnPolicy: params.workspace.returnPolicy,
        customInstructions: params.workspace.customInstructions,
      },
      products: params.products
        .filter((p) => p.active)
        .slice(0, 30)
        .map((p) => ({
          name: p.name,
          price: p.price,
          compareAtPrice: p.compareAtPrice,
          stock: p.stock,
          category: p.category,
          shortPitch: p.shortPitch,
          benefits: p.benefits,
          objectionHandlers: p.objectionHandlers,
        })),
    }),
  });

  const data = (await response.json().catch(() => ({}))) as AiReplyResponse & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `AI reply request failed (${response.status}).`);
  }
  return data;
}

export async function fetchChannelServerStatus(): Promise<ChannelServerStatus> {
  const res = await fetch('/api/channels/status');
  if (!res.ok) {
    throw new Error('Could not check channel configuration status.');
  }
  return (await res.json()) as ChannelServerStatus;
}

export async function fetchRecentWebhooks(): Promise<RecentWebhookEvent[]> {
  const res = await fetch('/api/webhooks/recent');
  if (!res.ok) {
    return [];
  }
  const data = (await res.json()) as { events?: RecentWebhookEvent[] };
  return Array.isArray(data.events) ? data.events : [];
}
