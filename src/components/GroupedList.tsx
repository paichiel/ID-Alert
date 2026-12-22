import { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { triggerHaptic } from '../lib/haptics';

interface GroupedListProps {
  children: ReactNode;
  header?: string;
  footer?: string;
}

export function GroupedList({ children, header, footer }: GroupedListProps) {
  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-8)',
      }}
    >
      {header && (
        <h2
          className="text-section"
          style={{
            padding: '0 4px',
          }}
        >
          {header}
        </h2>
      )}

      <div
        style={{
          backgroundColor: 'var(--color-bg-secondary)',
          borderRadius: 'var(--radius-group)',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>

      {footer && (
        <p
          className="text-caption"
          style={{
            padding: '0 4px',
          }}
        >
          {footer}
        </p>
      )}
    </section>
  );
}

interface GroupedRowProps {
  title: string;
  subtitle?: string;
  value?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  showChevron?: boolean;
  onClick?: () => void;
  isLast?: boolean;
}

export function GroupedRow({
  title,
  subtitle,
  value,
  leading,
  trailing,
  showChevron = false,
  onClick,
  isLast = false,
}: GroupedRowProps) {
  const interactive = Boolean(onClick);
  const Tag = interactive ? 'button' : 'div';

  return (
    <Tag
      type={interactive ? 'button' : undefined}
      onClick={
        interactive
          ? () => {
              triggerHaptic(6);
              onClick?.();
            }
          : undefined
      }
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--space-16)',
        width: '100%',
        minHeight: 56,
        padding: '12px var(--space-16)',
        textAlign: 'left',
        backgroundColor: 'transparent',
        cursor: interactive ? 'pointer' : 'default',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-16)',
          minWidth: 0,
          flex: 1,
        }}
      >
        {leading && (
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
            {leading}
          </div>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            className="text-body"
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {title}
          </div>
          {subtitle && (
            <div
              className="text-caption"
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                marginTop: 2,
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-8)',
          flexShrink: 0,
        }}
      >
        {value !== undefined && (
          <span
            className="text-body tabular-nums"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {value}
          </span>
        )}
        {trailing}
        {showChevron && (
          <ChevronRight
            size={18}
            strokeWidth={1.5}
            color="var(--color-text-secondary)"
          />
        )}
      </div>

      {!isLast && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: leading ? 48 : 'var(--space-16)',
            right: 0,
            bottom: 0,
            height: 1,
            backgroundColor: 'var(--color-divider)',
          }}
        />
      )}
    </Tag>
  );
}
