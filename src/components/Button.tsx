import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'plain';
  fullWidth?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  ariaLabel?: string;
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  fullWidth = true,
  disabled = false,
  type = 'button',
  ariaLabel,
}: ButtonProps) {
  const handleClick = () => {
    if (disabled) return;
    triggerHaptic(8);
    onClick?.();
  };

  const stylesByVariant = {
    primary: {
      backgroundColor: 'var(--color-blue)',
      color: 'var(--color-white)',
    },
    secondary: {
      backgroundColor: 'var(--color-bg-secondary)',
      color: 'var(--color-blue)',
    },
    plain: {
      backgroundColor: 'transparent',
      color: 'var(--color-blue)',
    },
  }[variant];

  return (
    <motion.button
      type={type}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={handleClick}
      whileTap={disabled ? undefined : { scale: 0.975 }}
      transition={IOS_SPRING}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-8)',
        width: fullWidth ? '100%' : 'auto',
        height: variant === 'plain' ? 'auto' : 'var(--button-height)',
        padding: variant === 'plain' ? '8px 4px' : '0 24px',
        borderRadius: 'var(--radius-pill)',
        fontSize: 'var(--text-body)',
        fontWeight: 'var(--weight-strong)',
        letterSpacing: '-0.01em',
        opacity: disabled ? 0.45 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        ...stylesByVariant,
      }}
    >
      {children}
    </motion.button>
  );
}
