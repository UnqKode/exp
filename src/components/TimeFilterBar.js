import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';

export const TIME_FILTERS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'all', label: 'All' },
];

/**
 * Returns a SQLite-compatible ISO date string for the start of the given period.
 */
export const getFilterStartDate = (period) => {
  const now = new Date();

  if (period === 'today') {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    return start.toISOString();
  }

  if (period === 'week') {
    const day = now.getDay(); // 0 = Sunday
    const start = new Date(now);
    start.setDate(now.getDate() - day);
    start.setHours(0, 0, 0, 0);
    return start.toISOString();
  }

  if (period === 'month') {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    );
    return start.toISOString();
  }

  return null; // 'all'
};

export default function TimeFilterBar({
  selected,
  onSelect,
  colors,
}) {
  const { width } = useWindowDimensions();
  const isTablet = width > 600;

  return (
    <View style={styles.row}>
      {TIME_FILTERS.map((f) => {
        const active = selected === f.key;

        return (
          <TouchableOpacity
            key={f.key}
            style={[
              styles.chip,
              {
                backgroundColor: active
                  ? colors.accent
                  : colors.bgCardSolid,
                borderColor: active
                  ? colors.accent
                  : colors.border,
              },
            ]}
            onPress={() => onSelect(f.key)}
          >
            <Text
              allowFontScaling={false}
              style={[
                styles.chipText,
                {
                  fontSize: isTablet ? 14 : 11,
                  color: active
                    ? '#fff'
                    : colors.textSecondary,
                },
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  width: '100%',
},

  chip: {
    marginHorizontal: 4,
    marginBottom: 8,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  chipText: {
    fontWeight: '700',
    textAlign: 'center',
  },
});