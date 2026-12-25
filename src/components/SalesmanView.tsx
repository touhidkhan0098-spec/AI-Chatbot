import { useEffect, useState } from 'react';
import { Check, Loader2, Send } from 'lucide-react';
import { updateWorkspace } from '../services/firestoreService';
import { requestAiSalesReply } from '../services/aiService';
import type {
  AiReplyResponse,
  Channel,
  PersuasionStyle,
  Product,
  Workspace,
} from '../types';
import { CHANNEL_META, ChannelIcon } from './ChannelIcon';

const STYLE_OPTIONS: Array<{ value: PersuasionStyle; label: string; description: string }> = [
  {
    value: 'consultative',
    label: 'Consultative',
    description: 'Asks what matters to the buyer, connects product benefits, and guides gently.',
  },
  {
    value: 'urgent_closer',
    label: 'Urgent closer',
    description: 'Highlights real low stock and fast dispatch to drive quick order confirmation.',
  },
  {
    value: 'friendly_advisor',
    label: 'Friendly advisor',
    description: 'Warm, personal tone that removes friction with guarantees and easy returns.',
  },
  {
    value: 'direct_value',
    label: 'Direct value',
    description: 'Leads straight with pricing, comparison savings, and clear next steps.',
  },
];

const QUICK_OBJECTIONS = [
  'It is a bit expensive, can you give me a discount?',
  'How do I know this is genuine quality and not cheap?',
  'How fast can you deliver and what if I want to return it?',
  'I will think about it and message you later.',
];

export function SalesmanView({
  uid,
  workspace,
  products,
}: {
  uid: string;
  workspace: Workspace;
  products: Product[];
}) {
  const [storeName, setStoreName] = useState(workspace.storeName);
  const [sellerName, setSellerName] = useState(workspace.sellerName);
  const [currency, setCurrency] = useState(workspace.currency);
  const [persuasionStyle, setPersuasionStyle] = useState<PersuasionStyle>(
    workspace.persuasionStyle
  );
  const [greetingMessage, setGreetingMessage] = useState(workspace.greetingMessage);
  const [maxDiscountPercent, setMaxDiscountPercent] = useState(workspace.maxDiscountPercent);
  const [shippingPolicy, setShippingPolicy] = useState(workspace.shippingPolicy);
  const [returnPolicy, setReturnPolicy] = useState(workspace.returnPolicy);
  const [customInstructions, setCustomInstructions] = useState(workspace.customInstructions);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Live objection test sandbox
  const [testChannel, setTestChannel] = useState<Channel>('whatsapp');
  const [testInput, setTestInput] = useState(QUICK_OBJECTIONS[0]);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AiReplyResponse | null>(null);
  const [testError, setTestError] = useState('');

  useEffect(() => {
    setStoreName(workspace.storeName);
    setSellerName(workspace.sellerName);
    setCurrency(workspace.currency);
    setPersuasionStyle(workspace.persuasionStyle);
    setGreetingMessage(workspace.greetingMessage);
    setMaxDiscountPercent(workspace.maxDiscountPercent);
    setShippingPolicy(workspace.shippingPolicy);
    setReturnPolicy(workspace.returnPolicy);
    setCustomInstructions(workspace.customInstructions);
  }, [workspace]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    setSavedNotice(false);
    try {
      await updateWorkspace(uid, {
        storeName,
        sellerName,
        currency,
        persuasionStyle,
        greetingMessage,
        maxDiscountPercent,
        shippingPolicy,
        returnPolicy,
        customInstructions,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save playbook.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunTest = async (promptOverride?: string) => {
    const incoming = (promptOverride ?? testInput).trim();
    if (!incoming || testing) return;
    if (promptOverride) setTestInput(promptOverride);
    setTesting(true);
    setTestError('');
    setTestResult(null);

    try {
      const draftWorkspace: Workspace = {
        ...workspace,
        storeName,
        sellerName,
        currency,
        persuasionStyle,
        greetingMessage,
        maxDiscountPercent,
        shippingPolicy,
        returnPolicy,
        customInstructions,
      };
      const res = await requestAiSalesReply({
        channel: testChannel,
        customerName: 'Test Buyer',
        incomingMessage: incoming,
        history: [],
        workspace: draftWorkspace,
        products,
      });
      setTestResult(res);
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Could not run reply test.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          AI salesman playbook
        </h1>
        <p className="text-sm text-slate-600">
          Control how your bot persuades hesitant buyers, protects your discount limits, and closes orders across all three channels.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1 space-y-1">
              <label className="block text-xs font-medium text-slate-700">Store name</label>
              <input
                required
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Salesperson name</label>
              <input
                required
                type="text"
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Currency symbol</label>
              <input
                required
                type="text"
                maxLength={8}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">Persuasion style</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPersuasionStyle(opt.value)}
                  className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                    persuasionStyle === opt.value
                      ? 'border-teal-600 bg-teal-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">{opt.label}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{opt.description}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Maximum discount the AI can offer
              </label>
              <span className="text-xs font-semibold text-slate-900 tabular-nums">
                {maxDiscountPercent}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={maxDiscountPercent}
              onChange={(e) => setMaxDiscountPercent(Number(e.target.value))}
              className="w-full accent-teal-700 cursor-pointer"
            />
            <p className="text-xs text-slate-500">
              Set to 0% if you never want the bot to negotiate prices.
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Greeting tone</label>
            <textarea
              rows={2}
              value={greetingMessage}
              onChange={(e) => setGreetingMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Shipping policy</label>
              <textarea
                rows={3}
                value={shippingPolicy}
                onChange={(e) => setShippingPolicy(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">
                Return & guarantee policy
              </label>
              <textarea
                rows={3}
                value={returnPolicy}
                onChange={(e) => setReturnPolicy(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">
              Extra sales instructions
            </label>
            <textarea
              rows={3}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="Any specific closing lines, cash-on-delivery rules, bundle promos, or languages..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
          </div>

          {saveError ? (
            <p className="text-xs text-rose-700" role="alert">
              {saveError}
            </p>
          ) : null}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div className="text-xs text-teal-700 font-medium min-h-[1rem]">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  Playbook saved
                </span>
              ) : null}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save playbook'}
            </button>
          </div>
        </form>

        {/* Live Objection Test Sandbox */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Test objection handling
            </h2>
            <p className="text-xs text-slate-500">
              Try tough buyer messages using your unsaved draft rules and active product catalog.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['whatsapp', 'messenger', 'instagram'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setTestChannel(ch)}
                className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  testChannel === ch
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ChannelIcon channel={ch} className="w-3.5 h-3.5" />
                <span>{CHANNEL_META[ch].label}</span>
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <textarea
              rows={3}
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="Write a tricky customer objection in any language..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
            />
            <button
              type="button"
              onClick={() => void handleRunTest()}
              disabled={testing || !testInput.trim()}
              className="w-full py-2 px-4 bg-teal-700 text-white text-sm font-medium rounded-lg hover:bg-teal-800 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {testing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating reply...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Test AI reply</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">Quick prompts</p>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {QUICK_OBJECTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleRunTest(q)}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {testError ? (
            <p className="text-xs text-rose-700" role="alert">
              {testError}
            </p>
          ) : null}

          {testResult ? (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-medium text-slate-700">
                  {CHANNEL_META[testChannel].label} reply preview
                </span>
                <span className="capitalize">
                  {testResult.persuasionStage} · {testResult.buyingIntent} intent
                </span>
              </div>
              <div className="bg-teal-700 text-white text-sm leading-relaxed px-4 py-3 rounded-xl rounded-tr-sm">
                {testResult.replyText}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                <span className="font-medium text-slate-800">Tactic:</span> {testResult.rationale}
              </p>
              {testResult.detectedObjection ? (
                <p className="text-xs text-slate-500">
                  Objection detected: {testResult.detectedObjection}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
