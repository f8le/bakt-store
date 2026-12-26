// صور الحسابات الجاهزة: قطط بنفس روح شعار المتجر. المعرّفات مطابقة لقيد profiles.avatar في 017
export type AvatarDef = { name: string; bg: string; fur: string; ink: string; eyes: 'open' | 'happy' | 'wink' | 'sleepy' | 'star' | 'none'; extra?: 'glasses' | 'shades' | 'headphones' | 'crown' | 'cap' | 'bow' | 'party' | 'ninja' | 'patch' };
export const AVATARS: Record<string, AvatarDef> = {
  'cat-1': { name: 'قط أخضر', bg: '#2bf27a', fur: '#0d1f16', ink: '#eafff2', eyes: 'open' },
  'cat-2': { name: 'قط بنظارة', bg: '#ffd56b', fur: '#ffffff', ink: '#2b2410', eyes: 'open', extra: 'glasses' },
  'cat-3': { name: 'قط بسماعة', bg: '#8ab4ff', fur: '#1c2947', ink: '#eef4ff', eyes: 'happy', extra: 'headphones' },
  'cat-4': { name: 'قط بتاج', bg: '#c9a4ff', fur: '#fff7e8', ink: '#33204d', eyes: 'happy', extra: 'crown' },
  'cat-5': { name: 'قط بنظارة شمسية', bg: '#ff9d7a', fur: '#3a2018', ink: '#fff1ea', eyes: 'none', extra: 'shades' },
  'cat-6': { name: 'قط يغمز', bg: '#7fe3d4', fur: '#ffffff', ink: '#12332e', eyes: 'wink' },
  'cat-7': { name: 'قط نعسان', bg: '#5b6b8c', fur: '#d9e0ee', ink: '#1d2538', eyes: 'sleepy' },
  'cat-8': { name: 'قط بقبعة', bg: '#ffe9a8', fur: '#f08a3c', ink: '#3b1d08', eyes: 'open', extra: 'cap' },
  'cat-9': { name: 'قط بربطة', bg: '#ffb3cf', fur: '#fff', ink: '#4a1730', eyes: 'happy', extra: 'bow' },
  'cat-10': { name: 'قط الحفلة', bg: '#b6f0a0', fur: '#f7d9b0', ink: '#3a2a14', eyes: 'star', extra: 'party' },
  'cat-11': { name: 'قط نينجا', bg: '#ff7d7d', fur: '#1d1d22', ink: '#ffffff', eyes: 'open', extra: 'ninja' },
  'cat-12': { name: 'قط مرقّع', bg: '#a7d8ff', fur: '#ffffff', ink: '#23303b', eyes: 'open', extra: 'patch' },
};
export const isAvatar = (v: unknown): v is string => typeof v === 'string' && Object.hasOwn(AVATARS, v);
/** لون ثابت لكل اسم لمن لم يختر صورة */
const HUES = ['#2bf27a', '#8ab4ff', '#ffd56b', '#ffb3cf', '#7fe3d4', '#c9a4ff', '#ffb08f'];
export const initialColor = (name: string) => HUES[[...name].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7) % HUES.length];
