import React from 'react';

export default function BrandLogo({ compact = false, showSubtitle = false, size = 'md' }) {
  const isLg = size === 'lg';

  return (
    <span className="inline-flex items-center gap-3 select-none">
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl bg-[#0D9488] text-white shadow-sm ${
          isLg ? 'h-12 w-12' : 'h-10 w-10'
        }`}
      >
        <svg
          width={isLg ? '24' : '20'}
          height={isLg ? '24' : '20'}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M21 3L14.2 21L10.8 13.2L3 9.8L21 3Z"
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-bold tracking-tight text-[#0F172A] ${
              isLg ? 'text-2xl sm:text-[26px]' : 'text-[19px]'
            }`}
          >
            CareerPilot{' '}
            <span className="text-[#0D9488]">AI</span>
          </span>
          {showSubtitle && (
            <span className="mt-1 text-xs font-medium text-[#64748B]">
              Student Career Workspace
            </span>
          )}
        </span>
      )}
    </span>
  );
}
