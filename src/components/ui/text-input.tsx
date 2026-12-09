import { forwardRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, useColorScheme, type TextInputProps } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

// React Native 0.88's stricter types split the TextInput component from the instance a ref
// receives, so the ref is typed as the instance.
export const ThemedTextInput = forwardRef<ComponentRef<typeof TextInput>, TextInputProps>(function ThemedTextInput(
  { style, onFocus, onBlur, ...props },
  ref,
) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.textSecondary}
      {...props}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        styles.input,
        {
          backgroundColor: colors.backgroundElement,
          color: colors.text,
          // The field you're typing in gets a strong outline in the text colour.
          borderColor: focused ? colors.text : colors.fieldBorder,
        },
        style,
      ]}
    />
  );
});

const styles = StyleSheet.create({
  input: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 2,
    paddingHorizontal: 18,
    paddingVertical: Spacing.three,
    fontSize: 17,
  },
});
