import { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, TextInput, useColorScheme, type TextInputProps } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

// React Native 0.88's stricter types split the TextInput component from the instance a ref
// receives, so the ref is typed as the instance.
export const ThemedTextInput = forwardRef<ComponentRef<typeof TextInput>, TextInputProps>(function ThemedTextInput(
  { style, ...props },
  ref,
) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.textSecondary}
      {...props}
      style={[
        styles.input,
        { backgroundColor: colors.backgroundElement, color: colors.text },
        style,
      ]}
    />
  );
});

const styles = StyleSheet.create({
  input: {
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
});
