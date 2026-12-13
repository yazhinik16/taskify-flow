import React, { useState } from "react";

interface UserAvatarProps {
  name: string;
  avatar?: string;
  sizeClass?: string;
  shapeClass?: string;
}

export default function UserAvatar({
  name,
  avatar,
  sizeClass = "w-8 h-8 text-[13px]",
  shapeClass = "rounded-full",
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "TF";

  const hasValidAvatar = Boolean(
    avatar && !imgFailed && (avatar.startsWith("https://") || avatar.startsWith("http://") || avatar.startsWith("/"))
  );

  if (hasValidAvatar) {
    return (
      <img
        src={avatar}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} ${shapeClass} object-cover border border-[var(--u-border)] shrink-0`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} ${shapeClass} bg-[var(--accent)] text-[var(--accent-ink)] font-semibold flex items-center justify-center shrink-0 select-none tracking-[-0.02em]`}
    >
      {initials}
    </div>
  );
}
