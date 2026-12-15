import React from 'react';
import { useAkrmna } from '../context/AkrmnaContext';

interface Props {
  uid: string;
  name: string;
  uin?: string;
  avatarUrl?: string;
  subtitle?: string;
  compact?: boolean;
}

export const UserBadge: React.FC<Props> = ({ uid, name, uin, avatarUrl, subtitle, compact = false }) => {
  const { users, openProfileModal } = useAkrmna();
  const matched = users.find((u) => u.uid === uid || (uin && u.uin === uin));
  const resolvedAvatar = avatarUrl || matched?.avatarUrl;
  const resolvedUin = uin || matched?.uin;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openProfileModal(matched?.uid || uid);
      }}
      className="inline-flex items-center gap-2 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-md"
    >
      {resolvedAvatar ? (
        <img
          src={resolvedAvatar}
          alt={name}
          referrerPolicy="no-referrer"
          className={`${compact ? 'w-6 h-6' : 'w-8 h-8'} rounded-full object-cover border border-[#C5A059]/60 shrink-0`}
        />
      ) : (
        <span
          className={`${
            compact ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs'
          } rounded-full ak-gold-container flex items-center justify-center font-semibold shrink-0`}
        >
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-sm font-medium group-hover:underline truncate">
          {name}
          {resolvedUin && <span className="ml-1.5 text-xs font-mono-num opacity-70">{resolvedUin}</span>}
        </span>
        {subtitle && <span className="block text-xs opacity-70 truncate">{subtitle}</span>}
      </span>
    </button>
  );
};
