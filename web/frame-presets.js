export const FRAME_PRESETS = [
  { name: 'desktop', label: 'Desktop', width: 1440, height: 900 },
  { name: 'tablet', label: 'Tablet', width: 768, height: 1024 },
  { name: 'mobile', label: 'Mobile', width: 390, height: 844 },
];

export const FRAME_NAMES = FRAME_PRESETS.map((preset) => preset.name);

export const FRAME_COUNT = FRAME_PRESETS.length;
