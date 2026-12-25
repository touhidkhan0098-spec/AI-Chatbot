import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  addMessage,
  createConversation,
  createOrder,
  deleteConversation,
  updateConversationMeta,
} from '../services/localStore';
import { requestAiSalesReply } from '../services/aiService';
import type {
  AiReplyResponse,
  Channel,
  ChatMessage,
  Conversation,
  Product,
  Workspace,
} from '../types';
import { CHANNEL_META, ChannelIcon } from './ChannelIcon';
import { SafeImage } from './SafeImage';

function formatShortTime(millis: number): string {
  if (!millis) return 'Now';
  const diffMin = Math.floor((Date.now() - millis) / 60_000);
  if (diffMin < 1) return 'Now';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return new Date(millis).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const STAGE_LABEL: Record<string, string> = {
  discovery: 'Discovery',
  pitch: 'Value pitch',
  objection: 'Objection handling',
  closing: 'Closing',
  support: 'Support',
  none: 'Initial',
};

const INTENT_STYLE: Record<string, string> = {
  high: 'text-[#0F3D2E] font-semibold',
  medium: 'text-[#7C5A1E] font-medium',
  low: 'text-[#7A7D78]',
};

export function InboxView({
  workspace,
  products,
  conversations,
  allMessages,
  selectedConversationId,
  onSelectConversation,
  onNavigateTab,
  newChatModalOpen,
  onCloseNewChatModal,
}: {
  workspace: Workspace;
  products: Product[];
  conversations: Conversation[];
  allMessages: Record<string, ChatMessage[]>;
  selectedConversationId: string | null;
  onSelectConversation: (id: string | null) => void;
  onNavigateTab: (tab: 'products' | 'orders' | 'salesman' | 'channels') => void;
  newChatModalOpen: boolean;
  onCloseNewChatModal: () => void;
}) {
  const [channelFilter, setChannelFilter] = useState<'all' | Channel>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [composerMode, setComposerMode] = useState<'customer_sim' | 'agent'>('customer_sim');
  const [composerText, setComposerText] = useState('');
  const [busyAi, setBusyAi] = useState(false);
  const [actionError, setActionError] = useState('');
  const [pendingOrderDraft, setPendingOrderDraft] = useState<AiReplyResponse['orderDraft'] | null>(
    null
  );
  const [orderSuccessToast, setOrderSuccessToast] = useState('');

  // Quick order modal
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [orderProductName, setOrderProductName] = useState('');
  const [orderQty, setOrderQty] = useState(1);
  const [orderContact, setOrderContact] = useState('');
  const [orderAddress, setOrderAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  // New conversation modal
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newChannel, setNewChannel] = useState<Channel>('whatsapp');
  const [newOpeningMsg, setNewOpeningMsg] = useState('');
  const [newAutoReplyNow, setNewAutoReplyNow] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const filteredConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return conversations.filter((c) => {
      if (channelFilter !== 'all' && c.channel !== channelFilter) return false;
      if (!q) return true;
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.customerHandle.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [conversations, channelFilter, searchTerm]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedConversationId) ?? null,
    [conversations, selectedConversationId]
  );

  const messages = useMemo(
    () => (activeConversation ? allMessages[activeConversation.id] || [] : []),
    [allMessages, activeConversation]
  );

  useEffect(() => {
    if (!selectedConversationId && filteredConversations.length > 0) {
      onSelectConversation(filteredConversations[0].id);
    }
  }, [selectedConversationId, filteredConversations, onSelectConversation]);

  useEffect(() => {
    if (activeConversation && activeConversation.unreadCount > 0) {
      updateConversationMeta(activeConversation.id, { unreadCount: 0 });
    }
  }, [activeConversation?.id, activeConversation?.unreadCount]);

  useEffect(() => {
    setPendingOrderDraft(null);
    setActionError('');
  }, [activeConversation?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busyAi]);

  const matchedProduct = useMemo(() => {
    if (!activeConversation?.suggestedProductName) return null;
    const needle = activeConversation.suggestedProductName.toLowerCase();
    return (
      products.find(
        (p) => p.name.toLowerCase() === needle || p.name.toLowerCase().includes(needle)
      ) ?? null
    );
  }, [activeConversation?.suggestedProductName, products]);

  const runAiReply = async (
    conv: Conversation,
    latestText: string,
    priorHistory: Pick<ChatMessage, 'sender' | 'text'>[]
  ) => {
    setBusyAi(true);
    setActionError('');
    try {
      const result = await requestAiSalesReply({
        channel: conv.channel,
        customerName: conv.customerName,
        incomingMessage: latestText,
        history: priorHistory,
        workspace,
        products,
      });

      addMessage(conv.id, 'ai_bot', result.replyText, result.persuasionStage, result.rationale);

      updateConversationMeta(conv.id, {
        buyingIntent: result.buyingIntent,
        detectedObjection: result.detectedObjection,
        lastPersuasionStage: result.persuasionStage,
        lastRationale: result.rationale,
        suggestedProductName: result.suggestedProductName || conv.suggestedProductName,
        lastMessageText: result.replyText,
        status: result.handoffToHuman ? 'needs_human' : conv.status,
        unreadCount: 0,
      });

      if (result.orderDraft?.shouldCreateOrder) {
        setPendingOrderDraft(result.orderDraft);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to generate AI reply.');
    } finally {
      setBusyAi(false);
    }
  };

  const handleSendComposer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !composerText.trim() || busyAi) return;
    const text = composerText.trim();
    setComposerText('');
    setActionError('');

    if (composerMode === 'agent') {
      addMessage(activeConversation.id, 'agent', text, 'none', 'Sent manually');
      updateConversationMeta(activeConversation.id, {
        lastMessageText: text,
        unreadCount: 0,
      });
    } else {
      const priorHistory = messages.slice(-16).map((m) => ({ sender: m.sender, text: m.text }));
      addMessage(activeConversation.id, 'customer', text, 'none', '');
      updateConversationMeta(activeConversation.id, {
        lastMessageText: text,
        unreadCount: 0,
      });
      if (activeConversation.aiAutoReply) {
        await runAiReply(activeConversation, text, priorHistory);
      }
    }
  };

  const handleGenerateManualAi = async () => {
    if (!activeConversation || busyAi) return;
    const lastCustomerMsg = [...messages].reverse().find((m) => m.sender === 'customer');
    if (!lastCustomerMsg) {
      setActionError('Send a buyer message first so the AI has something to reply to.');
      return;
    }
    const prior = messages
      .filter((m) => m.id !== lastCustomerMsg.id)
      .slice(-16)
      .map((m) => ({ sender: m.sender, text: m.text }));
    await runAiReply(activeConversation, lastCustomerMsg.text, prior);
  };

  const openOrderDrawer = (prefill?: AiReplyResponse['orderDraft']) => {
    if (!activeConversation) return;
    const productPick =
      products.find((p) =>
        (prefill?.productName || activeConversation.suggestedProductName || '')
          .toLowerCase()
          .includes(p.name.toLowerCase())
      ) ||
      matchedProduct ||
      products[0];
    setOrderProductName(prefill?.productName || productPick?.name || '');
    setOrderQty(prefill?.quantity || 1);
    setOrderContact(prefill?.customerContact || activeConversation.customerHandle || '');
    setOrderAddress(prefill?.deliveryAddress || '');
    setOrderNotes(prefill?.notes || '');
    setShowOrderForm(true);
  };

  const handleSaveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation) return;
    const productMatch = products.find(
      (p) => p.name.toLowerCase() === orderProductName.trim().toLowerCase()
    );
    const unitPrice = productMatch ? productMatch.price : 0;

    createOrder({
      conversationId: activeConversation.id,
      customerName: activeConversation.customerName,
      customerContact: orderContact.trim() || activeConversation.customerHandle,
      channel: activeConversation.channel,
      productName: orderProductName.trim() || 'Jewellery Order',
      quantity: orderQty,
      unitPrice,
      deliveryAddress: orderAddress.trim(),
      notes: orderNotes.trim(),
    });
    updateConversationMeta(activeConversation.id, { status: 'converted' });
    setShowOrderForm(false);
    setPendingOrderDraft(null);
    setOrderSuccessToast(`Order saved for ${activeConversation.customerName}.`);
    setTimeout(() => setOrderSuccessToast(''), 4000);
  };

  const handleCreateNewChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const opening = newOpeningMsg.trim();
    const conv = createConversation({
      customerName: newName.trim(),
      customerHandle: newHandle.trim() || `${newChannel} buyer`,
      channel: newChannel,
      initialMessage: opening,
    });
    onSelectConversation(conv.id);
    onCloseNewChatModal();
    setNewName('');
    setNewHandle('');
    setNewOpeningMsg('');

    if (opening && newAutoReplyNow) {
      await runAiReply(conv, opening, []);
    }
  };

  const handleDeleteConversation = () => {
    if (!activeConversation) return;
    const convId = activeConversation.id;
    onSelectConversation(null);
    deleteConversation(convId);
  };

  const lastMessageSender = messages.length > 0 ? messages[messages.length - 1].sender : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-white border-t border-[#E5DDD0]">
      {/* Left pane: Conversation List */}
      <div className="w-full lg:w-80 xl:w-[330px] border-b lg:border-b-0 lg:border-r border-[#E5DDD0] flex flex-col min-h-0 max-h-[300px] lg:max-h-none bg-[#FAF7F2]/60">
        <div className="p-3 border-b border-[#E5DDD0] space-y-2.5 bg-white">
          <div className="relative">
            <Search className="w-4 h-4 text-[#7A7D78] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search buyers or pieces..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg text-[#111211] placeholder:text-[#7A7D78] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg">
            {(['all', 'whatsapp', 'messenger', 'instagram'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setChannelFilter(tab)}
                className={`flex-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  channelFilter === tab
                    ? 'bg-[#0F3D2E] text-[#FAF7F2] shadow-sm'
                    : 'text-[#525853] hover:text-[#111211]'
                }`}
              >
                {tab === 'all' ? 'All' : CHANNEL_META[tab].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E5DDD0]/70">
          {filteredConversations.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm font-medium text-[#111211]">No conversations found</p>
              <p className="text-xs text-[#525853] leading-relaxed">
                Tap New chat to simulate a WhatsApp, Messenger, or Instagram jewellery inquiry.
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConversation?.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#E7F0EC]' : 'bg-white hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <ChannelIcon channel={conv.channel} className="w-3.5 h-3.5" />
                      <span className="text-sm font-semibold text-[#111211] truncate">
                        {conv.customerName}
                      </span>
                    </div>
                    <span className="text-xs text-[#7A7D78] tabular-nums shrink-0">
                      {formatShortTime(conv.updatedAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#525853] line-clamp-2 leading-relaxed mb-1.5">
                    {conv.lastMessageText}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#7A7D78]">
                    <span>{CHANNEL_META[conv.channel].label}</span>
                    <span aria-hidden="true">·</span>
                    <span className={INTENT_STYLE[conv.buyingIntent]}>
                      {conv.buyingIntent === 'high'
                        ? 'High intent'
                        : conv.buyingIntent === 'medium'
                          ? 'Warm'
                          : 'Browsing'}
                    </span>
                    {conv.status === 'converted' ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0F3D2E] font-semibold">Ordered</span>
                      </>
                    ) : conv.status === 'needs_human' ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7C5A1E] font-medium">Needs you</span>
                      </>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Center pane: Active Chat Thread */}
      <div className="flex-1 min-w-0 flex flex-col min-h-[420px]">
        {!activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3 bg-[#FAF7F2]/40">
            <MessageSquarePlus className="w-8 h-8 text-[#B4A892]" />
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-[#111211]">
                Select or start a conversation
              </h3>
              <p className="text-sm text-[#525853] max-w-sm">
                Watch AI Sellesman reply warmly with emojis across WhatsApp, Messenger, and Instagram.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Compact right-aligned action strip (no duplicate title/icon/handle) */}
            <div className="px-4 sm:px-5 py-2.5 border-b border-[#E5DDD0] bg-white flex items-center justify-end gap-2 flex-wrap">
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    updateConversationMeta(activeConversation.id, {
                      aiAutoReply: !activeConversation.aiAutoReply,
                    })
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    activeConversation.aiAutoReply
                      ? 'bg-[#E7F0EC] text-[#0F3D2E] border-[#0F3D2E]/25 hover:bg-[#dce8e2]'
                      : 'bg-white text-[#525853] border-[#E5DDD0] hover:bg-[#FAF7F2]'
                  }`}
                >
                  Auto-reply: {activeConversation.aiAutoReply ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => openOrderDrawer()}
                  className="px-3 py-1.5 text-xs font-medium text-[#111211] bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg hover:bg-[#F2EDE4] transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#0F3D2E]" />
                  <span>Create order</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConversation}
                  title="Delete conversation"
                  className="p-1.5 text-[#7A7D78] hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {orderSuccessToast ? (
              <div className="px-5 py-2.5 bg-[#E7F0EC] border-b border-[#0F3D2E]/20 flex items-center justify-between text-xs text-[#0F3D2E]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {orderSuccessToast}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('orders')}
                  className="font-semibold underline cursor-pointer"
                >
                  View orders
                </button>
              </div>
            ) : null}

            {/* Messages feed */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4 bg-[#FAF7F2]">
              {messages.length === 0 ? (
                <div className="text-xs text-[#525853] text-center py-8">
                  No messages yet. Type a buyer message below to watch AI Sellesman reply with sparkle and persuasion.
                </div>
              ) : (
                messages.map((msg) => {
                  const isCustomer = msg.sender === 'customer';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-2 text-[11px] text-[#7A7D78] mb-1 px-1">
                        <span className="font-medium text-[#525853]">
                          {isCustomer
                            ? activeConversation.customerName
                            : msg.sender === 'ai_bot'
                              ? `${workspace.sellerName} (AI)`
                              : `${workspace.sellerName} (Manual)`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatShortTime(msg.createdAt)}</span>
                        {!isCustomer && msg.persuasionStage !== 'none' ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{STAGE_LABEL[msg.persuasionStage] || msg.persuasionStage}</span>
                          </>
                        ) : null}
                      </div>

                      <div
                        className={`max-w-[85%] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words rounded-2xl ${
                          isCustomer
                            ? 'bg-white border border-[#E5DDD0] text-[#111211] rounded-tl-sm'
                            : msg.sender === 'ai_bot'
                              ? 'bg-[#0F3D2E] text-[#FAF7F2] rounded-tr-sm'
                              : 'bg-[#111211] text-[#FAF7F2] rounded-tr-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}

              {busyAi ? (
                <div className="flex flex-col items-end">
                  <div className="text-[11px] text-[#7A7D78] mb-1 px-1">
                    {workspace.sellerName} (AI) is crafting a reply...
                  </div>
                  <div className="bg-[#0F3D2E] text-[#FAF7F2] px-4 py-2.5 rounded-2xl rounded-tr-sm inline-flex items-center gap-2 text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Checking jewellery catalog &amp; adding charm</span>
                  </div>
                </div>
              ) : null}

              {pendingOrderDraft ? (
                <div className="bg-white border border-[#0F3D2E]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#111211]">
                      Buyer is ready to order
                    </p>
                    <p className="text-xs text-[#525853] tabular-nums">
                      {pendingOrderDraft.quantity} × {pendingOrderDraft.productName || 'Jewellery piece'}
                      {pendingOrderDraft.deliveryAddress
                        ? ` · ${pendingOrderDraft.deliveryAddress}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openOrderDrawer(pendingOrderDraft)}
                      className="px-3.5 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] transition-colors cursor-pointer"
                    >
                      Confirm order
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingOrderDraft(null)}
                      className="p-2 text-[#7A7D78] hover:text-[#111211] cursor-pointer"
                      aria-label="Dismiss order prompt"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : null}

              <div ref={messagesEndRef} />
            </div>

            {actionError ? (
              <div className="px-5 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-800" role="alert">
                {actionError}
              </div>
            ) : null}

            {/* Composer */}
            <form onSubmit={handleSendComposer} className="p-3.5 sm:p-4 border-t border-[#E5DDD0] bg-white space-y-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="inline-flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setComposerMode('customer_sim')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      composerMode === 'customer_sim'
                        ? 'bg-[#0F3D2E] text-[#FAF7F2] shadow-sm'
                        : 'text-[#525853] hover:text-[#111211]'
                    }`}
                  >
                    Incoming buyer message
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('agent')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      composerMode === 'agent'
                        ? 'bg-[#111211] text-[#FAF7F2] shadow-sm'
                        : 'text-[#525853] hover:text-[#111211]'
                    }`}
                  >
                    Manual reply
                  </button>
                </div>

                {lastMessageSender === 'customer' ? (
                  <button
                    type="button"
                    onClick={() => void handleGenerateManualAi()}
                    disabled={busyAi}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D2E] hover:text-[#17523E] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Auto-reply now</span>
                  </button>
                ) : null}
              </div>

              <div className="flex items-end gap-2">
                <textarea
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendComposer(e);
                    }
                  }}
                  rows={2}
                  placeholder={
                    composerMode === 'customer_sim'
                      ? `Type a ${CHANNEL_META[activeConversation.channel].label} buyer message (e.g. "Price koto? Discount hobe?")`
                      : 'Write a manual reply...'
                  }
                  className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg resize-none text-[#111211] placeholder:text-[#7A7D78] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
                <button
                  type="submit"
                  disabled={!composerText.trim() || busyAi}
                  className="px-4 py-2.5 bg-[#0F3D2E] text-[#FAF7F2] text-sm font-medium rounded-lg hover:bg-[#17523E] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {busyAi ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{composerMode === 'customer_sim' ? 'Send & reply' : 'Send'}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {/* Right pane: Jewellery Sales Inspector */}
      {activeConversation ? (
        <aside className="w-full lg:w-72 xl:w-80 border-t lg:border-t-0 lg:border-l border-[#E5DDD0] bg-white overflow-y-auto p-5 space-y-6">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-[#7A7D78]">Buying signals</h3>
            <dl className="divide-y divide-[#F2EDE4] text-sm">
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#7A7D78] text-xs">Intent</dt>
                <dd className={`text-xs capitalize ${INTENT_STYLE[activeConversation.buyingIntent]}`}>
                  {activeConversation.buyingIntent}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#7A7D78] text-xs">Stage</dt>
                <dd className="text-xs font-medium text-[#111211]">
                  {STAGE_LABEL[activeConversation.lastPersuasionStage] || 'Initial'}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#7A7D78] text-xs">Objection</dt>
                <dd className="text-xs font-medium text-[#111211] capitalize">
                  {activeConversation.detectedObjection || 'None detected'}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#7A7D78] text-xs">Status</dt>
                <dd className="text-xs font-medium text-[#111211]">
                  {activeConversation.status === 'converted'
                    ? 'Converted'
                    : activeConversation.status === 'needs_human'
                      ? 'Needs attention'
                      : 'Active'}
                </dd>
              </div>
            </dl>
          </div>

          {activeConversation.lastRationale ? (
            <div className="space-y-1.5 pt-4 border-t border-[#F2EDE4]">
              <h3 className="text-xs font-semibold text-[#7A7D78]">Latest persuasion tactic</h3>
              <p className="text-xs text-[#525853] leading-relaxed">
                {activeConversation.lastRationale}
              </p>
            </div>
          ) : null}

          <div className="space-y-3 pt-4 border-t border-[#F2EDE4]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#7A7D78]">Matched jewellery</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('products')}
                className="text-xs font-semibold text-[#0F3D2E] hover:text-[#17523E] cursor-pointer"
              >
                Edit catalog
              </button>
            </div>

            {matchedProduct ? (
              <div className="space-y-3">
                <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DDD0]">
                  <SafeImage
                    src={matchedProduct.imageUrl}
                    alt={matchedProduct.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={matchedProduct.name}
                  />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-lg font-bold text-[#111211] leading-snug">
                    {matchedProduct.name}
                  </p>
                  <p className="text-xs text-[#525853] tabular-nums">
                    {workspace.currency}
                    {matchedProduct.price} · {matchedProduct.stock} in stock
                  </p>
                  <p className="text-xs text-[#7A7D78] leading-relaxed pt-1">
                    {matchedProduct.shortPitch}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#7A7D78] leading-relaxed">
                Once a buyer asks about a piece in your collection, it appears here with pricing and stock.
              </p>
            )}
          </div>
        </aside>
      ) : null}

      {/* New Simulated Conversation Modal */}
      {newChatModalOpen ? (
        <div className="fixed inset-0 z-50 bg-[#111211]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#111211]">
                Simulate buyer message
              </h2>
              <button
                type="button"
                onClick={onCloseNewChatModal}
                className="p-1 text-[#7A7D78] hover:text-[#111211] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewChat} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#525853]">Channel</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['whatsapp', 'messenger', 'instagram'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setNewChannel(ch)}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        newChannel === ch
                          ? 'border-[#0F3D2E] bg-[#E7F0EC] text-[#0F3D2E]'
                          : 'border-[#E5DDD0] bg-white text-[#525853] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <ChannelIcon channel={ch} className="w-3.5 h-3.5" />
                      <span>{CHANNEL_META[ch].label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Buyer name</label>
                  <input
                    required
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Nusrat Jahan"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Handle / Phone</label>
                  <input
                    type="text"
                    value={newHandle}
                    onChange={(e) => setNewHandle(e.target.value)}
                    placeholder="e.g. @nusrat.j"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">First message</label>
                <textarea
                  rows={3}
                  value={newOpeningMsg}
                  onChange={(e) => setNewOpeningMsg(e.target.value)}
                  placeholder="Hi! Diamond ring tar price koto & gift box thakbe?"
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#525853] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAutoReplyNow}
                  onChange={(e) => setNewAutoReplyNow(e.target.checked)}
                  className="rounded border-[#E5DDD0] accent-[#0F3D2E]"
                />
                <span>Generate AI reply with emojis right away</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseNewChatModal}
                  className="px-4 py-2 text-xs font-medium text-[#525853] bg-white border border-[#E5DDD0] rounded-lg hover:bg-[#FAF7F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] cursor-pointer"
                >
                  Start conversation
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Create Order Modal */}
      {showOrderForm && activeConversation ? (
        <div className="fixed inset-0 z-50 bg-[#111211]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#111211]">
                Order for {activeConversation.customerName}
              </h2>
              <button
                type="button"
                onClick={() => setShowOrderForm(false)}
                className="p-1 text-[#7A7D78] hover:text-[#111211] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Jewellery piece</label>
                <input
                  required
                  list="catalog-product-list"
                  value={orderProductName}
                  onChange={(e) => setOrderProductName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
                <datalist id="catalog-product-list">
                  {products.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Quantity</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={999}
                    value={orderQty}
                    onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">Phone / Handle</label>
                  <input
                    type="text"
                    value={orderContact}
                    onChange={(e) => setOrderContact(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Delivery address</label>
                <input
                  type="text"
                  value={orderAddress}
                  onChange={(e) => setOrderAddress(e.target.value)}
                  placeholder="Street, city, postal code"
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#525853]">Gift note / sizing</label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Ring size, gift card message..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOrderForm(false)}
                  className="px-4 py-2 text-xs font-medium text-[#525853] bg-white border border-[#E5DDD0] rounded-lg hover:bg-[#FAF7F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] cursor-pointer"
                >
                  Save order
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
