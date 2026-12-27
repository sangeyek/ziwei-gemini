'use client';
import { useRouter } from 'next/navigation';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { BRANCHES } from '@/lib/ziwei/constants';

export type TimeView = 'mingpan' | 'daxian' | 'liunian' | 'liuyue';

interface TopBarProps {
  chart: ZiweiChart;
  view: TimeView;
  liunianYear: number;
  liuyueMonth: number;
  onViewChange: (v: TimeView) => void;
  onYearChange: (y: number) => void;
  onMonthChange: (m: number) => void;
  onReset?: () => void;
  onShare?: () => void;
  onExport?: () => void;
  onPushToAuthor?: () => void;
  copied?: boolean;
}

export default function TopBar({
  chart, view, liunianYear, liuyueMonth,
  onViewChange, onYearChange, onMonthChange,
  onReset, onShare, onExport, onPushToAuthor, copied,
}: TopBarProps) {
  const router = useRouter();
  const dx = chart.daXians[chart.currentDaXianIndex];

  const tabs: { key: TimeView; label: string }[] = [
    { key: 'mingpan', label: '本命' },
    { key: 'daxian',  label: dx ? `大限 ${dx.startAge}–${dx.endAge}` : '大限' },
    { key: 'liunian', label: '流年' },
    { key: 'liuyue',  label: '流月' },
  ];

  const renderTimeControls = (isMobile = false) => (
    <>
      {tabs.map(tab => (
        <button
          key={tab.key}
          onClick={() => onViewChange(tab.key)}
          style={{
            padding: isMobile ? '3px 10px' : '5px 14px',
            borderRadius: 'var(--r-pill, 20px)',
            fontSize: isMobile ? '11px' : '12px',
            fontWeight: view === tab.key ? 600 : 400,
            color: view === tab.key ? 'var(--tx-0, #1a1918)' : 'var(--tx-3, #8a8a82)',
            background: view === tab.key ? 'white' : 'transparent',
            border: view === tab.key ? '1px solid var(--bdr-med, #d4cbbe)' : '1px solid transparent',
            cursor: 'pointer',
            boxShadow: view === tab.key ? 'var(--sh-xs, 0 1px 2px rgba(0,0,0,0.05))' : 'none',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap',
          }}
        >
          {tab.label}
        </button>
      ))}

      {/* 流年年份控制 */}
      {(view === 'liunian' || view === 'liuyue') && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '2px',
            marginLeft: '2px',
            background: 'white',
            border: '1px solid var(--bdr-med, #d4cbbe)',
            borderRadius: 'var(--r-pill, 20px)',
            padding: isMobile ? '1px 6px' : '3px 8px',
            boxShadow: 'var(--sh-xs, 0 1px 2px rgba(0,0,0,0.05))',
            flexShrink: 0,
          }}
        >
          <button
            onClick={() => onYearChange(liunianYear - 1)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tx-3, #8a8a82)', fontSize: '13px', padding: '0 3px', lineHeight: 1 }}
          >‹</button>
          <span style={{ fontSize: isMobile ? '11px' : '12px', fontFamily: 'var(--font-mono, monospace)', color: 'var(--tx-0, #1a1918)', minWidth: '32px', textAlign: 'center', fontWeight: 500 }}>
            {liunianYear}
          </span>
          <button
            onClick={() => onYearChange(liunianYear + 1)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tx-3, #8a8a82)', fontSize: '13px', padding: '0 3px', lineHeight: 1 }}
          >›</button>
        </div>
      )}

      {/* 流月控制 */}
      {view === 'liuyue' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '2px',
            background: 'white',
            border: '1px solid var(--bdr-med, #d4cbbe)',
            borderRadius: 'var(--r-pill, 20px)',
            padding: isMobile ? '1px 6px' : '3px 8px',
            boxShadow: 'var(--sh-xs, 0 1px 2px rgba(0,0,0,0.05))',
            flexShrink: 0,
          }}
        >
          <button
            onClick={() => onMonthChange(liuyueMonth <= 1 ? 12 : liuyueMonth - 1)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tx-3, #8a8a82)', fontSize: '13px', padding: '0 3px', lineHeight: 1 }}
          >‹</button>
          <span style={{ fontSize: isMobile ? '11px' : '12px', fontFamily: 'var(--font-mono, monospace)', color: 'var(--tx-0, #1a1918)', minWidth: '26px', textAlign: 'center', fontWeight: 500 }}>
            {liuyueMonth}月
          </span>
          <button
            onClick={() => onMonthChange(liuyueMonth >= 12 ? 1 : liuyueMonth + 1)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tx-3, #8a8a82)', fontSize: '13px', padding: '0 3px', lineHeight: 1 }}
          >›</button>
        </div>
      )}
    </>
  );

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        background: 'rgba(252, 251, 248, 0.96)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--bdr, #e6dfd3)',
      }}
    >
      {/* ── 桌面端单行排版 (md 及以上屏幕) ── */}
      <div
        className="hidden md:flex items-center justify-between"
        style={{ padding: '0 20px', height: '52px', gap: '12px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={() => { if (onReset) onReset(); else router.push('/'); }}
            style={{
              background: 'none',
              border: '1px solid var(--bdr-med, #d4cbbe)',
              borderRadius: '20px',
              padding: '4px 12px',
              fontSize: '12px',
              color: 'var(--tx-2, #554f47)',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            ← 重新排盘
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '18px' }}>☯</span>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#1a1918', whiteSpace: 'nowrap' }}>
              紫微斗数
            </span>
            <span
              style={{
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: '10px',
                background: 'var(--ac-bg, #fbf0ee)',
                color: 'var(--ac, #8b3a2b)',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              {chart.wuxingJuName} · {BRANCHES[chart.mingGongBranch]}宫立命
            </span>
          </div>
        </div>

        <div style={{ width: '1px', height: '18px', background: 'var(--bdr-med, #d4cbbe)' }} />

        {/* 桌面端时间维度 Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flex: 1, overflowX: 'auto' }}>
          {renderTimeControls(false)}
        </div>

        {/* 桌面端右侧工具栏 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {onExport && (
            <button
              onClick={onExport}
              style={{
                padding: '5px 14px',
                borderRadius: 'var(--r-pill, 20px)',
                border: '1px solid var(--bdr-med, #d4cbbe)',
                background: 'transparent',
                color: 'var(--tx-3, #8a8a82)',
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              导出
            </button>
          )}
        </div>
      </div>

      {/* ── 移动端两层自适应排版 (md 以下屏幕) ── */}
      <div className="md:hidden flex flex-col">
        {/* 第一层：标头 + 快捷操作 */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          height: '46px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => { if (onReset) onReset(); else router.push('/'); }}
              style={{
                background: 'none',
                border: '1px solid var(--bdr-med, #d4cbbe)',
                borderRadius: '20px',
                padding: '3px 9px',
                fontSize: '11px',
                color: 'var(--tx-2, #554f47)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              ← 重排
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '15px' }}>☯</span>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#1a1918' }}>紫微斗数</span>
              <span style={{
                fontSize: '10px',
                padding: '1px 5px',
                borderRadius: '6px',
                background: 'var(--ac-bg, #fbf0ee)',
                color: 'var(--ac, #8b3a2b)',
                fontWeight: 600,
              }}>
                {BRANCHES[chart.mingGongBranch]}立命
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {onExport && (
              <button
                onClick={onExport}
                style={{
                  padding: '3px 10px',
                  borderRadius: '16px',
                  border: '1px solid var(--bdr-med, #d4cbbe)',
                  background: 'transparent',
                  color: 'var(--tx-2, #554f47)',
                  fontSize: '11px',
                  cursor: 'pointer',
                }}
              >
                导出
              </button>
            )}
          </div>
        </div>

        {/* 第二层：时间维度切换条（横向平滑滚动） */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 12px 6px',
          borderTop: '1px solid rgba(0, 0, 0, 0.05)',
          background: 'rgba(250, 248, 245, 0.7)',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
        }}>
          {renderTimeControls(true)}
        </div>
      </div>
    </header>
  );
}
