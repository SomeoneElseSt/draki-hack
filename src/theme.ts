// Hackathon rule: #FFBAFF is the primary/accent color.
export const colors = {
  accent: '#FFBAFF',
  accentSoft: '#FFE6FF',
  // Deeper pink for small marks (dots, spinners) that #FFBAFF is too pale to show on white.
  accentStrong: '#E77BE7',
  background: '#FFFFFF',
  surface: '#F7F5F7',
  text: '#1A1A1A',
  textMuted: '#6E6A70',
  border: 'rgba(0,0,0,0.08)',
};

export const radius = { pill: 999, card: 20 };

// Gap between floating controls and the native tab bar, above the bottom safe-area inset. Measured on device.
export const TAB_BAR_CLEARANCE = 14;

// Display serif for screen titles; loaded in app/_layout.tsx.
export const fonts = { display: 'EBGaramond_500Medium', displayBold: 'EBGaramond_700Bold' };
