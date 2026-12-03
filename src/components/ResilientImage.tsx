import React, { useEffect, useState } from 'react';
import { Cpu, Wrench } from 'lucide-react';
import { ProductCategory } from '../types';

interface ResilientImageProps {
  src: string;
  alt: string;
  category?: ProductCategory;
  className?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  category = 'scanner',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`w-full h-full bg-zinc-100 text-zinc-700 flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-12 h-12 border border-zinc-300 bg-white flex items-center justify-center mb-3">
          {category === 'scanner' ? (
            <Cpu className="w-5 h-5 text-zinc-900" />
          ) : (
            <Wrench className="w-5 h-5 text-zinc-900" />
          )}
        </div>
        <span className="text-xs font-medium text-zinc-700 line-clamp-2 max-w-[200px]">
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
