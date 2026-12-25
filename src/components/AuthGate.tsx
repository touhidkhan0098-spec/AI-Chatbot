import { ArrowRight, Check } from 'lucide-react';
import { GENERATED_IMAGES } from '../types';
import { ChannelIcon } from './ChannelIcon';
import { SafeImage } from './SafeImage';

export function AuthGate({
  onSignIn,
  signingIn,
  error,
}: {
  onSignIn: () => void;
  signingIn: boolean;
  error: string;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          CloseDesk
        </span>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <ChannelIcon channel="whatsapp" className="w-3.5 h-3.5" />
                WhatsApp
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ChannelIcon channel="messenger" className="w-3.5 h-3.5" />
                Messenger
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ChannelIcon channel="instagram" className="w-3.5 h-3.5" />
                Instagram
              </span>
            </div>

            <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
              Reply to every buyer message and close more sales automatically
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Train your AI sales assistant on your product catalog, prices, and policies. It answers questions, handles hesitation, and turns WhatsApp, Messenger, and Instagram chats into confirmed orders.
            </p>

            <ul className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Replies instantly in the customer&apos;s own language</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Handles price, trust, and delivery objections using your rules</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Captures ready-to-ship orders directly from the chat thread</span>
              </li>
            </ul>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {error ? (
                <p className="text-sm text-rose-700" role="alert">
                  {error}
                </p>
              ) : (
                <p className="text-xs text-slate-500">
                  Your catalog, conversations, and orders are saved privately to your account.
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50">
                <div className="aspect-[4/3] overflow-hidden border-r border-slate-200">
                  <SafeImage
                    src={GENERATED_IMAGES.smartwatch}
                    alt="Titanium smartwatch catalog item"
                    className="w-full h-full object-cover"
                    fallbackLabel="Watch"
                  />
                </div>
                <div className="aspect-[4/3] overflow-hidden border-r border-slate-200">
                  <SafeImage
                    src={GENERATED_IMAGES.leatherBag}
                    alt="Full-grain leather crossbody bag"
                    className="w-full h-full object-cover"
                    fallbackLabel="Leather Bag"
                  />
                </div>
                <div className="aspect-[4/3] overflow-hidden">
                  <SafeImage
                    src={GENERATED_IMAGES.earbuds}
                    alt="Matte charcoal wireless earbuds"
                    className="w-full h-full object-cover"
                    fallbackLabel="Earbuds"
                  />
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between text-xs text-slate-500 pb-3 border-b border-slate-100">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                    <ChannelIcon channel="whatsapp" className="w-3.5 h-3.5" />
                    Nadia Rahman
                  </span>
                  <span>Objection handling · High intent</span>
                </div>

                <div className="space-y-3">
                  <div className="max-w-[85%] bg-slate-100 text-slate-800 text-sm px-4 py-2.5 rounded-xl rounded-tl-sm leading-relaxed">
                    $189 feels a bit steep if I am not sure about the strap comfort.
                  </div>
                  <div className="ml-auto max-w-[88%] bg-teal-700 text-white text-sm px-4 py-2.5 rounded-xl rounded-tr-sm leading-relaxed">
                    Totally fair! The woven band breathes all day and you have 30 days to try it risk-free. Plus it is already $60 off today with free express shipping and a 12-month warranty. Want me to reserve one for you?
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                  <span>Vance Titanium Smartwatch · $189</span>
                  <span className="text-teal-700 font-medium">Ready to close</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
