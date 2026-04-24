# DESIGN.md — Designer Personal Website

> 参考截图：Code_Consult 风格 | 场景：个人站 / Portfolio | 档位：L2

---

## 1. Visual Theme & Atmosphere

**设计哲学**：深色边界，克制留白，用对比传递专业信任。不堆砌装饰，让作品说话。  
**气质关键词**：深邃 · 精炼 · 专业 · 有力 · 现代  
**一句话定调**：「一个设计师的名片，沉在深夜里依然发光。」  

风格种子：**暗黑科技 + 极简克制混搭**  
- 色板取 Dark Tech（暗背景、霓虹蓝强调色）  
- 装饰规则取 Minimal Pure（克制留白，零多余噪点）  

---

## 2. Color Palette & Roles

```css
:root {
  /* 基础色 */
  --color-bg:          #0D0D0D;
  --color-bg-rgb:      13, 13, 13;
  --color-surface:     #141414;
  --color-surface-rgb: 20, 20, 20;
  --color-surface-2:   #1C1C1C;

  /* 文字 */
  --color-text:        #F5F5F5;
  --color-text-rgb:    245, 245, 245;
  --color-text-muted:  #888888;
  --color-text-sub:    #555555;

  /* 边框 */
  --color-border:      rgba(255, 255, 255, 0.07);
  --color-border-hover: rgba(255, 255, 255, 0.15);

  /* 强调色（蓝紫渐变） */
  --color-accent:      #7B9CFF;
  --color-accent-rgb:  123, 156, 255;
  --color-accent-light:#C5D4FF;
  --color-accent-glow: rgba(123, 156, 255, 0.25);

  /* 高亮卡片（第一张服务卡） */
  --color-card-featured-bg: #BFD0FF;
  --color-card-featured-text: #0D1A3A;

  /* 导航 */
  --color-nav-bg:      rgba(13, 13, 13, 0.85);
}
```

---

## 3. Typography Rules

```
@import: https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap

heading: Space Grotesk, sans-serif (700)
body:    Inter, sans-serif (400/500)

层级表:
  Hero H1:     clamp(3rem, 6vw, 5.5rem)  / line-height: 1.08 / letter-spacing: -0.03em
  Section H2:  clamp(1.8rem, 3vw, 2.8rem) / line-height: 1.15
  Card H3:     1.1rem / weight: 600
  Body:        1rem / line-height: 1.7
  Label/Eyebrow: 0.75rem / letter-spacing: 0.12em / uppercase / color: muted

禁止字体: 系统默认衬线字体 (Times / Georgia)
```

**文字装饰**（按规则决策表）：
- Hero H1 中的关键词 → `var(--color-accent)` 颜色高亮，**不加渐变**（暗色背景克制风）
- Hero H1 → 无 text-shadow（克制策略）
- Section H2 → 无装饰

---

## 4. Component Stylings

### 导航栏
```css
/* default */
nav { background: var(--color-nav-bg); backdrop-filter: blur(12px); border-bottom: 1px solid var(--color-border); }
.nav-link { color: var(--color-text-muted); font-size: 0.875rem; transition: color 0.2s; }
/* hover */
.nav-link:hover { color: var(--color-text); }
/* CTA */
.btn-nav { border: 1px solid var(--color-border-hover); color: var(--color-text); padding: 8px 18px; border-radius: 6px; font-size: 0.85rem; transition: border-color 0.2s, background 0.2s; }
.btn-nav:hover { border-color: var(--color-accent); background: rgba(var(--color-accent-rgb), 0.08); }
/* focus */
.nav-link:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 4px; }
```

### 主 CTA 按钮
```css
/* default */
.btn-primary { background: transparent; border: 1.5px solid rgba(255,255,255,0.35); color: var(--color-text); padding: 12px 28px; border-radius: 8px; font-size: 0.95rem; font-weight: 500; transition: border-color 0.25s, background 0.25s, transform 0.2s; }
/* hover */
.btn-primary:hover { border-color: var(--color-text); background: rgba(255,255,255,0.04); transform: translateY(-1px); }
/* active */
.btn-primary:active { transform: translateY(0); }
/* focus */
.btn-primary:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 4px; }
/* disabled */
.btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }
```

### 服务卡片
```css
/* default */
.service-card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 16px; padding: 28px; transition: border-color 0.3s, transform 0.3s; }
/* hover */
.service-card:hover { border-color: var(--color-border-hover); transform: translateY(-3px); }
/* featured */
.service-card.featured { background: var(--color-card-featured-bg); color: var(--color-card-featured-text); }
/* focus */
.service-card:focus-visible { outline: 2px solid var(--color-accent); }
```

### SpotlightCard（鼠标聚光效果）
```css
.service-card { position: relative; overflow: hidden; }
.service-card::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(300px circle at var(--mx, -999px) var(--my, -999px), rgba(var(--color-accent-rgb), 0.12), transparent 70%);
  opacity: 0;
  transition: opacity 0.4s;
  pointer-events: none;
}
.service-card:hover::before { opacity: 1; }
```

---

## 5. Layout Principles

```
Container:    max-width: 1200px, margin: 0 auto, padding: 0 clamp(1.5rem, 5vw, 3rem)
Section gap:  100px desktop / 64px mobile
Grid:         CSS Grid, auto-fit, minmax
Hero grid:    两列 (text 55% / image 45%)
Services:     左文字栏 + 右 2×2 网格
Process:      4 列等分 (desktop) → 2 列 (tablet) → 1 列 (mobile)
```

---

## 6. Depth & Elevation

```
Layer 0 (bg):      box-shadow: none
Layer 1 (card):    box-shadow: 0 1px 3px rgba(0,0,0,0.4)
Layer 2 (hover):   box-shadow: 0 8px 32px rgba(0,0,0,0.5)
Layer 3 (modal):   box-shadow: 0 24px 64px rgba(0,0,0,0.7)
Accent glow:       box-shadow: 0 0 40px var(--color-accent-glow) (仅 CTA 按钮 hover)
```

---

## 7. Animation & Interaction

**档位：L2**  
**依赖**：原生 IntersectionObserver + CSS + 少量 vanilla JS（无第三方库）

### 入场
```css
.reveal { opacity: 0; transform: translateY(24px); transition: opacity 0.7s cubic-bezier(0.16,1,0.3,1), transform 0.7s cubic-bezier(0.16,1,0.3,1); }
.reveal.in-view { opacity: 1; transform: translateY(0); }
.reveal-delay-1 { transition-delay: 0.1s; }
.reveal-delay-2 { transition-delay: 0.2s; }
.reveal-delay-3 { transition-delay: 0.3s; }
```

### Hero 字符逐词入场（SplitText 手实现）
- H1 按词拆分，stagger 60ms

### Marquee Logo 滚动（纯 CSS）
```css
@keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
.marquee-track { animation: marquee 28s linear infinite; }
```

### 导航滚动态
- `scrollY > 20` → nav 加 `.scrolled` class → `background` 加深

### SpotlightCard
- `pointermove` → rAF 节流 → 更新 `--mx/--my` CSS 变量

### CountUp 数字
- IntersectionObserver 触发 → requestAnimationFrame 线性增长

### prefers-reduced-motion
```css
@media (prefers-reduced-motion: reduce) {
  .reveal { opacity: 1; transform: none; transition: none; }
  .marquee-track { animation: none; }
}
```

---

## 8. Do's and Don'ts

✅ DO:
1. 所有颜色通过 CSS 变量引用，零硬编码 hex
2. 暗色背景上用 `var(--color-accent)` 点亮关键词，不泛滥
3. 卡片 hover 只做微小 translateY（≤4px）+ border 变化，不做视觉跳动
4. 使用 `clamp()` 实现响应式字号
5. SpotlightCard 效果必须 `rAF 节流` pointermove
6. 图片使用真实 Unsplash URL，禁纯色占位

❌ DON'T:
1. 不在多个非 Hero 位置同时使用渐变文字（会杂乱）
2. 不对 `.marquee-track` 应用 `filter: blur()`（性能红线）
3. 不使用 `backdrop-filter: blur()` 覆盖大面积滚动区
4. 不给正文 `<p>` 加任何 text-shadow 或装饰
5. 不使用 `!important` 覆盖 CSS 变量
6. 不给移动端禁用触摸滚动（无 scroll-jacking）
7. 不在深色背景上使用低对比度文字（对比度 < 4.5:1）
8. 不使用 Emoji 作为图标（使用 SVG inline）

---

## 9. Responsive Behavior

```
Desktop: ≥ 1024px — 双列 Hero，2×2 服务网格，4列 Process
Tablet:  768-1023px — 单列 Hero（图片移底），2×2 → 2列，Process 2列
Mobile:  ≤ 767px — 全部单列，Hero 无图片，隐藏导航链接（汉堡菜单）

触摸目标: 最小 44×44px
字号底线: 15px
横向溢出: 禁止（overflow-x: hidden on body）
Logo 区: 移动端减速，字号缩小
```
