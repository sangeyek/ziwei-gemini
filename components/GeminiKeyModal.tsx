'use client';
import { useState, useEffect } from 'react';

interface GeminiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeySaved: (key: string) => void;
}

export default function GeminiKeyModal({ isOpen, onClose, onKeySaved }: GeminiKeyModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [maskedKey, setMaskedKey] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('user_gemini_api_key') || '';
    setApiKey(saved);
    if (saved) {
      setMaskedKey(saved.slice(0, 6) + '••••••••' + saved.slice(-4));
    } else {
      setMaskedKey('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      localStorage.removeItem('user_gemini_api_key');
      onKeySaved('');
      onClose();
      return;
    }
    localStorage.setItem('user_gemini_api_key', trimmed);
    onKeySaved(trimmed);
    onClose();
  };

  const handleClear = () => {
    localStorage.removeItem('user_gemini_api_key');
    setApiKey('');
    setMaskedKey('');
    onKeySaved('');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'white',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '460px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          overflow: 'hidden',
          border: '1px solid #e2e8f0',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '18px' }}>🔑</span>
            <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', margin: 0 }}>配置 Google Gemini API Key</h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '18px', color: '#94a3b8', cursor: 'pointer', padding: '0 4px' }}
          >
            ✕
          </button>
        </div>

        {/* 内容 */}
        <div style={{ padding: '20px' }}>
          <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6, margin: '0 0 12px 0' }}>
            本站由 <strong>Google Gemini 1.5</strong> 驱动。为保障您的专属额度与隐私安全，API Key 将<strong>仅保存在您的当前浏览器本地 (LocalStorage)</strong>，不会上传至第三方服务器。
          </p>

          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '10px 14px',
              marginBottom: '16px',
              fontSize: '12px',
              color: '#334155',
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: '4px', color: '#1e293b' }}>🎁 如何免费获取官方 Key？</div>
            1. 使用您的 Google 账号登录{' '}
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#2563eb', textDecoration: 'underline', fontWeight: 500 }}
            >
              Google AI Studio (点击前往)
            </a><br />
            2. 点击 <strong>&quot;Create API Key&quot;</strong>，复制生成的 Key 填入下方即可（每天拥有上千次完全免费额度）。
          </div>

          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
            Gemini API Key：
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy..."
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              outline: 'none',
              boxSizing: 'border-box',
              fontFamily: 'monospace',
            }}
          />

          {maskedKey && (
            <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', color: '#16a34a' }}>✓ 当前已存密钥：{maskedKey}</span>
              <button
                onClick={handleClear}
                style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '11px', cursor: 'pointer', textDecoration: 'underline' }}
              >
                清空重置
              </button>
            </div>
          )}
        </div>

        {/* 底部按钮 */}
        <div style={{ padding: '12px 20px', background: '#f8fafc', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            onClick={onClose}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: 'white',
              fontSize: '13px',
              color: '#475569',
              cursor: 'pointer',
            }}
          >
            取消
          </button>
          <button
            onClick={handleSave}
            style={{
              padding: '6px 16px',
              borderRadius: '6px',
              border: 'none',
              background: '#0f172a',
              fontSize: '13px',
              color: 'white',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            保存并应用
          </button>
        </div>
      </div>
    </div>
  );
}
