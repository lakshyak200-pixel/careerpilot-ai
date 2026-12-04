import React from 'react';

/**
 * Clean minimal light canvas wrapper preserved for compatibility with public/auth routes.
 */
export default function CosmicBackground({ variant = 'default' }) {
  const isAuth = variant === 'auth';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FAFAF7]"
    >
      {isAuth ? (
        <div
          className="absolute inset-x-0 top-0 h-72"
          style={{
            background:
              'linear-gradient(180deg, #FFF9E8 0%, rgba(255, 249, 232, 0.35) 65%, rgba(250, 250, 247, 0) 100%)',
          }}
        />
      ) : (
        <div
          className="absolute inset-x-0 top-0 h-96"
          style={{
            background:
              'linear-gradient(180deg, #FFFFFF 0%, #FAFAF7 100%)',
          }}
        />
      )}
    </div>
  );
}
