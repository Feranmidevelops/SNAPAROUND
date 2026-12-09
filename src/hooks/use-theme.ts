/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  const scheme = useColorScheme();
  // React Native 0.88 reports 'light', 'dark' or null (no preference); null means light.
  const theme = scheme === 'dark' ? 'dark' : 'light';

  return Colors[theme];
}
