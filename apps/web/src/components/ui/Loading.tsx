import React from 'react';
import { cn } from '@/utils';

export interface PrintLoaderProps {
  size?: number;
  className?: string;
}

export function PrintLoader({ size = 36, className }: PrintLoaderProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn('text-primary-500', className)}
      role="status"
      aria-label="Loading"
    >
      <rect
        x="14"
        y="18"
        width="36"
        height="22"
        rx="3"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <rect x="20" y="10" width="24" height="10" rx="1.5" fill="currentColor" fillOpacity="0.25" />
      <circle cx="44" cy="29" r="1.5" fill="currentColor" />

      <g className="origin-center">
        <rect x="18" y="40" width="28" height="14" rx="1.5" fill="currentColor" fillOpacity="0.9">
          <animate
            attributeName="height"
            values="0;14;14"
            keyTimes="0;0.6;1"
            dur="1.6s"
            repeatCount="indefinite"
          />
          <animate
            attributeName="y"
            values="40;40;40"
            keyTimes="0;0.6;1"
            dur="1.6s"
            repeatCount="indefinite"
          />
        </rect>
        <line x1="22" y1="46" x2="42" y2="46" stroke="white" strokeWidth="0.75" opacity="0.6">
          <animate
            attributeName="opacity"
            values="0;0.6;0.6"
            keyTimes="0;0.6;1"
            dur="1.6s"
            repeatCount="indefinite"
          />
        </line>
        <line x1="22" y1="50" x2="36" y2="50" stroke="white" strokeWidth="0.75" opacity="0.6">
          <animate
            attributeName="opacity"
            values="0;0.6;0.6"
            keyTimes="0;0.7;1"
            dur="1.6s"
            repeatCount="indefinite"
          />
        </line>
      </g>

      <line x1="14" y1="29" x2="50" y2="29" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <animate
          attributeName="x1"
          values="14;40;14"
          dur="1.6s"
          repeatCount="indefinite"
          calcMode="spline"
          keySplines="0.4 0 0.2 1; 0.4 0 0.2 1"
        />
        <animate
          attributeName="x2"
          values="18;44;18"
          dur="1.6s"
          repeatCount="indefinite"
          calcMode="spline"
          keySplines="0.4 0 0.2 1; 0.4 0 0.2 1"
        />
      </line>
    </svg>
  );
}

export interface ConveyorLoaderProps {
  label?: string;
  sublabel?: string;
  className?: string;
}

export function ConveyorLoader({
  label = 'Processing your order',
  sublabel,
  className,
}: ConveyorLoaderProps) {
  return (
    <div className={cn('flex flex-col items-center gap-4', className)}>
      <div className="relative w-48 h-24 overflow-hidden">
        <svg viewBox="0 0 200 100" className="w-full h-full">
          <defs>
            <linearGradient id="belt-grad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#D2D2D7" />
              <stop offset="100%" stopColor="#AEAEB2" />
            </linearGradient>
          </defs>
          <rect x="0" y="72" width="200" height="12" rx="2" fill="url(#belt-grad)" opacity="0.35" />
          <circle cx="16" cy="78" r="10" fill="none" stroke="#AEAEB2" strokeWidth="2" opacity="0.4" />
          <circle cx="184" cy="78" r="10" fill="none" stroke="#AEAEB2" strokeWidth="2" opacity="0.4" />
          <g>
            <line x1="10" y1="85" x2="30" y2="85" stroke="#8E8E93" strokeWidth="1">
              <animate attributeName="x1" values="-10;30" dur="0.6s" repeatCount="indefinite" />
              <animate attributeName="x2" values="10;50" dur="0.6s" repeatCount="indefinite" />
            </line>
            <line x1="50" y1="85" x2="70" y2="85" stroke="#8E8E93" strokeWidth="1">
              <animate attributeName="x1" values="30;70" dur="0.6s" repeatCount="indefinite" />
              <animate attributeName="x2" values="50;90" dur="0.6s" repeatCount="indefinite" />
            </line>
            <line x1="90" y1="85" x2="110" y2="85" stroke="#8E8E93" strokeWidth="1">
              <animate attributeName="x1" values="70;110" dur="0.6s" repeatCount="indefinite" />
              <animate attributeName="x2" values="90;130" dur="0.6s" repeatCount="indefinite" />
            </line>
            <line x1="130" y1="85" x2="150" y2="85" stroke="#8E8E93" strokeWidth="1">
              <animate attributeName="x1" values="110;150" dur="0.6s" repeatCount="indefinite" />
              <animate attributeName="x2" values="130;170" dur="0.6s" repeatCount="indefinite" />
            </line>
            <line x1="170" y1="85" x2="190" y2="85" stroke="#8E8E93" strokeWidth="1">
              <animate attributeName="x1" values="150;190" dur="0.6s" repeatCount="indefinite" />
              <animate attributeName="x2" values="170;210" dur="0.6s" repeatCount="indefinite" />
            </line>
          </g>
        </svg>

        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="absolute top-[30px] animate-conveyor-slide"
            style={{
              left: 0,
              animationDelay: `${i * 0.6}s`,
              animationDuration: '1.8s',
            }}
          >
            <div className="animate-box-bob">
              <svg width="36" height="34" viewBox="0 0 36 34" className="drop-shadow">
                <defs>
                  <linearGradient id={`box-${i}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#86BFFF" />
                    <stop offset="100%" stopColor="#0071E3" />
                  </linearGradient>
                </defs>
                <path d="M4 12 L18 4 L32 12 L32 28 L18 32 L4 28 Z" fill={`url(#box-${i})`} />
                <path d="M4 12 L18 20 L32 12" stroke="white" strokeWidth="1.2" fill="none" opacity="0.7" />
                <path d="M18 20 L18 32" stroke="white" strokeWidth="1.2" opacity="0.4" />
                <rect x="11" y="14" width="14" height="1.5" fill="white" opacity="0.5" rx="0.5" />
              </svg>
            </div>
          </div>
        ))}
      </div>

      <div className="text-center">
        <div className="text-sm font-medium text-ink-primary">
          <LoadingDots>{label}</LoadingDots>
        </div>
        {sublabel && <div className="text-xs text-ink-tertiary mt-1">{sublabel}</div>}
      </div>
    </div>
  );
}

function LoadingDots({ children }: { children: React.ReactNode }) {
  return (
    <span>
      {children}
      <span className="inline-flex">
        <span className="animate-pulse" style={{ animationDelay: '0ms' }}>
          .
        </span>
        <span className="animate-pulse" style={{ animationDelay: '200ms' }}>
          .
        </span>
        <span className="animate-pulse" style={{ animationDelay: '400ms' }}>
          .
        </span>
      </span>
    </span>
  );
}

export interface InkSpinnerProps {
  size?: number;
  className?: string;
}

export function InkSpinner({ size = 20, className }: InkSpinnerProps) {
  return (
    <span
      className={cn('relative inline-flex', className)}
      style={{ width: size, height: size }}
      role="status"
      aria-label="Loading"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="absolute inset-0 rounded-full bg-primary-500 animate-ink-drop"
          style={{
            animationDelay: `${i * 0.4}s`,
            opacity: 0.7 - i * 0.2,
          }}
        />
      ))}
      <span className="absolute inset-1/4 rounded-full bg-primary-500" />
    </span>
  );
}

export interface FullPageLoaderProps {
  label?: string;
  sublabel?: string;
}

export function FullPageLoader({
  label = 'Preparing your workspace',
  sublabel = "We're getting everything ready for you",
}: FullPageLoaderProps) {
  return (
    <div className="fixed inset-0 z-modal flex flex-col items-center justify-center bg-surface-base/90 backdrop-blur-md">
      <div className="absolute inset-0 bg-gradient-mesh opacity-50 pointer-events-none" />
      <div className="relative">
        <ConveyorLoader label={label} sublabel={sublabel} />
      </div>
    </div>
  );
}
