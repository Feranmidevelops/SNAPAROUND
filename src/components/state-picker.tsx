import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { NIGERIAN_STATES } from '@/constants/states';
import { Colors, Spacing } from '@/constants/theme';

type StatePickerProps = {
  value: string | null;
  onChange: (state: string) => void;
};

/** A tappable field that opens a searchable modal list of Nigerian states. */
export function StatePicker({ value, onChange }: StatePickerProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [...NIGERIAN_STATES];
    return NIGERIAN_STATES.filter((s) => s.toLowerCase().includes(q));
  }, [query]);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={value ? `State: ${value}. Change it` : 'Choose your state'}
        style={[styles.field, { backgroundColor: colors.backgroundElement, borderColor: colors.fieldBorder }]}>
        <ThemedText themeColor={value ? 'text' : 'textSecondary'}>
          {value ?? 'Select your state'}
        </ThemedText>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        // iOS keeps a Modal upright unless it is told it may turn with the phone.
        supportedOrientations={['portrait', 'landscape']}
        onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={styles.modalHeader}>
            <ThemedText type="subtitle">Your state</ThemedText>
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close the list">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          <TextInput
            placeholder="Search states..."
            placeholderTextColor={colors.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            style={[styles.search, { backgroundColor: colors.backgroundElement, color: colors.text }]}
          />
          <FlatList
            data={filtered}
            keyExtractor={(item) => item}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const selected = item === value;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item);
                    setQuery('');
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.row, selected && { backgroundColor: colors.backgroundSelected }]}>
                  <ThemedText>{item}</ThemedText>
                  {selected && <Ionicons name="checkmark" size={20} color={colors.tintText} />}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 2,
  },
  modal: {
    flex: 1,
    paddingHorizontal: Spacing.three,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.three,
  },
  search: {
    minHeight: 52,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: Spacing.two,
    fontSize: 16,
    marginBottom: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    borderRadius: 14,
  },
});
