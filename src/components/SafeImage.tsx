import { useState } from 'react';
import { Gem } from 'lucide-react';

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  const safeSrc = src && (src.startsWith('/') || src.startsWith('https://')) ? src : '';

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2EDE4] text-[#7A7D78] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gem className="w-6 h-6 mb-1 text-[#0F3D2E]/50" />
        {fallbackLabel ? (
          <span className="text-xs font-medium text-[#525853] px-2 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
