// Full-screen helper intentionally disabled for monitor-level browser fullscreen.
// All views fill the web viewport directly using CSS (w-full min-h-screen / fixed inset-0).

export async function enterBrowserFullscreen() {
  return Promise.resolve();
}

export async function exitBrowserFullscreen() {
  try {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore if fullscreen exit fails
  }
}

export function useBrowserFullscreen() {
  return {
    isFullscreen: false,
    toggleFullscreen: async () => Promise.resolve(),
    enterFullscreen: enterBrowserFullscreen,
    exitFullscreen: exitBrowserFullscreen,
  };
}
