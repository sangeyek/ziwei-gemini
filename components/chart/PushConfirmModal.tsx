'use client';
import { useState } from 'react';

interface PushConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  name?: string;
}

export default function PushConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  name,
}: PushConfirmModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      await onConfirm();
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : '推送失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={e => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '460px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          overflow: 'hidden',
          border: '1px solid var(--bdr)',
          animation: 'fadeIn 0.2s ease-out',
        }}
      >
        {/* 头部 */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--bdr)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-0)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '18px' }}>💌</span>
            <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--tx-0)', margin: 0 }}>
              推送排盘与问答给作者
            </h3>
          </div>
          {!submitting && (
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '18px',
                color: 'var(--tx-3)',
                cursor: 'pointer',
                lineHeight: 1,
                padding: '2px 6px',
              }}
            >
              ×
            </button>
          )}
        </div>

        {/* 内容 */}
        <div style={{ padding: '20px', fontSize: '13px', lineHeight: 1.7, color: 'var(--tx-1)' }}>
          {success ? (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div style={{ fontSize: '36px', marginBottom: '8px' }}>✅</div>
              <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--lu)' }}>
                推送成功！
              </div>
              <div style={{ fontSize: '12px', color: 'var(--tx-3)', marginTop: '4px' }}>
                感谢您对紫微算法优化与知识库建设的支持！
              </div>
            </div>
          ) : (
            <>
              <p style={{ margin: '0 0 12px', color: 'var(--tx-0)', fontWeight: 500 }}>
                您是否同意将【{name || '求测人'}】的本次排盘信息及所有问答解读记录推送给作者？
              </p>

              <div
                style={{
                  background: 'var(--bg-subtle, #fcfbf8)',
                  border: '1px solid var(--bdr)',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  marginBottom: '14px',
                  fontSize: '12px',
                  color: 'var(--tx-2)',
                }}
              >
                <div style={{ fontWeight: 600, color: 'var(--accent, #8b3a2b)', marginBottom: '6px' }}>
                  📌 授权与用途说明：
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div>• 丰富紫微斗数真实命盘案例库与古籍校准数据。</div>
                  <div>• 持续优化天纪推演模型，提升 AI 解读精准度。</div>
                  <div>• <strong>严格隐私保障</strong>：数据仅保存在作者私有云端供学术研究与代码调试，绝不对外公开。</div>
                </div>
              </div>

              {errorMsg && (
                <div
                  style={{
                    background: '#fff1f0',
                    border: '1px solid #ffa39e',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    color: '#cf1322',
                    fontSize: '12px',
                    marginBottom: '12px',
                  }}
                >
                  {errorMsg}
                </div>
              )}
            </>
          )}
        </div>

        {/* 底部按钮 */}
        {!success && (
          <div
            style={{
              padding: '12px 20px',
              borderTop: '1px solid var(--bdr)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              background: 'var(--bg-0)',
            }}
          >
            <button
              disabled={submitting}
              onClick={onClose}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: '1px solid var(--bdr-med)',
                background: '#ffffff',
                color: 'var(--tx-2)',
                fontSize: '13px',
                cursor: submitting ? 'not-allowed' : 'pointer',
              }}
            >
              取消
            </button>
            <button
              disabled={submitting}
              onClick={handleConfirm}
              style={{
                padding: '6px 16px',
                borderRadius: '6px',
                border: 'none',
                background: 'var(--ac, #8b3a2b)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 500,
                cursor: submitting ? 'not-allowed' : 'pointer',
                opacity: submitting ? 0.7 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              {submitting ? '推送中...' : '同意并推送'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
