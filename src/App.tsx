import { useEffect, useState } from 'react';
import {
  Bot,
  Gem,
  Inbox,
  MessageSquarePlus,
  Plug,
  RotateCcw,
  ShoppingBag,
  X,
} from 'lucide-react';
import { resetDemoStore, subscribeStore } from './services/localStore';
import {
  GENERATED_IMAGES,
  type ChannelConfig,
  type ChatMessage,
  type Conversation,
  type NavTab,
  type Product,
  type SalesOrder,
  type Workspace,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InboxView } from './components/InboxView';
import { ProductsView } from './components/ProductsView';
import { OrdersView } from './components/OrdersView';
import { SalesmanView } from './components/SalesmanView';
import { ChannelsView } from './components/ChannelsView';
import { SafeImage } from './components/SafeImage';

const NAV_ITEMS: Array<{ id: NavTab; label: string; mobileLabel: string; icon: typeof Inbox }> = [
  { id: 'inbox', label: 'Inbox', mobileLabel: 'Inbox', icon: Inbox },
  { id: 'products', label: 'Collection', mobileLabel: 'Jewellery', icon: Gem },
  { id: 'orders', label: 'Orders', mobileLabel: 'Orders', icon: ShoppingBag },
  { id: 'salesman', label: 'AI Playbook', mobileLabel: 'AI Bot', icon: Bot },
  { id: 'channels', label: 'Channels', mobileLabel: 'Channels', icon: Plug },
];

const TAB_TITLE: Record<NavTab, string> = {
  inbox: 'Inbox',
  products: 'Collection',
  orders: 'Orders',
  salesman: 'AI Playbook',
  channels: 'Channels',
};

function WorkspaceShell() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [allMessages, setAllMessages] = useState<Record<string, ChatMessage[]>>({});
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [channels, setChannels] = useState<ChannelConfig[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('inbox');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [newChatModalOpen, setNewChatModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    return subscribeStore((state) => {
      setWorkspace(state.workspace);
      setProducts(state.products);
      setConversations(state.conversations);
      setAllMessages(state.messages);
      setOrders(state.orders);
      setChannels(state.channels);
    });
  }, []);

  const handleResetDemo = () => {
    resetDemoStore();
    setSelectedConversationId(null);
    setMobileMenuOpen(false);
  };

  if (!workspace) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <p className="font-display text-lg text-[#525853]">Opening AI Sellesman...</p>
      </div>
    );
  }

  const unreadCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <div className="h-dvh overflow-hidden flex bg-[#FAF7F2] text-[#111211]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 bg-[#111211] text-[#FAF7F2] border-r border-[#262926] flex-col justify-between">
        <div>
          <div className="h-14 px-5 flex items-center gap-2.5 border-b border-[#262926]">
            <Gem className="w-4 h-4 text-[#C6A969] shrink-0" strokeWidth={1.75} />
            <span className="font-display text-xl font-semibold tracking-tight text-[#FAF7F2] whitespace-nowrap">
              AI Sellesman
            </span>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#0F3D2E] text-[#FAF7F2]'
                      : 'text-[#C8C3B8] hover:text-[#FAF7F2] hover:bg-[#1D201D]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'inbox' && unreadCount > 0 ? (
                    <span className="text-xs tabular-nums text-[#E7F0EC] font-semibold">
                      {unreadCount}
                    </span>
                  ) : item.id === 'orders' && orders.length > 0 ? (
                    <span className="text-xs tabular-nums text-[#9B978E]">{orders.length}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-[#262926] space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-[#2F332F] shrink-0 bg-[#1D201D]">
              <SafeImage
                src={GENERATED_IMAGES.sellerAvatar}
                alt={workspace.sellerName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#FAF7F2] truncate">
                {workspace.sellerName}
              </p>
              <p className="text-[11px] text-[#A8A297] truncate">{workspace.storeName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#C8C3B8] hover:text-[#FAF7F2] hover:bg-[#1D201D] rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset sample data</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Slide-Up Profile & Menu Sheet */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-[#111211]/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Boutique menu"
            className="relative z-10 w-full bg-[#FAF7F2] border-t border-[#E5DDD0] rounded-t-2xl px-4 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 animate-sheet-up"
          >
            <div className="w-10 h-1 bg-[#D6CEC0] rounded-full mx-auto" aria-hidden="true" />

            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5DDD0]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full overflow-hidden border border-[#E5DDD0] shrink-0 bg-[#F2EDE4]">
                  <SafeImage
                    src={GENERATED_IMAGES.sellerAvatar}
                    alt={workspace.sellerName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111211] truncate">
                    {workspace.sellerName}
                  </p>
                  <p className="text-xs text-[#7A7D78] truncate">{workspace.storeName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#525853] hover:bg-[#F2EDE4] rounded-lg cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0F3D2E] border-[#0F3D2E] text-[#FAF7F2]'
                        : 'bg-white border-[#E5DDD0] text-[#262926] hover:bg-[#F2EDE4]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={handleResetDemo}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#111211] bg-[#F2EDE4] hover:bg-[#E5DDD0] rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset sample data</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        <header className="h-14 shrink-0 bg-white border-b border-[#E5DDD0] px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm truncate min-w-0">
            <Gem className="w-4 h-4 text-[#0F3D2E] md:hidden shrink-0" strokeWidth={1.75} />
            <span className="font-display text-lg font-semibold text-[#111211] md:hidden whitespace-nowrap">
              AI Sellesman
            </span>
            <span aria-hidden="true" className="text-[#D6CEC0] md:hidden">
              /
            </span>
            <span className="text-[#7A7D78] hidden md:inline truncate">
              {workspace.storeName}
            </span>
            <span aria-hidden="true" className="text-[#D6CEC0] hidden md:inline">
              /
            </span>
            <span className="font-display text-lg font-semibold text-[#111211] whitespace-nowrap truncate">
              {TAB_TITLE[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'inbox' ? (
              <button
                type="button"
                onClick={() => setNewChatModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Simulate message</span>
                <span className="sm:hidden">New chat</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden w-9 h-9 rounded-full overflow-hidden border border-[#E5DDD0] shrink-0 bg-[#F2EDE4] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
              aria-label="Open boutique menu"
            >
              <SafeImage
                src={GENERATED_IMAGES.sellerAvatar}
                alt={workspace.sellerName}
                className="w-full h-full object-cover"
              />
            </button>
          </div>
        </header>

        <main
          className={`flex-1 min-h-0 ${
            activeTab === 'inbox'
              ? 'flex flex-col overflow-y-auto lg:overflow-hidden'
              : 'overflow-y-auto'
          }`}
        >
          {activeTab === 'inbox' ? (
            <InboxView
              workspace={workspace}
              products={products}
              conversations={conversations}
              allMessages={allMessages}
              selectedConversationId={selectedConversationId}
              onSelectConversation={setSelectedConversationId}
              onNavigateTab={(tab) => setActiveTab(tab)}
              newChatModalOpen={newChatModalOpen}
              onCloseNewChatModal={() => setNewChatModalOpen(false)}
            />
          ) : activeTab === 'products' ? (
            <ProductsView workspace={workspace} products={products} />
          ) : activeTab === 'orders' ? (
            <OrdersView workspace={workspace} orders={orders} products={products} />
          ) : activeTab === 'salesman' ? (
            <SalesmanView workspace={workspace} products={products} />
          ) : (
            <ChannelsView channels={channels} />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden shrink-0 bg-white/95 backdrop-blur-md border-t border-[#E5DDD0] grid grid-cols-5 items-center pb-[env(safe-area-inset-bottom)]"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-[#0F3D2E]' : 'text-[#7A7D78] hover:text-[#111211]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={isActive ? 2.2 : 1.7} />
                <span
                  className={`text-[11px] leading-none tracking-tight ${
                    isActive ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.mobileLabel}
                </span>
                {item.id === 'inbox' && unreadCount > 0 ? (
                  <span className="absolute top-1.5 right-3 text-[10px] font-semibold tabular-nums text-[#0F3D2E]">
                    {unreadCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceShell />
    </ErrorBoundary>
  );
}
