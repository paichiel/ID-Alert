import { motion } from 'framer-motion';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export function Switch({
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}: SwitchProps) {
  const toggle = () => {
    if (disabled) return;
    triggerHaptic(10);
    onChange(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={toggle}
      style={{
        position: 'relative',
        width: 51,
        height: 31,
        borderRadius: 'var(--radius-pill)',
        backgroundColor: checked ? 'var(--color-blue)' : 'var(--color-control-off)',
        transition: 'background-color 220ms ease',
        flexShrink: 0,
        padding: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: checked ? 'flex-end' : 'flex-start',
        opacity: disabled ? 0.45 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      <motion.span
        layout
        transition={IOS_SPRING}
        style={{
          width: 27,
          height: 27,
          borderRadius: '50%',
          backgroundColor: 'var(--color-white)',
          boxShadow: 'var(--shadow-knob)',
          display: 'block',
        }}
      />
    </button>
  );
}
