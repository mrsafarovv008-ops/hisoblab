import { useState } from 'react';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeMap = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

const palette = [
  'bg-blue-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-indigo-600 text-white',
  'bg-sky-600 text-white',
  'bg-teal-600 text-white',
];

export function Avatar({ name, src, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const safeName = (name || 'F').trim();
  const initials = safeName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const colorIdx = safeName.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % palette.length;

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={safeName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeMap[size]} rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={safeName}
      className={`${sizeMap[size]} ${palette[colorIdx]} rounded-full font-display font-bold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initials || 'F'}
    </div>
  );
}
