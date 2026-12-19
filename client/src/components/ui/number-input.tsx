import React, { useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { PhoneInput } from '@/components/ui/phone-input';

type NumberVariant = 'number' | 'phone' | 'country-phone' | 'currency';

interface NumberInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  min?: number;
  max?: number;
  step?: number;
  variant?: NumberVariant;
  onChange?: (value: string) => void;
}

// Format currency as $X,XXX.XX
function formatCurrency(value: string): string {
  // Remove all non-digit characters except decimal point
  let digits = value.replace(/[^\d.]/g, '');
  
  // Handle multiple decimal points - keep only the first one
  const parts = digits.split('.');
  if (parts.length > 2) {
    digits = parts[0] + '.' + parts.slice(1).join('');
  }
  
  // Split into integer and decimal parts
  const [intPart, decPart] = digits.split('.');
  
  // Format integer part with commas
  const formattedInt = intPart ? parseInt(intPart, 10).toLocaleString('en-US') : '0';
  
  // Limit decimal to 2 places
  const formattedDec = decPart !== undefined ? '.' + decPart.slice(0, 2) : '';
  
  return '$' + formattedInt + formattedDec;
}

export function NumberInput({ 
  className, 
  min, 
  max, 
  step = 1, 
  variant = 'number',
  onChange,
  value: propValue,
  defaultValue,
  ...props 
}: NumberInputProps) {
  const [internalValue, setInternalValue] = useState(() => {
    const initial = propValue?.toString() || defaultValue?.toString() || '';
    if (variant === 'currency') return initial ? formatCurrency(initial) : '';
    return initial;
  });

  const displayValue = propValue !== undefined ? (
    variant === 'currency' ? formatCurrency(propValue.toString()) :
    propValue.toString()
  ) : internalValue;

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    let formattedValue: string;
    let rawNumericValue: string;

    switch (variant) {
      case 'currency':
        formattedValue = formatCurrency(rawValue);
        rawNumericValue = rawValue.replace(/[^\d.]/g, '');
        break;
      default:
        formattedValue = rawValue;
        rawNumericValue = rawValue;
    }

    setInternalValue(formattedValue);
    onChange?.(rawNumericValue);
  }, [variant, onChange]);

  // Phone variants use the international phone input (country picker + per-country mask).
  // 'phone' and 'country-phone' are both kept for forms saved before international support.
  if (variant === 'phone' || variant === 'country-phone') {
    return (
      <PhoneInput
        {...props}
        value={propValue !== undefined ? String(propValue) : undefined}
        defaultValue={defaultValue !== undefined ? String(defaultValue) : undefined}
        onChange={onChange}
        inputClassName={className}
      />
    );
  }

  // For number variant, use native number input
  if (variant === 'number') {
    return (
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={propValue}
        defaultValue={defaultValue}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }

  // Currency uses a text input with masking
  return (
    <input
      type="text"
      inputMode="decimal"
      value={displayValue}
      onChange={handleChange}
      placeholder={
        props.placeholder || 
        (variant === 'currency' ? '$0.00' : undefined)
      }
      className={cn(
        "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export default NumberInput;