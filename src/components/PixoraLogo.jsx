const PixoraLogo = ({
  size = "md",
  showText = true,
  className = ""
}) => {
  const iconSizes = {
    sm: "w-7 h-7",
    md: "w-9 h-9",
    lg: "w-12 h-12"
  };
  const textSizes = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-3xl"
  };
  return <div className={`flex items-center gap-2.5 select-none ${className}`}>
      {
    /* Pixora Prismatic Aperture Emblem */
  }
      <div className={`relative ${iconSizes[size]} rounded-2xl p-[2px] pixora-gradient shadow-lg shadow-rose-500/20 flex-shrink-0 group cursor-pointer transition-transform duration-300 hover:scale-105`}>
        <div className="w-full h-full bg-black rounded-[14px] flex items-center justify-center relative overflow-hidden">
          {
    /* Inner glowing lens reflection */
  }
          <div className="absolute inset-0 bg-gradient-to-tr from-rose-500/30 via-transparent to-amber-400/20" />
          
          <svg
    className="w-3/5 h-3/5 text-white transition-transform duration-500 group-hover:rotate-45"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
            {
    /* Camera aperture & dynamic shutter */
  }
            <circle cx="12" cy="12" r="9" />
            <path d="M14.31 8l5.74 9.94" />
            <path d="M9.69 8h11.48" />
            <path d="M7.38 12l5.74-9.94" />
            <path d="M9.69 16L3.95 6.06" />
            <path d="M14.31 16H2.83" />
            <path d="M16.62 12l-5.74 9.94" />
          </svg>
        </div>
      </div>

      {showText && <span className={`font-brand font-black tracking-tight ${textSizes[size]} text-white flex items-center`}>
          Pix<span className="pixora-gradient-text">ora</span>
        </span>}
    </div>;
};
export {
  PixoraLogo
};
