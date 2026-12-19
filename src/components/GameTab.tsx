import React from 'react';

export const GameTab: React.FC = () => {
  return (
    <div className="w-full flex-1 flex flex-col" id="tabGame">
      <div className="relative w-full flex-1 min-h-[calc(100dvh-135px)] bg-white overflow-hidden rounded-t-2xl sm:rounded-2xl border border-sky-400/25">
        <iframe
          allow="autoplay; fullscreen; clipboard-read; clipboard-write; encrypted-media; picture-in-picture; web-share"
          className="w-full h-full min-h-[calc(100dvh-135px)] border-none bg-white block"
          id="gameFrame"
          referrerPolicy="no-referrer-when-downgrade"
          src="https://www.khelv1.com/#/register?invitationCode=75524151245"
          title="Daman Super Star Live Game Terminal"
        />
      </div>
    </div>
  );
};
