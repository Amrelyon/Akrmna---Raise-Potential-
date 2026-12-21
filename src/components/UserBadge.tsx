import React, { useEffect, useState } from 'react';
import { useAkrmna } from '../context/AkrmnaContext';
import { resolveDisplayImageUrl } from './MediaBlock';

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
  const [imgFailed, setImgFailed] = useState(false);
  const matched = users.find(
    (u) =>
      u.uid === uid ||
      (uin && u.uin.toUpperCase() === uin.toUpperCase()) ||
      (name && u.displayName.trim().toLowerCase() === name.trim().toLowerCase())
  );
  const resolvedAvatar = resolveDisplayImageUrl(avatarUrl || matched?.avatarUrl);
  const resolvedUin = uin || matched?.uin;

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedAvatar]);

  return (
    <button
      type="button"
      title={`View ${name}'s profile`}
      onClick={(e) => {
        e.stopPropagation();
        openProfileModal(matched?.uid || uid);
      }}
      className="inline-flex items-center gap-2 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-md"
    >
      {resolvedAvatar && !imgFailed ? (
        <img
          src={resolvedAvatar}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${compact ? 'w-6 h-6' : 'w-8 h-8'} rounded-full object-cover border border-[#C5A059]/60 group-hover:border-[#C5A059] transition-colors shrink-0`}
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
        <span className="block text-sm font-medium group-hover:underline group-hover:text-[#B89246] transition-colors truncate">
          {name}
          {resolvedUin && <span className="ml-1.5 text-xs font-mono-num opacity-70">{resolvedUin}</span>}
        </span>
        {subtitle && <span className="block text-xs opacity-70 truncate">{subtitle}</span>}
      </span>
    </button>
  );
};
