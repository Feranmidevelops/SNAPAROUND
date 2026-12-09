import { forwardRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, useColorScheme, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';

type ThemedTextInputProps = TextInputProps & {
  /**
   * Shown above the field and read out as its name. A placeholder can't do this job: it
   * disappears as soon as you start typing.
   */
  label?: string;
  /** A short rule shown under the field, such as how long a password must be. */
  hint?: string;
};

// React Native 0.88's stricter types split the TextInput component from the instance a ref
// receives, so the ref is typed as the instance.
export const ThemedTextInput = forwardRef<ComponentRef<typeof TextInput>, ThemedTextInputProps>(
  function ThemedTextInput({ label, hint, style, onFocus, onBlur, ...props }, ref) {
    const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
    const colors = Colors[scheme];
    const [focused, setFocused] = useState(false);

    const input = (
      <TextInput
        ref={ref}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={label}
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
            // The field you're typing in gets a stronger outline in the text colour.
            borderColor: focused ? colors.text : colors.fieldBorder,
          },
          style,
        ]}
      />
    );

    if (!label && !hint) return input;

    return (
      <View style={styles.field}>
        {label ? (
          // The field already carries this name, so screen readers skip the visible copy.
          <ThemedText
            type="smallBold"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            {label}
          </ThemedText>
        ) : null}
        {input}
        {hint ? (
          <ThemedText type="small" themeColor="textSecondary">
            {hint}
          </ThemedText>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  field: { gap: Spacing.two },
  input: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 2,
    paddingHorizontal: 18,
    paddingVertical: Spacing.three,
    fontSize: 17,
  },
});
