import React, { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RateScaleProps {
  min?: number;
  max?: number;
  value?: number;
  onChange?: (value: number) => void;
  className?: string;
  disabled?: boolean;
  labels?: string[];
  variant?: 'numbers' | 'stars' | 'faces';
  name?: string;
  required?: boolean;
}

export function RateScale({
  min = 1,
  max = 10,
  value,
  onChange,
  className,
  disabled = false,
  labels = [],
  variant = 'numbers',
  name,
  required = false
}: RateScaleProps) {
  // Ensure values are within valid range (1-10)
  const safeMin = Math.max(1, Math.min(10, min));
  const safeMax = Math.max(safeMin, Math.min(10, max));

  // Internal state for uncontrolled usage
  const [internalValue, setInternalValue] = useState<number | null>(value ?? null);

  // Sync with external value prop when it changes
  useEffect(() => {
    if (value !== undefined) {
      setInternalValue(value);
    }
  }, [value]);

  const currentValue = internalValue;

  const handleRating = (rating: number) => {
    if (!disabled) {
      setInternalValue(rating);
      onChange?.(rating);
    }
  };

  const getRatingContent = (rating: number) => {
    switch (variant) {
      case 'stars':
        return <Star aria-hidden="true" />;
      case 'faces':
        const faceIndex = Math.floor(((rating - safeMin) / (safeMax - safeMin)) * 4);
        const faces = ['😢', '😕', '😐', '🙂', '😊'];
        return faces[Math.min(faceIndex, faces.length - 1)];
      case 'numbers':
      default:
        return rating.toString();
    }
  };

  const getButtonClasses = (rating: number) => {
    const isActive = currentValue !== null && rating <= currentValue;
    
    switch (variant) {
      case 'stars':
        return "rate-star";
      case 'faces':
        return cn(
          "text-2xl transition-all transform hover:scale-110",
          isActive ? "opacity-100" : "opacity-30",
          disabled && "opacity-50 cursor-not-allowed"
        );
      case 'numbers':
      default:
        return cn(
          "rate-number w-8 h-8 rounded-full border-2 transition-colors text-sm font-medium",
          "hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500",
          isActive
            ? "bg-blue-500 border-blue-500 text-white"
            : "bg-white border-gray-300 text-gray-600",
          disabled && "opacity-50 cursor-not-allowed"
        );
    }
  };

  return (
    <div className={cn("flex flex-wrap items-center", variant === 'stars' ? "gap-1" : "gap-2", className)}>
      {name && (
        <input
          type="text"
          name={name}
          value={currentValue ?? ''}
          required={required}
          onChange={() => {}}
          aria-hidden="true"
          tabIndex={-1}
          style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}
        />
      )}
      {Array.from({ length: safeMax - safeMin + 1 }, (_, i) => {
        const rating = safeMin + i;
        return (
          <div key={rating} className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => handleRating(rating)}
              disabled={disabled}
              aria-label={variant === 'stars' ? `${rating} / ${safeMax}` : undefined}
              aria-pressed={variant === 'stars' ? currentValue === rating : undefined}
              data-active={currentValue !== null && rating <= currentValue}
              className={getButtonClasses(rating)}
            >
              {getRatingContent(rating)}
            </button>
            {labels[i] && (
              <span className="text-xs text-gray-500 mt-1">{labels[i]}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default RateScale;
