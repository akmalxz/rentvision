import React from 'react';

/**
 * Ambient glassmorphism backdrop — soft colored blobs behind a frosted base.
 * Mounted once at the App level so every route inherits it.
 */
export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden dark:opacity-20"
    >
        <div className="absolute -top-40 -right-32 w-[640px] h-[640px] rounded-full bg-gradient-to-br from-indigo-200/25 to-blue-300/18 blur-3xl" />
        <div className="absolute top-1/3 -left-48 w-[560px] h-[560px] rounded-full bg-gradient-to-br from-teal-200/22 to-emerald-200/16 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[720px] h-[720px] rounded-full bg-gradient-to-tr from-purple-200/18 to-fuchsia-200/12 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] rounded-full bg-gradient-to-br from-blue-100/15 to-indigo-100/10 blur-3xl" />
    </div>
  );
}
