import { useEffect, useRef } from 'react';
import { triggerHaptic } from '../lib/haptics';

export interface TimeOfDay {
  hour: number; // 1–12
  minute: number; // 0–55 (step 5)
  period: 'AM' | 'PM';
}

interface WheelTimePickerProps {
  value: TimeOfDay;
  onChange: (next: TimeOfDay) => void;
}

const ITEM_HEIGHT = 40;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;
const PADDING = ITEM_HEIGHT * 2;

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const PERIODS: ('AM' | 'PM')[] = ['AM', 'PM'];

export function formatTimeOfDay(time: TimeOfDay): string {
  const min = String(time.minute).padStart(2, '0');
  return `${time.hour}:${min} ${time.period}`;
}

interface WheelColProps<T extends string | number> {
  items: T[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  formatItem?: (item: T) => string;
  label: string;
}

function WheelCol<T extends string | number>({
  items,
  selectedIndex,
  onSelect,
  formatItem = (v) => String(v),
  label,
}: WheelColProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<number | null>(null);
  const lastIndexRef = useRef(selectedIndex);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = selectedIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      el.scrollTop = targetTop;
    }
    lastIndexRef.current = selectedIndex;
  }, [selectedIndex]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);

    timeoutRef.current = window.setTimeout(() => {
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      if (clamped !== lastIndexRef.current) {
        lastIndexRef.current = clamped;
        triggerHaptic(4);
        onSelect(clamped);
      }
    }, 60);
  };

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      role="listbox"
      aria-label={label}
      className="wheel-column"
      style={{
        height: WHEEL_HEIGHT,
        overflowY: 'scroll',
        scrollSnapType: 'y mandatory',
        paddingTop: PADDING,
        paddingBottom: PADDING,
        position: 'relative',
        zIndex: 2,
      }}
    >
      {items.map((item, idx) => {
        const distance = Math.abs(idx - selectedIndex);
        const isSelected = distance === 0;
        const opacity = isSelected ? 1 : distance === 1 ? 0.5 : 0.24;

        return (
          <button
            key={String(item)}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => {
              const el = scrollRef.current;
              if (el) el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
              lastIndexRef.current = idx;
              triggerHaptic(4);
              onSelect(idx);
            }}
            className="tabular-nums"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              height: ITEM_HEIGHT,
              scrollSnapAlign: 'center',
              fontSize: 'var(--text-body)',
              fontWeight: isSelected ? 'var(--weight-strong)' : 'var(--weight-regular)',
              color: 'var(--color-text)',
              opacity,
              transition: 'opacity 140ms ease',
            }}
          >
            {formatItem(item)}
          </button>
        );
      })}
    </div>
  );
}

/**
 * iPhone-style scroll-snap drum wheel time picker (Hour / Minute / AM-PM).
 */
export function WheelTimePicker({ value, onChange }: WheelTimePickerProps) {
  return (
    <div
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr 1fr',
        alignItems: 'center',
        height: WHEEL_HEIGHT,
        backgroundColor: 'var(--color-bg)',
        userSelect: 'none',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '50%',
          height: ITEM_HEIGHT,
          transform: 'translateY(-50%)',
          borderRadius: 10,
          backgroundColor: 'var(--color-bg-secondary)',
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      <WheelCol
        label="Hour"
        items={HOURS}
        selectedIndex={Math.max(0, HOURS.indexOf(value.hour))}
        onSelect={(idx) => onChange({ ...value, hour: HOURS[idx] })}
      />

      <WheelCol
        label="Minute"
        items={MINUTES}
        selectedIndex={Math.max(0, MINUTES.indexOf(value.minute))}
        formatItem={(m) => String(m).padStart(2, '0')}
        onSelect={(idx) => onChange({ ...value, minute: MINUTES[idx] })}
      />

      <WheelCol
        label="AM or PM"
        items={PERIODS}
        selectedIndex={Math.max(0, PERIODS.indexOf(value.period))}
        onSelect={(idx) => onChange({ ...value, period: PERIODS[idx] })}
      />
    </div>
  );
}
