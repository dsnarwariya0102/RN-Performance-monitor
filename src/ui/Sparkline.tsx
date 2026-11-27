import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';

type Props = {
  values: number[];
  color: string;
  height?: number;
  max?: number;
};

export function Sparkline({values, color, height = 36, max}: Props) {
  const peak = useMemo(() => {
    if (max && max > 0) return max;
    if (!values.length) return 1;
    let local = 1;
    for (let i = 0; i < values.length; i += 1) {
      if (values[i] > local) local = values[i];
    }
    return local;
  }, [max, values]);

  if (!values.length) {
    return <View style={[styles.track, {height}]} />;
  }

  return (
    <View style={[styles.track, {height}]}>
      {values.map((value, index) => {
        const ratio = Math.min(1, Math.max(0.04, value / peak));
        return (
          <View
            key={`${index}-${value}`}
            style={[
              styles.bar,
              {
                height: Math.max(2, ratio * height),
                backgroundColor: color,
                opacity: 0.35 + ratio * 0.65,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    overflow: 'hidden',
  },
  bar: {
    flex: 1,
    borderRadius: 2,
    minWidth: 2,
  },
});
