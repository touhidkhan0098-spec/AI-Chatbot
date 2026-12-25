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
  subscribeMessages,
  updateConversationMeta,
} from '../services/firestoreService';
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

function formatShortTime(value: unknown): string {
  const millis = (value as { toMillis?: () => number } | undefined)?.toMillis?.();
  if (!millis) return 'Just now';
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
  high: 'text-teal-700 font-semibold',
  medium: 'text-amber-700 font-medium',
  low: 'text-slate-500',
};

export function InboxView({
  uid,
  workspace,
  products,
  conversations,
  selectedConversationId,
  onSelectConversation,
  onLoadDemo,
  seedingDemo,
  onNavigateTab,
  newChatModalOpen,
  onCloseNewChatModal,
}: {
  uid: string;
  workspace: Workspace;
  products: Product[];
  conversations: Conversation[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string | null) => void;
  onLoadDemo: () => void;
  seedingDemo: boolean;
  onNavigateTab: (tab: 'products' | 'orders' | 'salesman' | 'channels') => void;
  newChatModalOpen: boolean;
  onCloseNewChatModal: () => void;
}) {
  const [channelFilter, setChannelFilter] = useState<'all' | Channel>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [composerMode, setComposerMode] = useState<'customer_sim' | 'agent'>('customer_sim');
  const [composerText, setComposerText] = useState('');
  const [busyAi, setBusyAi] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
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
  const [savingOrder, setSavingOrder] = useState(false);

  // New conversation modal
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newChannel, setNewChannel] = useState<Channel>('whatsapp');
  const [newOpeningMsg, setNewOpeningMsg] = useState('');
  const [newAutoReplyNow, setNewAutoReplyNow] = useState(true);
  const [creatingChat, setCreatingChat] = useState(false);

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

  // Auto-select first conversation when available
  useEffect(() => {
    if (!selectedConversationId && filteredConversations.length > 0) {
      onSelectConversation(filteredConversations[0].id);
    }
  }, [selectedConversationId, filteredConversations, onSelectConversation]);

  // Subscribe to messages for selected conversation
  useEffect(() => {
    if (!activeConversation?.id) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    setPendingOrderDraft(null);
    setActionError('');
    const unsub = subscribeMessages(uid, activeConversation.id, (rows) => {
      setMessages(rows);
      setLoadingMsgs(false);
    });
    return unsub;
  }, [uid, activeConversation?.id]);

  // Clear unread count when viewing a thread
  useEffect(() => {
    if (activeConversation && activeConversation.unreadCount > 0) {
      void updateConversationMeta(activeConversation.id, { unreadCount: 0 });
    }
  }, [activeConversation?.id, activeConversation?.unreadCount]);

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

      await addMessage(
        uid,
        conv.id,
        'ai_bot',
        result.replyText,
        result.persuasionStage,
        result.rationale
      );

      await updateConversationMeta(conv.id, {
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
    if (!activeConversation || !composerText.trim() || sendingMsg || busyAi) return;
    const text = composerText.trim();
    setComposerText('');
    setActionError('');
    setSendingMsg(true);

    try {
      if (composerMode === 'agent') {
        await addMessage(uid, activeConversation.id, 'agent', text, 'none', 'Sent manually');
        await updateConversationMeta(activeConversation.id, {
          lastMessageText: text,
          unreadCount: 0,
        });
      } else {
        const priorHistory = messages.slice(-16).map((m) => ({ sender: m.sender, text: m.text }));
        await addMessage(uid, activeConversation.id, 'customer', text, 'none', '');
        await updateConversationMeta(activeConversation.id, {
          lastMessageText: text,
          unreadCount: 0,
        });
        if (activeConversation.aiAutoReply) {
          await runAiReply(activeConversation, text, priorHistory);
        }
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleGenerateManualAi = async () => {
    if (!activeConversation || busyAi) return;
    const lastCustomerMsg = [...messages].reverse().find((m) => m.sender === 'customer');
    if (!lastCustomerMsg) {
      setActionError('Send or simulate a customer message first so the AI has something to reply to.');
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

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || savingOrder) return;
    const productMatch = products.find(
      (p) => p.name.toLowerCase() === orderProductName.trim().toLowerCase()
    );
    const unitPrice = productMatch ? productMatch.price : 0;

    setSavingOrder(true);
    try {
      await createOrder(uid, {
        conversationId: activeConversation.id,
        customerName: activeConversation.customerName,
        customerContact: orderContact.trim() || activeConversation.customerHandle,
        channel: activeConversation.channel,
        productName: orderProductName.trim() || 'Custom Order',
        quantity: orderQty,
        unitPrice,
        deliveryAddress: orderAddress.trim(),
        notes: orderNotes.trim(),
      });
      await updateConversationMeta(activeConversation.id, { status: 'converted' });
      setShowOrderForm(false);
      setPendingOrderDraft(null);
      setOrderSuccessToast(`Order saved for ${activeConversation.customerName}.`);
      setTimeout(() => setOrderSuccessToast(''), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create order.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleCreateNewChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || creatingChat) return;
    setCreatingChat(true);
    setActionError('');
    try {
      const opening = newOpeningMsg.trim();
      const convId = await createConversation(uid, {
        customerName: newName.trim(),
        customerHandle: newHandle.trim() || `${newChannel} buyer`,
        channel: newChannel,
        initialMessage: opening,
      });
      onSelectConversation(convId);
      onCloseNewChatModal();
      setNewName('');
      setNewHandle('');
      setNewOpeningMsg('');

      if (opening && newAutoReplyNow) {
        const tempConv: Conversation = {
          id: convId,
          ownerId: uid,
          customerName: newName.trim(),
          customerHandle: newHandle.trim() || `${newChannel} buyer`,
          channel: newChannel,
          status: 'open',
          aiAutoReply: true,
          buyingIntent: 'medium',
          detectedObjection: '',
          lastPersuasionStage: 'none',
          lastRationale: '',
          suggestedProductName: '',
          lastMessageText: opening,
          unreadCount: 0,
        };
        await runAiReply(tempConv, opening, []);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not create conversation.');
    } finally {
      setCreatingChat(false);
    }
  };

  const handleDeleteConversation = async () => {
    if (!activeConversation) return;
    const convId = activeConversation.id;
    onSelectConversation(null);
    await deleteConversation(uid, convId);
  };

  const lastMessageSender = messages.length > 0 ? messages[messages.length - 1].sender : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-white border-t border-slate-200">
      {/* Left pane: Conversation List */}
      <div className="w-full lg:w-80 xl:w-[330px] border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col min-h-0 max-h-[340px] lg:max-h-none">
        <div className="p-3 border-b border-slate-200 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search buyers or messages..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'whatsapp', 'messenger', 'instagram'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setChannelFilter(tab)}
                className={`flex-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  channelFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all' ? 'All' : CHANNEL_META[tab].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredConversations.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800">No conversations yet</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Start a simulated Messenger, WhatsApp, or Instagram buyer chat, or load sample store data to test the AI closer immediately.
              </p>
              {conversations.length === 0 && !workspace.seededDemo ? (
                <button
                  type="button"
                  onClick={onLoadDemo}
                  disabled={seedingDemo}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {seedingDemo ? 'Loading samples...' : 'Load sample store & chats'}
                </button>
              ) : null}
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
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <ChannelIcon channel={conv.channel} className="w-3.5 h-3.5" />
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {conv.customerName}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums shrink-0">
                      {formatShortTime(conv.updatedAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-1.5">
                    {conv.lastMessageText}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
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
                        <span className="text-teal-700 font-medium">Ordered</span>
                      </>
                    ) : conv.status === 'needs_human' ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-medium">Needs you</span>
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
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <MessageSquarePlus className="w-8 h-8 text-slate-300" />
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Select or start a conversation
              </h3>
              <p className="text-sm text-slate-500 max-w-sm">
                Watch how your AI salesperson handles buyer questions across WhatsApp, Messenger, and Instagram.
              </p>
            </div>
            {conversations.length === 0 && !workspace.seededDemo ? (
              <button
                type="button"
                onClick={onLoadDemo}
                disabled={seedingDemo}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {seedingDemo ? 'Loading...' : 'Load sample store & chats'}
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <ChannelIcon channel={activeConversation.channel} className="w-4 h-4" />
                  <h2 className="font-display text-sm font-semibold text-slate-900 truncate">
                    {activeConversation.customerName}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {CHANNEL_META[activeConversation.channel].label} · {activeConversation.customerHandle}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void updateConversationMeta(activeConversation.id, {
                      aiAutoReply: !activeConversation.aiAutoReply,
                    })
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    activeConversation.aiAutoReply
                      ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Auto-reply: {activeConversation.aiAutoReply ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => openOrderDrawer()}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Create order</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteConversation()}
                  title="Delete conversation"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {orderSuccessToast ? (
              <div className="px-5 py-2.5 bg-teal-50 border-b border-teal-100 flex items-center justify-between text-xs text-teal-800">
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
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-slate-50/60">
              {loadingMsgs ? (
                <div className="text-xs text-slate-400 text-center py-8">Loading thread...</div>
              ) : messages.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-8">
                  No messages yet. Simulate a customer message below to watch your AI closer reply.
                </div>
              ) : (
                messages.map((msg) => {
                  const isCustomer = msg.sender === 'customer';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1 px-1">
                        <span className="font-medium text-slate-600">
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
                        className={`max-w-[82%] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words rounded-xl ${
                          isCustomer
                            ? 'bg-white border border-slate-200 text-slate-900 rounded-tl-sm'
                            : msg.sender === 'ai_bot'
                              ? 'bg-teal-700 text-white rounded-tr-sm'
                              : 'bg-slate-800 text-white rounded-tr-sm'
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
                  <div className="text-[11px] text-slate-500 mb-1 px-1">
                    {workspace.sellerName} (AI) is writing a persuasive reply...
                  </div>
                  <div className="bg-teal-700/90 text-white px-4 py-2.5 rounded-xl rounded-tr-sm inline-flex items-center gap-2 text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Checking catalog & crafting response</span>
                  </div>
                </div>
              ) : null}

              {pendingOrderDraft ? (
                <div className="bg-white border border-teal-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      Buyer is ready to order
                    </p>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {pendingOrderDraft.quantity} × {pendingOrderDraft.productName || 'Item'}
                      {pendingOrderDraft.deliveryAddress
                        ? ` · ${pendingOrderDraft.deliveryAddress}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openOrderDrawer(pendingOrderDraft)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
                    >
                      Confirm & save order
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingOrderDraft(null)}
                      className="p-2 text-slate-400 hover:text-slate-600 cursor-pointer"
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
              <div className="px-5 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-700" role="alert">
                {actionError}
              </div>
            ) : null}

            {/* Composer */}
            <form onSubmit={handleSendComposer} className="p-4 border-t border-slate-200 bg-white space-y-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setComposerMode('customer_sim')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      composerMode === 'customer_sim'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Incoming buyer message
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerMode('agent')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      composerMode === 'agent'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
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
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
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
                      ? `Type a test ${CHANNEL_META[activeConversation.channel].label} buyer message (e.g. "Too expensive, can you give me a discount?")`
                      : 'Write a manual reply to take over from the AI...'
                  }
                  className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
                <button
                  type="submit"
                  disabled={!composerText.trim() || sendingMsg || busyAi}
                  className="px-4 py-2.5 bg-teal-700 text-white text-sm font-medium rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {sendingMsg || busyAi ? (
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

      {/* Right pane: Sales Strategy Inspector */}
      {activeConversation ? (
        <aside className="w-full lg:w-72 xl:w-80 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white overflow-y-auto p-5 space-y-6">
          <div className="space-y-3">
            <h3 className="font-display text-xs font-semibold text-slate-500">
              Buying signals
            </h3>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-slate-500 text-xs">Intent</dt>
                <dd className={`text-xs capitalize ${INTENT_STYLE[activeConversation.buyingIntent]}`}>
                  {activeConversation.buyingIntent}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-slate-500 text-xs">Stage</dt>
                <dd className="text-xs font-medium text-slate-800">
                  {STAGE_LABEL[activeConversation.lastPersuasionStage] || 'Initial'}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-slate-500 text-xs">Objection</dt>
                <dd className="text-xs font-medium text-slate-800 capitalize">
                  {activeConversation.detectedObjection || 'None detected'}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-slate-500 text-xs">Status</dt>
                <dd className="text-xs font-medium text-slate-800">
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
            <div className="space-y-1.5 pt-4 border-t border-slate-100">
              <h3 className="font-display text-xs font-semibold text-slate-500">
                Latest persuasion tactic
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                {activeConversation.lastRationale}
              </p>
            </div>
          ) : null}

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-semibold text-slate-500">
                Matched product
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('products')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                Edit catalog
              </button>
            </div>

            {matchedProduct ? (
              <div className="space-y-3">
                <div className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200">
                  <SafeImage
                    src={matchedProduct.imageUrl}
                    alt={matchedProduct.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={matchedProduct.name}
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">{matchedProduct.name}</p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {workspace.currency}
                    {matchedProduct.price} · {matchedProduct.stock} in stock
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    {matchedProduct.shortPitch}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Once the buyer asks about an item in your catalog, the matched product and pricing appear here.
              </p>
            )}
          </div>
        </aside>
      ) : null}

      {/* New Simulated Conversation Modal */}
      {newChatModalOpen ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Simulate buyer message
              </h2>
              <button
                type="button"
                onClick={onCloseNewChatModal}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewChat} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Channel</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['whatsapp', 'messenger', 'instagram'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setNewChannel(ch)}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        newChannel === ch
                          ? 'border-teal-600 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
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
                  <label className="block text-xs font-medium text-slate-700">Buyer name</label>
                  <input
                    required
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Tariq Hasan"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Handle / Phone</label>
                  <input
                    type="text"
                    value={newHandle}
                    onChange={(e) => setNewHandle(e.target.value)}
                    placeholder="e.g. @tariq.h"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">First message</label>
                <textarea
                  rows={3}
                  value={newOpeningMsg}
                  onChange={(e) => setNewOpeningMsg(e.target.value)}
                  placeholder="Hi, how much is the smartwatch and can you deliver fast?"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAutoReplyNow}
                  onChange={(e) => setNewAutoReplyNow(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Generate AI sales reply right away</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseNewChatModal}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingChat}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {creatingChat ? 'Starting...' : 'Start conversation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Create Order Modal */}
      {showOrderForm && activeConversation ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Create order for {activeConversation.customerName}
              </h2>
              <button
                type="button"
                onClick={() => setShowOrderForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Product</label>
                <input
                  required
                  list="catalog-product-list"
                  value={orderProductName}
                  onChange={(e) => setOrderProductName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
                <datalist id="catalog-product-list">
                  {products.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Quantity</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={999}
                    value={orderQty}
                    onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Phone / Handle</label>
                  <input
                    type="text"
                    value={orderContact}
                    onChange={(e) => setOrderContact(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Delivery address</label>
                <input
                  type="text"
                  value={orderAddress}
                  onChange={(e) => setOrderAddress(e.target.value)}
                  placeholder="Street, city, postal code"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Notes</label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Color, size, agreed discount..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOrderForm(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOrder}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {savingOrder ? 'Saving...' : 'Save order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
