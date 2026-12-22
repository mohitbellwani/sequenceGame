import React from 'react';

// Pure GPU-composited ambient backdrop (zero JS animation loop / CPU load)
export default function AuroraCanvas({ themeId = 'aurora' }) {
  return <div className={`seq-aurora-ambient theme-${themeId}`} aria-hidden="true" />;
}
