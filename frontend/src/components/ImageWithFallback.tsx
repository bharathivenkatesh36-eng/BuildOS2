import React, { useEffect, useState } from 'react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel = 'ARCHITECTURAL PLATE',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-navy-10 via-deep-navy to-navy-20 flex flex-col items-center justify-center p-gutter-md text-center border border-navy-20 ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="w-6 h-6 border border-muted-bronze flex items-center justify-center rounded-xs mb-gutter-sm">
          <span className="w-2.5 h-2.5 bg-muted-bronze block" />
        </span>
        <span className="font-mono text-mono-sm text-bronze-80 uppercase tracking-wider">
          {fallbackLabel}
        </span>
        <span className="font-body text-body-sm text-warm-ivory/70 max-w-xs mt-gutter-xs">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
