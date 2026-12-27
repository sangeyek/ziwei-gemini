'use client';
import { useState, useEffect } from 'react';
import BirthForm, { type BirthFormState } from '@/components/BirthForm';
import TopBar, { type TimeView } from '@/components/chart/TopBar';
import ChartBoard from '@/components/chart/ChartBoard';
import InsightPanel, { type FocusState } from '@/components/insight/InsightPanel';
import type { BirthInfo, ZiweiChart, Star, Palace } from '@/lib/ziwei/types';
import { formToSearchParams, searchParamsToForm, formToBirthInfo } from '@/lib/ziwei/share';
import { downloadZiweiHtmlReport } from '@/lib/exportHtml';

export default function HomePage() {
  // ── 命盘状态 ──────────────────────────────────────────────
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedForm, setSavedForm] = useState<BirthFormState | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [insightMessages, setInsightMessages] = useState<{ role: 'user' | 'assistant'; content: string; hidden?: boolean }[]>([]);
  const [mobileTab, setMobileTab] = useState<'board' | 'chat'>('board');

  // ── 时间视图状态 ──────────────────────────────────────────
  const [view, setView] = useState<TimeView>('mingpan');
  const [liunianYear, setLiunianYear] = useState(new Date().getFullYear());
  const [liuyueMonth, setLiuyueMonth] = useState(new Date().getMonth() + 1);

  // ── 聚焦状态（宫位/星曜/四化）────────────────────────────
  const [focus, setFocus] = useState<FocusState | null>(null);

  // ── 访客访问自动非阻塞上报 ────────────────────────────────
  useEffect(() => {
    fetch('/api/track-visit', { method: 'POST' }).catch(() => {});
  }, []);

  // ── URL 参数自动起盘 ──────────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const formData = searchParamsToForm(params);
    if (!formData?.year) return;
    const fullForm: BirthFormState = {
      name: '', year: '', month: '', day: '',
      clockHour: '12', clockMinute: '0', unknownTime: false,
      province: '', city: '', longitude: 120, gender: 'male',
      ...formData,
    };
    setSavedForm(fullForm);
    handleSubmit(formToBirthInfo(fullForm));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 起盘 ──────────────────────────────────────────────────
  const handleSubmit = async (info: BirthInfo) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(info),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? '命盘生成失败');
      }
      const data: ZiweiChart = await res.json();
      setChart(data);
      setFocus(null);
      setView('mingpan');
      setMobileTab('board');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '生成失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  // ── 重置 ──────────────────────────────────────────────────
  const handleReset = () => {
    setChart(null);
    setError('');
    setFocus(null);
    setSavedForm(null);
    setFormKey(k => k + 1);
    setView('mingpan');
    setMobileTab('board');
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/');
    }
  };

  // ── 导出 HTML 全案报告 ────────────────────────────────────
  const handleExport = () => {
    if (!chart) return;
    downloadZiweiHtmlReport(chart, insightMessages);
  };

  // ── 命盘交互回调 ──────────────────────────────────────────
  const handleStarClick = (star: Star, palace: Palace) => {
    setFocus({ type: 'star', label: `${star.name} · ${palace.name}`, star, palace });
  };

  const handlePalaceClick = (palace: Palace) => {
    setFocus({ type: 'palace', label: palace.name, palace });
  };

  const handleSiHuaBadgeClick = (starName: string, siHua: string) => {
    setFocus({ type: 'sihua', label: `${starName} 化${siHua}`, siHua });
  };

  return (
    <div style={{ minHeight: '100vh', background: '#fcfbf8' }}>
      {!chart ? (
        /* ═══════════════════════════════════════════════════
           表单视图：极简优雅风格，与奇门遁甲保持统一
        ═══════════════════════════════════════════════════ */
        <div>
          <BirthForm
            key={formKey}
            onSubmit={handleSubmit}
            loading={loading}
            initialData={savedForm ?? undefined}
            onFormSave={form => {
              setSavedForm(form);
              const params = formToSearchParams(form);
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, '', `/?${params.toString()}`);
              }
            }}
          />

          {error && (
            <div style={{
              maxWidth: '640px',
              margin: '-40px auto 40px',
              padding: '12px 16px',
              background: '#fbf0ee',
              border: '1px solid rgba(139, 58, 43, 0.25)',
              borderRadius: '8px',
              fontSize: '13px',
              color: '#8b3a2b',
              textAlign: 'center',
            }}>
              {error}
            </div>
          )}
        </div>
      ) : (
        /* ═══════════════════════════════════════════════════
           命盘视图 — 响应式工作台布局
        ═══════════════════════════════════════════════════ */
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
          {/* 顶部时间导航栏 */}
          <TopBar
            chart={chart}
            view={view}
            liunianYear={liunianYear}
            liuyueMonth={liuyueMonth}
            onViewChange={setView}
            onYearChange={setLiunianYear}
            onMonthChange={setLiuyueMonth}
            onReset={handleReset}
            onExport={handleExport}
          />

          {/* 移动端专属分段切换条 (屏幕 < 768px 时显示) */}
          <div className="md:hidden flex items-center justify-center px-3 py-2 bg-[#f6f4ee] border-b border-[#e6dfd3] flex-shrink-0">
            <div className="flex bg-[#ebe7df] p-1 rounded-xl w-full max-w-[340px] shadow-inner">
              <button
                type="button"
                onClick={() => setMobileTab('board')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  mobileTab === 'board'
                    ? 'bg-white text-[#8b3a2b] shadow-sm'
                    : 'text-[#6d665e] hover:text-[#1a1918]'
                }`}
              >
                🧭 命盘舞台
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('chat')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  mobileTab === 'chat'
                    ? 'bg-white text-[#8b3a2b] shadow-sm'
                    : 'text-[#6d665e] hover:text-[#1a1918]'
                }`}
              >
                <span>💬 AI 问答推演</span>
                {insightMessages.filter(m => m.role === 'assistant' && !m.hidden).length > 0 && (
                  <span className="bg-[#8b3a2b] text-white text-[10px] px-1.5 py-0.2 rounded-full font-mono">
                    {insightMessages.filter(m => m.role === 'assistant' && !m.hidden).length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* 响应式主体 */}
          <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-[minmax(420px,520px)_1fr]">
            {/* 左栏：命盘主舞台 (移动端受 mobileTab 控制，桌面端始终显示) */}
            <div
              className={`${
                mobileTab === 'board' ? 'flex flex-col' : 'hidden'
              } md:flex md:flex-col md:border-r border-[#e6dfd3] overflow-y-auto p-2.5 md:p-5 pb-24 md:pb-12 bg-white relative`}
            >
              <ChartBoard
                chart={chart}
                view={view}
                liunianYear={liunianYear}
                onStarClick={handleStarClick}
                onPalaceClick={handlePalaceClick}
                onSiHuaBadgeClick={handleSiHuaBadgeClick}
              />

              {/* 底部操作区 */}
              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '8px' }}>
                <button
                  onClick={handleReset}
                  style={{
                    fontSize: '12px',
                    color: '#8c8275',
                    background: 'none',
                    border: '1px solid #e6dfd3',
                    borderRadius: '20px',
                    padding: '5px 16px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.color = '#1a1918';
                    el.style.borderColor = '#8b3a2b';
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.color = '#8c8275';
                    el.style.borderColor = '#e6dfd3';
                  }}
                >
                  ← 重新排盘
                </button>
              </div>

              {/* 移动端悬浮直达按钮 */}
              <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-auto">
                <button
                  type="button"
                  onClick={() => setMobileTab('chat')}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-full shadow-lg bg-[#8b3a2b] text-white text-xs font-semibold hover:bg-[#722e22] active:scale-95 transition-all whitespace-nowrap"
                >
                  <span>💬</span>
                  <span>
                    {focus
                      ? `查看【${focus.label}】AI 深度推演`
                      : insightMessages.filter(m => m.role === 'assistant' && !m.hidden).length > 0
                      ? `查看 AI 深度推演 (${insightMessages.filter(m => m.role === 'assistant' && !m.hidden).length}条)`
                      : '进入 AI 深度问答推演'}
                  </span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* 右栏：洞察工作区 (移动端受 mobileTab 控制，桌面端始终显示) */}
            <div
              className={`${
                mobileTab === 'chat' ? 'flex flex-col' : 'hidden'
              } md:flex md:flex-col overflow-y-auto h-full bg-[#fcfbf8]`}
            >
              <InsightPanel
                chart={chart}
                view={view}
                liunianYear={liunianYear}
                focus={focus}
                onClearFocus={() => setFocus(null)}
                onMessagesChange={setInsightMessages}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
