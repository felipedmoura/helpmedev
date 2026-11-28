export type SymbolGroup =
  | 'arrows'
  | 'math'
  | 'currency'
  | 'shapes'
  | 'stars'
  | 'hearts'
  | 'checks'
  | 'music'
  | 'punctuation'
  | 'greek'
  | 'faces'
  | 'weather';

export const symbolGroups: Record<SymbolGroup, string> = {
  arrows:
    '← ↑ → ↓ ↔ ↕ ↖ ↗ ↘ ↙ ↩ ↪ ↺ ↻ ⇄ ⇅ ⇆ ⇐ ⇑ ⇒ ⇓ ⇔ ⇨ ➔ ➜ ➤ ➥ ➦ ➧ ➨ ➩ ➪ ➫ ➬ ➭ ➮ ➯ ➱ ➲ ➳ ➴ ➵ ➶ ➷ ➸ ➹ ➺ ➻ ➼ ➽ ➾ ▲ ▼ ◀ ▶',
  math: '± × ÷ ≠ ≈ ≡ ≤ ≥ ∞ √ ∛ ∑ ∏ ∫ ∂ ∆ ∇ ∈ ∉ ∩ ∪ ⊂ ⊃ ⊆ ⊇ ∧ ∨ ¬ ∀ ∃ ∅ ‰ ° ′ ″ ² ³ ¼ ½ ¾ ⅓ ⅔ ⁰ ¹ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹',
  currency: '$ € £ ¥ ¢ ₹ ₽ ₩ ₪ ₫ ₱ ₺ ₴ ₿ ฿ ₦ ₡ ₲ ₵ R$ ¤',
  shapes: '■ □ ▢ ▣ ▤ ▥ ▦ ▧ ▨ ▩ ▪ ▫ ▬ ▭ ▮ ▯ ● ○ ◉ ◎ ◌ ◍ ◐ ◑ ◒ ◓ ◔ ◕ ◆ ◇ ◈ ◊ ▲ △ ▴ ▵ ▶ ▷ ▸ ▹ ▼ ▽ ▾ ▿ ◀ ◁ ◂ ◃',
  stars: '★ ☆ ✦ ✧ ✩ ✪ ✫ ✬ ✭ ✮ ✯ ✰ ✱ ✲ ✳ ✴ ✵ ✶ ✷ ✸ ✹ ✺ ✻ ✼ ✽ ✾ ✿ ❀ ❁ ❂ ❃ ❄ ❅ ❆ ❇ ❈ ❉ ❊ ❋ ⁂ ※ ⁕ ✢ ✣ ✤ ✥',
  hearts: '♥ ♡ ❤ ❥ ❣ ❦ ❧ ☙ ❢ ❤️ 💔 💕 💖 💗 💘 💙 💚 💛 💜 🖤 🤍 🤎 ♠ ♣ ♦ ♤ ♧ ♢',
  checks: '✓ ✔ ✕ ✖ ✗ ✘ ☐ ☑ ☒ ⊕ ⊖ ⊗ ⊘ ⊙ ⊚ ⊛ ⍰ ⌘ ⌥ ⇧ ⌫ ⌦ ⏎ ⎋ ⌃ ⌤ ☰ ☱ ☲ ☳ ☴ ☵ ☶ ☷',
  music: '♩ ♪ ♫ ♬ ♭ ♮ ♯ 𝄞 𝄢 🎵 🎶 🎼 🎤 🎧 🎸 🎹 🥁 🎺 🎷 🎻',
  punctuation: '… ‥ • ‣ ◦ ‧ ¡ ¿ ‼ ⁇ ⁈ ⁉ « » ‹ › “ ” ‘ ’ „ ‚ ‐ ‑ ‒ – — ― § ¶ † ‡ © ® ™ № ℗ ℠ ℅ ℮ ª º',
  greek: 'α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω',
  faces: '☺ ☻ ☹ ツ ッ シ ヅ 〠 ن ڪ ⌣ ‿ ︶ ౪ ʘ ಠ ⊙ ◕ ▽ ᴗ ꒳ ˘ ˇ ^ ✿ ♀ ♂ ⚥ ☠ ☢ ☣ ☮ ☯ ☸ ☪ ✡ ✝ ☦ ☤ ⚕',
  weather: '☀ ☁ ☂ ☃ ☄ ☉ ☽ ☾ ♁ ♨ ☔ ⚡ ⚠ ⚓ ⚔ ⚖ ⚙ ⚛ ⚜ ✂ ✈ ✉ ✎ ✏ ✐ ☎ ☏ ⌚ ⌛ ⏰ ⏳ ⌨ ⏏ ⏚ ♻ ♿ ⚐ ⚑',
};

export const symbolList = (group: SymbolGroup): string[] => symbolGroups[group].split(' ');
