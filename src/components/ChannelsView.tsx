import { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { saveChannelConfig } from '../services/localStore';
import { fetchChannelServerStatus, fetchRecentWebhooks } from '../services/aiService';
import type {
  Channel,
  ChannelConfig,
  ChannelServerStatus,
  RecentWebhookEvent,
} from '../types';
import { CHANNEL_META, ChannelIcon } from './ChannelIcon';

const CHANNEL_ORDER: Channel[] = ['whatsapp', 'messenger', 'instagram'];

const WEBHOOK_PATH: Record<Channel, string> = {
  whatsapp: '/api/webhooks/whatsapp',
  messenger: '/api/webhooks/meta',
  instagram: '/api/webhooks/meta',
};

export function ChannelsView({ channels }: { channels: ChannelConfig[] }) {
  const [serverStatus, setServerStatus] = useState<ChannelServerStatus | null>(null);
  const [recentEvents, setRecentEvents] = useState<RecentWebhookEvent[]>([]);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savingChannel, setSavingChannel] = useState<Channel | null>(null);
  const [savedChannel, setSavedChannel] = useState<Channel | null>(null);

  const [drafts, setDrafts] = useState<
    Record<
      Channel,
      {
        accountHandle: string;
        autoReplyEnabled: boolean;
        replyDelaySec: number;
        businessHoursOnly: boolean;
        greetingTemplate: string;
      }
    >
  >({
    whatsapp: {
      accountHandle: '',
      autoReplyEnabled: true,
      replyDelaySec: 3,
      businessHoursOnly: false,
      greetingTemplate: '',
    },
    messenger: {
      accountHandle: '',
      autoReplyEnabled: true,
      replyDelaySec: 2,
      businessHoursOnly: false,
      greetingTemplate: '',
    },
    instagram: {
      accountHandle: '',
      autoReplyEnabled: true,
      replyDelaySec: 2,
      businessHoursOnly: false,
      greetingTemplate: '',
    },
  });

  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const ch of channels) {
        next[ch.channel] = {
          accountHandle: ch.accountHandle,
          autoReplyEnabled: ch.autoReplyEnabled,
          replyDelaySec: ch.replyDelaySec,
          businessHoursOnly: ch.businessHoursOnly,
          greetingTemplate: ch.greetingTemplate,
        };
      }
      return next;
    });
  }, [channels]);

  const loadStatus = async () => {
    setLoadingStatus(true);
    try {
      const [status, events] = await Promise.all([
        fetchChannelServerStatus(),
        fetchRecentWebhooks(),
      ]);
      setServerStatus(status);
      setRecentEvents(events);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const origin =
    serverStatus?.appUrl && serverStatus.appUrl.startsWith('http')
      ? serverStatus.appUrl.replace(/\/$/, '')
      : window.location.origin;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const handleSaveChannel = (channel: Channel) => {
    setSavingChannel(channel);
    setSavedChannel(null);
    try {
      saveChannelConfig({
        channel,
        ...drafts[channel],
      });
      setSavedChannel(channel);
      setTimeout(() => setSavedChannel(null), 2500);
    } finally {
      setSavingChannel(null);
    }
  };

  const isTokenConfigured = (ch: Channel): boolean => {
    if (!serverStatus) return false;
    if (ch === 'whatsapp') return serverStatus.whatsappTokenConfigured;
    if (ch === 'messenger') return serverStatus.messengerTokenConfigured;
    return serverStatus.instagramTokenConfigured;
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111211]">
            Channels &amp; webhooks
          </h1>
          <p className="text-sm text-[#525853]">
            Connect your Meta Developer app webhooks to automatically reply to live WhatsApp, Messenger, and Instagram DMs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loadingStatus}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#111211] bg-white border border-[#E5DDD0] rounded-lg hover:bg-[#FAF7F2] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
          <span>Refresh status</span>
        </button>
      </div>

      {/* Per-channel automation cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {CHANNEL_ORDER.map((ch) => {
          const webhookUrl = `${origin}${WEBHOOK_PATH[ch]}`;
          const draft = drafts[ch];
          const tokenReady = isTokenConfigured(ch);
          const verifyReady =
            Boolean(serverStatus?.metaVerifyConfigured) &&
            Boolean(serverStatus?.metaAppSecretConfigured);

          return (
            <div
              key={ch}
              className="bg-white border border-[#E5DDD0] rounded-xl p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ChannelIcon channel={ch} className="w-5 h-5" />
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#111211]">
                        {CHANNEL_META[ch].label}
                      </h2>
                      <p className="text-xs text-[#7A7D78]">
                        {tokenReady && verifyReady
                          ? 'Live webhook connected'
                          : 'Awaiting server secrets'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">
                    Webhook callback URL
                  </label>
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 text-[11px] font-mono bg-[#FAF7F2] border border-[#E5DDD0] rounded-md px-2.5 py-2 text-[#262926] truncate">
                      {webhookUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopy(webhookUrl, ch)}
                      className="p-2 border border-[#E5DDD0] rounded-md text-[#525853] hover:text-[#111211] hover:bg-[#FAF7F2] cursor-pointer shrink-0"
                      aria-label={`Copy ${CHANNEL_META[ch].label} webhook URL`}
                    >
                      {copiedKey === ch ? (
                        <Check className="w-3.5 h-3.5 text-[#0F3D2E]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">
                    Account handle / number
                  </label>
                  <input
                    type="text"
                    value={draft.accountHandle}
                    onChange={(e) =>
                      setDrafts({
                        ...drafts,
                        [ch]: { ...draft, accountHandle: e.target.value },
                      })
                    }
                    placeholder={
                      ch === 'whatsapp'
                        ? '+1 555 010 2030'
                        : ch === 'instagram'
                          ? '@aisellesman'
                          : 'facebook.com/aisellesman'
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5DDD0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>

                <div className="space-y-2.5">
                  <label className="flex items-center justify-between text-xs text-[#262926] cursor-pointer">
                    <span>Auto-reply to incoming messages</span>
                    <input
                      type="checkbox"
                      checked={draft.autoReplyEnabled}
                      onChange={(e) =>
                        setDrafts({
                          ...drafts,
                          [ch]: { ...draft, autoReplyEnabled: e.target.checked },
                        })
                      }
                      className="rounded border-[#E5DDD0] accent-[#0F3D2E]"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs text-[#262926] cursor-pointer">
                    <span>Reply during business hours only</span>
                    <input
                      type="checkbox"
                      checked={draft.businessHoursOnly}
                      onChange={(e) =>
                        setDrafts({
                          ...drafts,
                          [ch]: { ...draft, businessHoursOnly: e.target.checked },
                        })
                      }
                      className="rounded border-[#E5DDD0] accent-[#0F3D2E]"
                    />
                  </label>

                  <div className="flex items-center justify-between text-xs text-[#262926]">
                    <span>Reply delay (seconds)</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={draft.replyDelaySec}
                      onChange={(e) =>
                        setDrafts({
                          ...drafts,
                          [ch]: {
                            ...draft,
                            replyDelaySec: Math.max(0, Math.min(120, Number(e.target.value) || 0)),
                          },
                        })
                      }
                      className="w-16 px-2 py-1 text-right tabular-nums border border-[#E5DDD0] rounded-md"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#525853]">
                    Default greeting
                  </label>
                  <textarea
                    rows={2}
                    value={draft.greetingTemplate}
                    onChange={(e) =>
                      setDrafts({
                        ...drafts,
                        [ch]: { ...draft, greetingTemplate: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-[#E5DDD0] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/20 focus:border-[#0F3D2E]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#F2EDE4] flex items-center justify-between">
                <span className="text-xs text-[#0F3D2E] font-medium">
                  {savedChannel === ch ? 'Saved' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => handleSaveChannel(ch)}
                  disabled={savingChannel === ch}
                  className="px-4 py-1.5 text-xs font-semibold text-[#FAF7F2] bg-[#0F3D2E] rounded-lg hover:bg-[#17523E] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {savingChannel === ch ? 'Saving...' : 'Save settings'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Server secret setup checklist (read-only booleans, no key input fields) */}
      <div className="bg-white border border-[#E5DDD0] rounded-xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-[#111211]">
            Live webhook setup checklist
          </h2>
          <p className="text-xs text-[#525853]">
            Add these values in your hosting environment&apos;s Secrets panel so live Messenger, Instagram, and WhatsApp events verify signatures and send replies back automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-3 text-xs">
          {[
            { name: 'META_VERIFY_TOKEN', ready: serverStatus?.metaVerifyConfigured },
            { name: 'META_APP_SECRET', ready: serverStatus?.metaAppSecretConfigured },
            { name: 'META_PAGE_ACCESS_TOKEN', ready: serverStatus?.messengerTokenConfigured },
            { name: 'INSTAGRAM_ACCESS_TOKEN', ready: serverStatus?.instagramTokenConfigured },
            {
              name: 'WHATSAPP_ACCESS_TOKEN + PHONE_ID',
              ready: serverStatus?.whatsappTokenConfigured,
            },
          ].map((item) => (
            <div
              key={item.name}
              className="py-2.5 sm:px-3 sm:py-2.5 sm:border sm:border-[#E5DDD0] sm:rounded-lg flex items-center justify-between gap-2 bg-white"
            >
              <code className="font-mono text-[11px] text-[#111211] truncate">{item.name}</code>
              <span
                className={
                  item.ready ? 'text-[#0F3D2E] font-semibold shrink-0' : 'text-[#7A7D78] shrink-0'
                }
              >
                {item.ready ? 'Configured' : 'Not set'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent live webhook events */}
      <div className="bg-white border border-[#E5DDD0] rounded-xl p-6 space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#111211]">
          Recent live webhook events
        </h2>
        {recentEvents.length === 0 ? (
          <p className="text-xs text-[#525853]">
            No live Meta or WhatsApp webhook deliveries received yet. Until you connect a Meta Developer app, use the Inbox simulator to test real AI jewellery replies across every channel.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E5DDD0] text-left text-[#7A7D78]">
                  <th className="py-2 pr-4">Channel</th>
                  <th className="py-2 pr-4">Incoming message</th>
                  <th className="py-2 pr-4">AI reply preview</th>
                  <th className="py-2 pr-4">Delivery</th>
                  <th className="py-2 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE4]">
                {recentEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[#262926]">
                        <ChannelIcon channel={ev.channel} className="w-3.5 h-3.5" />
                        {CHANNEL_META[ev.channel].label}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-[#111211] max-w-[200px] truncate">
                      {ev.incomingText}
                    </td>
                    <td className="py-2.5 pr-4 text-[#525853] max-w-[260px] truncate">
                      {ev.replyPreview}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <span className={ev.dispatched ? 'text-[#0F3D2E] font-medium' : 'text-[#8C6D2E]'}>
                        {ev.dispatched ? 'Sent to channel' : 'Generated only'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-[#7A7D78] whitespace-nowrap">
                      {new Date(ev.receivedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
