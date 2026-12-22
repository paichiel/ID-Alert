import { InputHTMLAttributes, ReactNode, useState } from 'react';

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'style'> {
  label: string;
  error?: string;
  trailing?: ReactNode;
}

/**
 * Clean iOS-style rounded input field using the secondary surface colour.
 */
export function TextField({
  label,
  error,
  trailing,
  id,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');

  const borderColor = error
    ? 'var(--color-status-expired)'
    : focused
    ? 'var(--color-blue)'
    : 'transparent';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
      <label
        htmlFor={inputId}
        style={{
          fontSize: 'var(--text-caption)',
          fontWeight: 'var(--weight-regular)',
          color: 'var(--color-text-secondary)',
          paddingLeft: 4,
        }}
      >
        {label}
      </label>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-8)',
          height: 50,
          padding: '0 var(--space-16)',
          borderRadius: 14,
          backgroundColor: 'var(--color-bg-secondary)',
          border: `1.5px solid ${borderColor}`,
          transition: 'border-color 160ms ease',
        }}
      >
        <input
          id={inputId}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={{
            flex: 1,
            minWidth: 0,
            height: '100%',
            border: 'none',
            outline: 'none',
            backgroundColor: 'transparent',
            color: 'var(--color-text)',
            fontSize: 'var(--text-body)',
            fontWeight: 'var(--weight-regular)',
          }}
        />
        {trailing && (
          <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            {trailing}
          </div>
        )}
      </div>

      {error && (
        <p
          role="alert"
          style={{
            fontSize: 'var(--text-caption)',
            fontWeight: 'var(--weight-regular)',
            color: 'var(--color-status-expired)',
            paddingLeft: 4,
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}
