import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render(container: HTMLElement, params: {
        sitekey: string;
        action?: string;
        callback: (token: string) => void;
        'error-callback'?: () => void;
        'expired-callback'?: () => void;
        'timeout-callback'?: () => void;
        theme?: 'light' | 'dark' | 'auto';
        size?: 'normal' | 'compact';
      }): string;
      remove(widgetId: string): void;
      reset(widgetId: string): void;
    };
  }
}

interface TurnstileWidgetProps {
  siteKey: string;
  action?: string;
  theme?: 'light' | 'dark' | 'auto';
  className?: string;
  onVerify: (token: string) => void;
  onError?: () => void;
}

export default function TurnstileWidget({
  siteKey, action, theme = 'auto', className = 'my-4', onVerify, onError,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Callers pass inline callbacks. Read the latest ones here so that a new function
  // identity doesn't remove the widget and start another challenge.
  const callbacksRef = useRef({ onVerify, onError });
  callbacksRef.current = { onVerify, onError };
  const [scriptLoaded, setScriptLoaded] = useState(!!window.turnstile);

  // Load the Turnstile script dynamically
  useEffect(() => {
    if (window.turnstile) {
      setScriptLoaded(true);
      return;
    }

    const src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    const script = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`) ?? document.createElement('script');
    const failed = () => {
      clearTimeout(timer);
      script.remove();
      callbacksRef.current.onError?.();
    };
    const loaded = () => {
      clearTimeout(timer);
      if (window.turnstile) setScriptLoaded(true);
      else failed();
    };
    const timer = window.setTimeout(failed, 15000);
    script.addEventListener('load', loaded);
    script.addEventListener('error', failed);
    if (!script.isConnected) {
      script.src = src;
      script.async = true;
      document.head.appendChild(script);
    }
    return () => {
      clearTimeout(timer);
      script.removeEventListener('load', loaded);
      script.removeEventListener('error', failed);
    };
  }, []);

  // Render the widget once the script is loaded
  useEffect(() => {
    if (!scriptLoaded || !window.turnstile || !containerRef.current) return;
    const turnstile = window.turnstile;
    let active = true;
    const invalidate = () => { if (active) callbacksRef.current.onError?.(); };
    let widgetId: string;
    try {
      widgetId = turnstile.render(containerRef.current, {
        sitekey: siteKey,
        ...(action && { action }),
        callback: (token) => { if (active) callbacksRef.current.onVerify(token); },
        'error-callback': invalidate,
        'expired-callback': invalidate,
        'timeout-callback': invalidate,
        theme,
        size: (containerRef.current.parentElement?.clientWidth ?? 300) < 300 ? 'compact' : 'normal',
      });
    } catch {
      invalidate();
      return;
    }

    return () => {
      active = false;
      turnstile.remove(widgetId);
    };
  }, [scriptLoaded, siteKey, action, theme]);

  return (
    <div className={`flex justify-center ${className}`}>
      <div ref={containerRef} />
    </div>
  );
}
