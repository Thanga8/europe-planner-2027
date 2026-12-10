import React, { useEffect, useState } from 'react';

export type HeroSceneType = 'paris' | 'alps' | 'lapland' | 'village' | 'flight' | 'winter' | 'nordic';

interface PastelHeroBannerProps {
  scene: HeroSceneType;
  badgeText?: string;
  imageSrc?: string;
  lipClassName?: string;
}

/**
 * Scroll-to-vanish bright flat-vector scenic illustration header.
 * Sits cleanly at the top edge-to-edge under floating circular controls,
 * and smoothly fades out as the user scrolls down.
 */
export const PastelHeroBanner: React.FC<PastelHeroBannerProps> = ({
  scene,
  badgeText,
  imageSrc,
  lipClassName = 'bg-[#EEF8FF]',
}) => {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        setScrollY(window.scrollY || 0);
        rafId = 0;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const fadeProgress = Math.min(Math.max(scrollY / 210, 0), 1);
  const opacity = 1 - fadeProgress;
  const translateY = fadeProgress * 36;
  const scale = 1 - fadeProgress * 0.03;

  const skyGradient =
    scene === 'paris'
      ? 'from-[#DDF2FC] via-[#E9F6FE] to-[#FDF2D0]'
      : scene === 'alps' || scene === 'flight'
      ? 'from-[#CFEFFD] via-[#E3F4FC] to-[#E3F5CE]'
      : scene === 'winter' || scene === 'nordic' || scene === 'lapland'
      ? 'from-[#D9F0FC] via-[#EEF9FF] to-[#E3F5CE]'
      : 'from-[#E3F4FC] via-[#EEF9EE] to-[#FDF2D0]';

  const bgClass = imageSrc
    ? imageSrc.includes('finland') || imageSrc.includes('pass')
      ? 'bg-[#0F233A]'
      : 'bg-[#FBF7E6]'
    : `bg-gradient-to-b ${skyGradient}`;

  return (
    <div className={`relative -mx-5 sm:-mx-6 -mt-4 mb-0 h-72 sm:h-80 overflow-hidden ${bgClass} select-none pointer-events-none`}>
      <div
        className="w-full h-full will-change-transform"
        style={{
          opacity,
          transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
          transition: 'opacity 60ms linear',
        }}
      >
        {imageSrc ? (
          <img
            src={imageSrc}
            alt=""
            className="w-full h-full object-cover object-[center_70%]"
            aria-hidden="true"
          />
        ) : (
          <SceneIllustration scene={scene} />
        )}
      </div>

      {badgeText && opacity > 0.15 && (
        <div
          className="absolute bottom-12 left-5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-sm border border-slate-200/70 text-[11px] font-extrabold text-slate-800 shadow-xs"
          style={{ opacity }}
        >
          {badgeText}
        </div>
      )}

      {/* Smooth rounded overlap edge matching the page pastel canvas */}
      <div className={`absolute bottom-0 left-0 right-0 h-9 ${lipClassName} rounded-t-[2rem] shadow-[0_-6px_20px_rgba(15,23,42,0.05)]`} />
    </div>
  );
};

const SceneIllustration: React.FC<{ scene: HeroSceneType }> = ({ scene }) => {
  return (
    <svg
      viewBox="0 0 420 245"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      aria-hidden="true"
    >
      <g transform="translate(0, 26)">
      {/* Golden Sun */}
      <circle
        cx={scene === 'paris' ? 148 : scene === 'alps' ? 156 : 272}
        cy={48}
        r={24}
        fill="#FDBA4D"
        opacity="0.35"
      />
      <circle
        cx={scene === 'paris' ? 148 : scene === 'alps' ? 156 : 272}
        cy={48}
        r={16}
        fill="#FA8C35"
      />

      {/* Soft Clouds */}
      <g fill="#FFFFFF" opacity="0.88">
        <path d="M40 58c0-7 6-12 13-12 2-6 8-10 15-10 8 0 15 6 16 14 5 1 9 5 9 10 0 6-5 10-11 10H50c-6 0-10-5-10-12z" />
        <path d="M298 46c0-6 5-10 11-10 2-5 7-8 13-8 7 0 13 5 14 11 4 1 7 4 7 8 0 5-4 9-9 9h-27c-5 0-9-4-9-10z" />
        <path d="M188 32c0-4 4-8 8-8 2-4 5-6 10-6 5 0 10 4 11 8 3 1 5 3 5 6 0 4-3 7-7 7h-21c-3 0-6-3-6-7z" />
      </g>

      {/* Distant Pastel Mountains */}
      {(scene === 'alps' || scene === 'flight' || scene === 'winter' || scene === 'nordic' || scene === 'lapland' || scene === 'village') && (
        <g>
          <polygon points="-10,175 75,88 165,175" fill="#B8DCF0" />
          <polygon points="75,88 102,118 82,114 68,125 56,112" fill="#FFFFFF" />
          <polygon points="155,175 268,64 385,175" fill={scene === 'winter' || scene === 'lapland' ? '#CBE6F7' : '#A8D3EC'} />
          <polygon points="268,64 304,102 282,95 264,108 242,93" fill="#FFFFFF" />
          <polygon points="315,175 395,95 450,175" fill="#BEE1F4" />
          <polygon points="395,95 418,120 385,115" fill="#FFFFFF" />
        </g>
      )}

      {/* Paris Skyline & Eiffel Silhouette */}
      {scene === 'paris' && (
        <g>
          {/* Pastel Parisian skyline blocks */}
          <rect x="18" y="122" width="38" height="44" rx="3" fill="#FDE4D6" />
          <polygon points="16,122 37,108 58,122" fill="#E8997B" />
          <rect x="64" y="130" width="32" height="36" rx="3" fill="#FDF2D0" />
          <rect x="318" y="124" width="40" height="42" rx="3" fill="#FDE4D6" />
          <polygon points="316,124 338,110 360,124" fill="#E8997B" />
          <rect x="364" y="132" width="36" height="34" rx="3" fill="#E3F4FC" />

          {/* Eiffel Tower flat vector */}
          <g fill="#D98A6C">
            <rect x="208" y="34" width="4" height="22" rx="2" />
            <polygon points="205,56 215,56 221,95 199,95" />
            <polygon points="196,95 224,95 232,126 188,126" />
            <polygon points="184,126 236,126 250,166 232,166 223,144 197,144 188,166 170,166" />
            <rect x="195" y="92" width="30" height="5" rx="2" fill="#B96C50" />
            <rect x="184" y="123" width="52" height="6" rx="2" fill="#B96C50" />
          </g>
        </g>
      )}

      {/* Sunny Meadows / Snow Hills */}
      {scene === 'winter' || scene === 'lapland' || scene === 'nordic' ? (
        <g>
          <path d="M-10,152 Q110,118 230,148 T440,140 L440,250 L-10,250 Z" fill="#EDF8FF" />
          <path d="M-10,168 Q135,138 270,166 T440,158 L440,250 L-10,250 Z" fill="#DCEEF8" />
        </g>
      ) : (
        <g>
          <path d="M-10,148 Q115,115 235,146 T440,136 L440,250 L-10,250 Z" fill="#A9DE8A" />
          <path d="M-10,166 Q145,138 290,166 T440,158 L440,250 L-10,250 Z" fill="#82C964" />
        </g>
      )}

      {/* Winding Trail / River Accent */}
      {scene === 'alps' || scene === 'village' || scene === 'winter' ? (
        <path
          d="M196,158 C182,170 218,178 190,198 L212,198 C236,178 198,170 208,158 Z"
          fill="#F6D79E"
          opacity="0.9"
        />
      ) : scene === 'paris' ? (
        <ellipse cx="210" cy="176" rx="58" ry="11" fill="#8AD1F5" opacity="0.8" />
      ) : null}

      {/* Cozy Chalet / Nordic Cabin */}
      {(scene === 'alps' || scene === 'village' || scene === 'winter' || scene === 'nordic' || scene === 'lapland') && (
        <g transform={scene === 'village' ? 'translate(166, 118)' : 'translate(116, 118)'}>
          <rect x="6" y="22" width="54" height="30" rx="2" fill="#FFF8EE" />
          <rect x="6" y="22" width="54" height="10" fill="#8E563B" />
          <polygon points="0,24 33,2 66,24" fill="#E86443" />
          <rect x="27" y="34" width="12" height="18" rx="1.5" fill="#70402A" />
          <rect x="13" y="35" width="9" height="9" rx="1" fill="#FDBA4D" />
          <rect x="44" y="35" width="9" height="9" rx="1" fill="#FDBA4D" />
        </g>
      )}

      {/* Second tiny cottage for Village scene */}
      {scene === 'village' && (
        <g transform="translate(274, 126) scale(0.75)">
          <rect x="6" y="22" width="48" height="28" rx="2" fill="#FFF8EE" />
          <polygon points="0,24 30,4 60,24" fill="#FA7A35" />
          <rect x="24" y="34" width="10" height="16" rx="1" fill="#70402A" />
          <rect x="12" y="35" width="8" height="8" rx="1" fill="#8AD1F5" />
        </g>
      )}

      {/* Airplane for Flight / Wallet Scene */}
      {scene === 'flight' && (
        <g transform="translate(154, 62) rotate(-7)">
          <path d="M12,26 C26,18 68,16 96,20 C106,21 112,25 108,29 C104,33 76,34 42,33 L18,32 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.2" />
          <polygon points="48,22 36,6 52,6 68,21" fill="#FA7A35" />
          <polygon points="8,24 2,12 14,12 22,22" fill="#7DD3FC" />
          <circle cx="42" cy="24" r="2.2" fill="#38BDF8" />
          <circle cx="52" cy="24" r="2.2" fill="#38BDF8" />
          <circle cx="62" cy="24" r="2.2" fill="#38BDF8" />
          <circle cx="72" cy="24" r="2.2" fill="#38BDF8" />
        </g>
      )}

      {/* Flat-Vector Pine & Park Trees */}
      <g>
        {[
          { x: 34, y: 142, s: 1.05, snow: scene === 'winter' || scene === 'lapland' || scene === 'nordic' },
          { x: 64, y: 148, s: 0.85, snow: scene === 'winter' || scene === 'lapland' || scene === 'nordic' },
          { x: 344, y: 138, s: 1.15, snow: scene === 'winter' || scene === 'lapland' || scene === 'nordic' },
          { x: 378, y: 146, s: 0.9, snow: scene === 'winter' || scene === 'lapland' || scene === 'nordic' },
        ].map((t, idx) => (
          <g key={idx} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`}>
            <rect x="-2.5" y="18" width="5" height="10" fill="#6D4C41" />
            <polygon points="0,-16 -14,6 14,6" fill="#469A58" />
            <polygon points="0,-6 -17,18 17,18" fill="#367C46" />
            {t.snow && <polygon points="0,-16 -7,-5 0,-7 7,-5" fill="#FFFFFF" />}
          </g>
        ))}
      </g>
      </g>
    </svg>
  );
};
