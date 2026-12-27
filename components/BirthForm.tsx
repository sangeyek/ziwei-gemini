'use client';
import { useState, useMemo } from 'react';
import type { BirthInfo } from '@/lib/ziwei/types';
import { SHICHEN } from '@/lib/ziwei/constants';
import { PROVINCES } from '@/lib/ziwei/cities';

export interface BirthFormState {
  name: string;
  year: string;
  month: string;
  day: string;
  clockHour: string;
  clockMinute: string;
  unknownTime: boolean;
  province: string;
  city: string;
  longitude: number;
  gender: 'male' | 'female';
}

interface BirthFormProps {
  onSubmit: (info: BirthInfo) => void;
  loading?: boolean;
  initialData?: Partial<BirthFormState>;
  onFormSave?: (data: BirthFormState) => void;
}

const SHICHEN_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 根据北京时间 + 经度计算真太阳时时辰支 (0-11) */
function calcTrueSolarBranch(clockHour: number, clockMinute: number, longitude: number): number {
  const clockMins = clockHour * 60 + clockMinute;
  const offset = (longitude - 120) * 4;
  const solar = ((clockMins + offset) % 1440 + 1440) % 1440;
  if (solar >= 1380 || solar < 60) return 0;
  return Math.floor((solar - 60) / 120) + 1;
}

/** 检查日期是否合法 */
function isValidDate(y: number, m: number, d: number): boolean {
  if (!y || !m || !d) return false;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export default function BirthForm({ onSubmit, loading, initialData, onFormSave }: BirthFormProps) {
  const [form, setForm] = useState<BirthFormState>({
    name: initialData?.name ?? '',
    year: initialData?.year ?? '1995',
    month: initialData?.month ?? '6',
    day: initialData?.day ?? '15',
    clockHour: initialData?.clockHour ?? '12',
    clockMinute: initialData?.clockMinute ?? '0',
    unknownTime: initialData?.unknownTime ?? false,
    province: initialData?.province ?? '',
    city: initialData?.city ?? '',
    longitude: initialData?.longitude ?? 120,
    gender: initialData?.gender ?? 'male',
  });

  const cityList = useMemo(() => {
    const prov = PROVINCES.find(p => p.name === form.province);
    return prov ? prov.cities : [];
  }, [form.province]);

  const branch = useMemo(() => {
    if (form.unknownTime) return 0;
    return calcTrueSolarBranch(
      parseInt(form.clockHour) || 0,
      parseInt(form.clockMinute) || 0,
      form.longitude,
    );
  }, [form.clockHour, form.clockMinute, form.longitude, form.unknownTime]);

  const offsetMin = Math.round((form.longitude - 120) * 4);
  const shichenInfo = SHICHEN[branch];

  const y = parseInt(form.year) || 0;
  const m = parseInt(form.month) || 0;
  const d = parseInt(form.day) || 0;

  const handleProvince = (prov: string) => {
    const provData = PROVINCES.find(p => p.name === prov);
    const firstCity = provData?.cities[0];
    setForm(prev => ({
      ...prev,
      province: prov,
      city: firstCity?.name || '',
      longitude: firstCity?.longitude ?? 120,
    }));
  };

  const handleCity = (cityName: string) => {
    const prov = PROVINCES.find(p => p.name === form.province);
    const cityData = prov?.cities.find(c => c.name === cityName);
    setForm(prev => ({
      ...prev,
      city: cityName,
      longitude: cityData?.longitude ?? 120,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!y || !m || !d) {
      alert('请完整选择出生年月日');
      return;
    }
    if (!isValidDate(y, m, d)) {
      alert(`${m}月没有${d}日，请核对公历出生日期`);
      return;
    }

    onFormSave?.({ ...form });
    onSubmit({
      year: y,
      month: m,
      day: d,
      hour: branch,
      gender: form.gender,
      name: form.name.trim() || undefined,
      province: form.province || undefined,
      city: form.city || undefined,
      longitude: form.province ? form.longitude : undefined,
    });
  };

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', padding: '36px 20px 60px' }}>
      {/* 头部装饰 */}
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <div style={{ fontSize: '36px', marginBottom: '8px' }}>☯</div>
        <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#1a1918', margin: '0 0 6px', letterSpacing: '0.06em' }}>
          紫微斗数 · 智能推演平台
        </h1>
        <p style={{ fontSize: '13px', color: '#8c8275', margin: 0 }}>
          以星照命 · 审视四化 · 顺逆阴阳 · 直断吉凶
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e6dfd3',
          padding: '28px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.03)',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        {/* 姓名与性别 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#554f47', marginBottom: '6px' }}>
              求测人称呼 (选填)
            </label>
            <input
              type="text"
              placeholder="如：张先生 / 某女士"
              value={form.name}
              onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '6px',
                border: '1px solid #d4cbbe',
                fontSize: '13px',
                boxSizing: 'border-box',
                outline: 'none',
                background: '#fff',
                color: '#1a1918',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#554f47', marginBottom: '6px' }}>
              求测人性别
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              {(['male', 'female'] as const).map(g => {
                const active = form.gender === g;
                return (
                  <button
                    type="button"
                    key={g}
                    onClick={() => setForm(prev => ({ ...prev, gender: g }))}
                    style={{
                      flex: 1,
                      padding: '8px',
                      borderRadius: '6px',
                      border: active ? '1px solid #8b3a2b' : '1px solid #d4cbbe',
                      background: active ? '#fbf0ee' : '#fff',
                      color: active ? '#8b3a2b' : '#554f47',
                      fontWeight: active ? 600 : 400,
                      cursor: 'pointer',
                      fontSize: '13px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {g === 'male' ? '乾造 (男)' : '坤造 (女)'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 出生日期 */}
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#554f47', marginBottom: '6px' }}>
            出生日期 (公历)
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            <div>
              <select
                value={form.year}
                onChange={e => setForm(prev => ({ ...prev, year: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid #d4cbbe',
                  fontSize: '13px',
                  background: '#fff',
                  color: '#1a1918',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                {Array.from({ length: 127 }, (_, i) => 2026 - i).map(yr => (
                  <option key={yr} value={String(yr)}>{yr} 年</option>
                ))}
              </select>
            </div>
            <div>
              <select
                value={form.month}
                onChange={e => setForm(prev => ({ ...prev, month: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid #d4cbbe',
                  fontSize: '13px',
                  background: '#fff',
                  color: '#1a1918',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map(mo => (
                  <option key={mo} value={String(mo)}>{mo} 月</option>
                ))}
              </select>
            </div>
            <div>
              <select
                value={form.day}
                onChange={e => setForm(prev => ({ ...prev, day: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: '1px solid #d4cbbe',
                  fontSize: '13px',
                  background: '#fff',
                  color: '#1a1918',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map(dy => (
                  <option key={dy} value={String(dy)}>{dy} 日</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 出生地点 */}
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#554f47', marginBottom: '6px' }}>
            出生地点 (用于校准真太阳时)
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <select
              value={form.province}
              onChange={e => handleProvince(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 10px',
                borderRadius: '6px',
                border: '1px solid #d4cbbe',
                fontSize: '13px',
                background: '#fff',
                color: '#1a1918',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            >
              <option value="">省份 / 直辖市 (选填)</option>
              {PROVINCES.map(p => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
            <select
              value={form.city}
              onChange={e => handleCity(e.target.value)}
              disabled={!form.province}
              style={{
                width: '100%',
                padding: '9px 10px',
                borderRadius: '6px',
                border: '1px solid #d4cbbe',
                fontSize: '13px',
                background: '#fff',
                color: '#1a1918',
                outline: 'none',
                boxSizing: 'border-box',
                opacity: form.province ? 1 : 0.6,
              }}
            >
              <option value="">{form.province ? '城市' : '先选省份'}</option>
              {cityList.map(c => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          {form.province && (
            <div style={{ fontSize: '11px', color: '#8c8275', marginTop: '6px' }}>
              📍 经度 {form.longitude.toFixed(1)}°E ｜ 真太阳时差 {offsetMin >= 0 ? `+${offsetMin}` : offsetMin} 分钟
            </div>
          )}
        </div>

        {/* 出生时间 */}
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#554f47', marginBottom: '6px' }}>
            出生时间 (北京时间)
          </label>
          <div
            style={{
              background: '#fcfbf8',
              border: '1px solid #e6dfd3',
              borderRadius: '8px',
              padding: '12px',
              opacity: form.unknownTime ? 0.45 : 1,
              pointerEvents: form.unknownTime ? 'none' : 'auto',
              transition: 'opacity 0.2s',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
              <select
                value={form.clockHour}
                onChange={e => setForm(prev => ({ ...prev, clockHour: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid #d4cbbe',
                  fontSize: '13px',
                  background: '#fff',
                  color: '#1a1918',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                {Array.from({ length: 24 }, (_, i) => i).map(h => (
                  <option key={h} value={String(h)}>{h.toString().padStart(2, '0')} 时</option>
                ))}
              </select>
              <select
                value={form.clockMinute}
                onChange={e => setForm(prev => ({ ...prev, clockMinute: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid #d4cbbe',
                  fontSize: '13px',
                  background: '#fff',
                  color: '#1a1918',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                {Array.from({ length: 60 }, (_, i) => i).map(min => (
                  <option key={min} value={String(min)}>{min.toString().padStart(2, '0')} 分</option>
                ))}
              </select>
            </div>

            {/* 真太阳时转换结果展示 */}
            <div style={{ textAlign: 'center', fontSize: '12px', color: '#6d665e', paddingTop: '4px' }}>
              <span>真太阳时校正 → </span>
              <strong style={{ color: '#8b3a2b', fontSize: '14px', letterSpacing: '0.04em' }}>
                【{SHICHEN_NAMES[branch]}时】
              </strong>
              {shichenInfo && (
                <span style={{ fontSize: '11px', color: '#8c8275', marginLeft: '6px' }}>
                  （{shichenInfo.range}）
                </span>
              )}
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.unknownTime}
              onChange={e => setForm(prev => ({ ...prev, unknownTime: e.target.checked }))}
              style={{ width: '14px', height: '14px', accentColor: '#8b3a2b', cursor: 'pointer' }}
            />
            <span style={{ fontSize: '12px', color: '#8c8275' }}>
              不知道出生具体时辰，以子时（23:00–01:00）起盘
            </span>
          </label>
        </div>

        {/* 提交按钮 */}
        <button
          type="submit"
          disabled={loading}
          style={{
            marginTop: '8px',
            background: loading ? '#b8948c' : '#8b3a2b',
            color: '#ffffff',
            border: 'none',
            borderRadius: '8px',
            padding: '13px',
            fontSize: '14px',
            fontWeight: 600,
            letterSpacing: '0.08em',
            cursor: loading ? 'not-allowed' : 'pointer',
            boxShadow: '0 4px 12px rgba(139, 58, 43, 0.18)',
            transition: 'background 0.2s',
          }}
        >
          {loading ? '紫微排盘与星曜推演中…' : '☯ 开启紫微命盘推演'}
        </button>
      </form>
    </div>
  );
}
