import React from 'react';

export default function BrandLogo({ compact = false, showSubtitle = false }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D9488] text-white shadow-xs">
        <svg
          width="19"
          height="19"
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
          <span className="text-[17px] font-bold tracking-tight text-[#0F172A]">
            CareerPilot{' '}
            <span className="text-[#0D9488]">AI</span>
          </span>
          {showSubtitle && (
            <span className="mt-1 text-[11px] font-medium text-[#64748B]">
              Student Career Workspace
            </span>
          )}
        </span>
      )}
    </span>
  );
}
