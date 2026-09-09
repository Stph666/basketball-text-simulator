import React, { useState } from 'react';

// ======== 通用图标组件 ========
// 优先显示真实图片（logo / 奖杯 / 联赛标志），加载失败时优雅降级：
//   - 有 emoji 用 emoji
//   - 否则显示 fallback 文本（首字母 / 文字）
// 这样即使后续还没补图，UI 也不会破。

interface IconProps {
  /** 图片完整路径（iconUrl() 拼出来的）；为空则直接降级 */
  src?: string;
  /** 降级 emoji */
  emoji?: string;
  /** 降级文本（如首字母） */
  fallback?: string;
  /** 显示尺寸 px（正方形） */
  size?: number;
  /** 圆形包装（球队徽章常用） */
  round?: boolean;
  /** 圆形/方形底色（降级时） */
  bg?: string;
  /** 圆形/方形文字色（降级时） */
  fg?: string;
  /** 圆形/方形是否渐变背景 */
  gradient?: [string, string];
  /**
   * 裸图模式：完全不画 wrapper，图片直接以 contain 显示。
   * 适合"队徽已经统一透明画布，想原貌铺在卡片上"的场景。
   */
  bare?: boolean;
  alt?: string;
  title?: string;
  style?: React.CSSProperties;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({
  src,
  emoji,
  fallback,
  size = 28,
  round = false,
  bg = 'var(--bg-card)',
  fg = 'var(--text-secondary)',
  gradient,
  bare = false,
  alt = '',
  title,
  style,
  className,
}) => {
  const [failed, setFailed] = useState(false);
  const showImg = src && !failed;

  if (bare) {
    if (showImg) {
      return (
        <img
          src={src}
          alt={alt || title || ''}
          title={title}
          className={className}
          style={{
            display: 'block',
            height: size,
            width: 'auto',
            maxWidth: '100%',
            objectFit: 'contain',
            ...style,
          }}
          onError={() => setFailed(true)}
        />
      );
    }
    // 降级：首字母文字
    const content = emoji || fallback || '?';
    return (
      <span
        className={className}
        title={title}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          fontSize: Math.round(size * 0.5),
          fontWeight: 700,
          color: fg,
          ...style,
        }}
      >
        {content}
      </span>
    );
  }

  const wrapperBase: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: round ? '50%' : Math.max(6, size * 0.18),
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
    background: gradient ? `linear-gradient(135deg, ${gradient[0]}, ${gradient[1]})` : bg,
    color: fg,
    fontSize: Math.round(size * 0.5),
    lineHeight: 1,
    ...style,
  };

  if (showImg) {
    return (
      <span style={wrapperBase} title={title}>
        <img
          src={src}
          alt={alt || title || ''}
          width={size}
          height={size}
          style={{ width: size, height: size, objectFit: 'contain', display: 'block' }}
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  // 降级：emoji 优先，其次文本
  const content = emoji || fallback || '?';
  return (
    <span style={wrapperBase} title={title}>
      {content}
    </span>
  );
};
