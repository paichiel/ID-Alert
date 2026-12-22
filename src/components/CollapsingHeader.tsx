import { ReactNode } from 'react';

interface CollapsingHeaderProps {
  title: string;
  scrollTop: number;
  leftAction?: ReactNode;
  rightAction?: ReactNode;
  subtitle?: string;
}

/**
 * iOS large collapsing title bar on mobile;
 * spacious aligned page header on desktop.
 */
export function CollapsingHeader({
  title,
  scrollTop,
  leftAction,
  rightAction,
  subtitle,
}: CollapsingHeaderProps) {
  const collapsed = scrollTop > 36;
  const largeTitleOpacity = Math.max(0, Math.min(1, 1 - scrollTop / 34));
  const compactTitleOpacity = Math.max(0, Math.min(1, (scrollTop - 24) / 20));

  return (
    <>
      {/* Sticky compact bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          height: 'calc(var(--nav-height) + env(safe-area-inset-top, 0px))',
          paddingTop: 'env(safe-area-inset-top, 0px)',
          backgroundColor: 'var(--color-bg)',
          borderBottom: collapsed
            ? '1px solid var(--color-divider)'
            : '1px solid transparent',
          transition: 'border-color 180ms ease',
        }}
      >
        <div
          className="screen-header-inner"
          style={{
            height: '100%',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            {leftAction}
          </div>
          <div
            style={{
              fontSize: 'var(--text-body)',
              fontWeight: 'var(--weight-strong)',
              letterSpacing: '-0.01em',
              color: 'var(--color-text)',
              opacity: compactTitleOpacity,
              transform: collapsed ? 'translateY(0)' : 'translateY(4px)',
              transition: 'transform 180ms ease',
              whiteSpace: 'nowrap',
            }}
          >
            {title}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            {rightAction}
          </div>
        </div>
      </header>

      {/* Large title */}
      <div
        className="screen-title-wrap"
        style={{
          opacity: largeTitleOpacity,
          transform: `translateY(${-Math.min(scrollTop * 0.25, 10)}px)`,
        }}
      >
        <h1 className="text-title">{title}</h1>
        {subtitle && (
          <p className="text-caption" style={{ marginTop: 'var(--space-8)' }}>
            {subtitle}
          </p>
        )}
      </div>
    </>
  );
}
