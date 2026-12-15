import React, { useState } from 'react';

interface Props {
  size?: number;
}

export const AkrmnaLogo: React.FC<Props> = ({ size = 36 }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="https://i.imgur.com/6qNhvbO.png"
        alt="Akrmna — Raise Potential"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="object-contain bg-transparent border-0 shrink-0 select-none"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Akrmna Logo"
      className="shrink-0"
    >
      <circle cx="32" cy="32" r="28" stroke="#C5A059" strokeWidth="2.2" strokeDasharray="3 2" />
      <path d="M32 10L48 48H41.5L32 25.5L22.5 48H16L32 10Z" fill="#C5A059" />
      <path d="M24 37H40L37.5 42.5H26.5L24 37Z" fill="#96722D" />
      <circle cx="32" cy="18" r="2.2" fill="#C5A059" />
    </svg>
  );
};
