import type { Channel } from '../types';

export const CHANNEL_META: Record<
  Channel,
  { label: string; colorClass: string; strokeColor: string; shortLabel: string }
> = {
  whatsapp: {
    label: 'WhatsApp',
    shortLabel: 'WhatsApp',
    colorClass: 'text-emerald-600',
    strokeColor: '#059669',
  },
  messenger: {
    label: 'Messenger',
    shortLabel: 'Messenger',
    colorClass: 'text-blue-600',
    strokeColor: '#2563EB',
  },
  instagram: {
    label: 'Instagram',
    shortLabel: 'Instagram',
    colorClass: 'text-rose-600',
    strokeColor: '#E11D48',
  },
};

export function ChannelIcon({
  channel,
  className = 'w-4 h-4',
}: {
  channel: Channel;
  className?: string;
}) {
  if (channel === 'whatsapp') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={`${className} text-emerald-600 shrink-0`} aria-hidden="true">
        <path
          d="M12 3.25a8.75 8.75 0 0 0-7.53 13.2L3.25 20.75l4.43-1.16A8.75 8.75 0 1 0 12 3.25Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.4 8.7c.2-.45.45-.46.7-.46h.5c.17 0 .4.06.56.42l.7 1.68c.09.2.05.4-.1.58l-.36.44c-.14.17-.12.37.02.56.37.54 1.04 1.24 1.88 1.68.18.1.38.07.52-.09l.54-.64c.16-.19.37-.24.6-.14l1.6.76c.24.11.35.24.38.44.04.45-.18 1.1-.6 1.48-.47.43-1.13.6-1.85.47-1.15-.2-2.66-.95-4.05-2.34-1.39-1.4-2.14-2.92-2.33-4.07-.12-.72.06-1.37.52-1.86Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  if (channel === 'messenger') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={`${className} text-blue-600 shrink-0`} aria-hidden="true">
        <path
          d="M12 3.25c-4.97 0-9 3.69-9 8.24 0 2.6 1.32 4.92 3.38 6.44v3.32l3.15-1.73c.79.22 1.62.34 2.47.34 4.97 0 9-3.69 9-8.24S16.97 3.25 12 3.25Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="m7.5 13.75 3.35-3.55 2.3 2.15 3.35-2.15-3.35 3.55-2.3-2.15-3.35 2.15Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${className} text-rose-600 shrink-0`} aria-hidden="true">
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="4.8"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle cx="12" cy="12" r="3.75" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="17.25" cy="6.75" r="1.1" fill="currentColor" />
    </svg>
  );
}
