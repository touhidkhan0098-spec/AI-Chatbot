import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Bot,
  Inbox,
  LogOut,
  Menu,
  MessageSquarePlus,
  Package,
  Plug,
  ShoppingBag,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  ensureWorkspace,
  seedSampleCatalogAndChats,
  subscribeChannels,
  subscribeConversations,
  subscribeOrders,
  subscribeProducts,
} from './services/firestoreService';
import {
  GENERATED_IMAGES,
  type ChannelConfig,
  type Conversation,
  type NavTab,
  type Product,
  type SalesOrder,
  type Workspace,
} from './types';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InboxView } from './components/InboxView';
import { ProductsView } from './components/ProductsView';
import { OrdersView } from './components/OrdersView';
import { SalesmanView } from './components/SalesmanView';
import { ChannelsView } from './components/ChannelsView';
import { SafeImage } from './components/SafeImage';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Inbox }> = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'salesman', label: 'AI Salesman', icon: Bot },
  { id: 'channels', label: 'Channels', icon: Plug },
];

const TAB_TITLE: Record<NavTab, string> = {
  inbox: 'Inbox',
  products: 'Products',
  orders: 'Orders',
  salesman: 'AI Salesman',
  channels: 'Channels',
};

function WorkspaceShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [channels, setChannels] = useState<ChannelConfig[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('inbox');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [newChatModalOpen, setNewChatModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setWorkspace(null);
      setProducts([]);
      setConversations([]);
      setOrders([]);
      setChannels([]);
      return;
    }

    let cancelled = false;
    setLoadingWorkspace(true);
    ensureWorkspace(user.uid, user.displayName)
      .then((ws) => {
        if (!cancelled) {
          setWorkspace(ws);
          setLoadingWorkspace(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load workspace:', err);
        if (!cancelled) setLoadingWorkspace(false);
      });

    const unsubProducts = subscribeProducts(user.uid, setProducts);
    const unsubConvs = subscribeConversations(user.uid, setConversations);
    const unsubOrders = subscribeOrders(user.uid, setOrders);
    const unsubChannels = subscribeChannels(user.uid, setChannels);

    return () => {
      cancelled = true;
      unsubProducts();
      unsubConvs();
      unsubOrders();
      unsubChannels();
    };
  }, [authReady, user?.uid]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setAuthError(
        msg.includes('popup-closed-by-user')
          ? 'Sign-in window closed before completing.'
          : 'Could not complete Google sign-in. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleLoadDemo = async () => {
    if (!user || seedingDemo) return;
    setSeedingDemo(true);
    try {
      await seedSampleCatalogAndChats(user.uid);
      setWorkspace((prev) => (prev ? { ...prev, seededDemo: true } : prev));
    } finally {
      setSeedingDemo(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading CloseDesk...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={() => void handleSignIn()} signingIn={signingIn} error={authError} />;
  }

  if (loadingWorkspace || !workspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-500">Preparing your workspace...</p>
      </div>
    );
  }

  const unreadCount = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <div className="h-screen overflow-hidden flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 bg-white border-r border-slate-200 flex-col justify-between">
        <div>
          <div className="h-14 px-5 flex items-center border-b border-slate-200">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              CloseDesk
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
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'inbox' && unreadCount > 0 ? (
                    <span className="text-xs tabular-nums text-teal-700 font-semibold">
                      {unreadCount}
                    </span>
                  ) : item.id === 'orders' && orders.length > 0 ? (
                    <span className="text-xs tabular-nums text-slate-400">{orders.length}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
              <SafeImage
                src={user.photoURL || GENERATED_IMAGES.sellerAvatar}
                alt={user.displayName || 'Seller profile'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName || workspace.sellerName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{workspace.storeName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white h-full border-r border-slate-200 flex flex-col justify-between p-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-bold text-slate-900">CloseDesk</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 text-slate-500"
                  aria-label="Close navigation"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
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
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg ${
                        isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border-t border-slate-100 pt-4"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 hidden sm:inline truncate">
                {workspace.storeName}
              </span>
              <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 whitespace-nowrap">
                {TAB_TITLE[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab === 'inbox' ? (
              <button
                type="button"
                onClick={() => setNewChatModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>Simulate message</span>
              </button>
            ) : !workspace.seededDemo && products.length === 0 ? (
              <button
                type="button"
                onClick={() => void handleLoadDemo()}
                disabled={seedingDemo}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {seedingDemo ? 'Loading...' : 'Load sample store'}
              </button>
            ) : null}
          </div>
        </header>

        <main
          className={`flex-1 min-h-0 ${
            activeTab === 'inbox' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'
          }`}
        >
          {activeTab === 'inbox' ? (
            <InboxView
              uid={user.uid}
              workspace={workspace}
              products={products}
              conversations={conversations}
              selectedConversationId={selectedConversationId}
              onSelectConversation={setSelectedConversationId}
              onLoadDemo={() => void handleLoadDemo()}
              seedingDemo={seedingDemo}
              onNavigateTab={(tab) => setActiveTab(tab)}
              newChatModalOpen={newChatModalOpen}
              onCloseNewChatModal={() => setNewChatModalOpen(false)}
            />
          ) : activeTab === 'products' ? (
            <ProductsView
              uid={user.uid}
              workspace={workspace}
              products={products}
              onLoadDemo={() => void handleLoadDemo()}
              seedingDemo={seedingDemo}
            />
          ) : activeTab === 'orders' ? (
            <OrdersView
              uid={user.uid}
              workspace={workspace}
              orders={orders}
              products={products}
            />
          ) : activeTab === 'salesman' ? (
            <SalesmanView uid={user.uid} workspace={workspace} products={products} />
          ) : (
            <ChannelsView uid={user.uid} channels={channels} />
          )}
        </main>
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
