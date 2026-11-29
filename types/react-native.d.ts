declare module 'react-native' {
  import type {ComponentType, ReactNode} from 'react';

  export type StyleProp<T> = T | T[] | false | null | undefined;
  export type ViewStyle = Record<string, unknown>;
  export type TextStyle = Record<string, unknown>;

  export type LayoutChangeEvent = {
    nativeEvent: {
      layout: {x: number; y: number; width: number; height: number};
    };
  };

  export type GestureResponderEvent = unknown;
  export type PanResponderGestureState = {
    dx: number;
    dy: number;
  };

  export const View: ComponentType<any>;
  export const Text: ComponentType<any>;
  export const Pressable: ComponentType<any>;
  export const ScrollView: ComponentType<any>;
  export const Modal: ComponentType<any>;
  export const StyleSheet: {
    create: <T extends Record<string, ViewStyle | TextStyle>>(styles: T) => T;
    absoluteFillObject: ViewStyle;
  };
  export const Dimensions: {
    get: (dim: 'window' | 'screen') => {width: number; height: number};
  };
  export const Share: {
    share: (content: {title?: string; message?: string}) => Promise<unknown>;
  };
  export const PanResponder: {
    create: (config: Record<string, unknown>) => {panHandlers: Record<string, unknown>};
  };

  export type TurboModule = Record<string, unknown>;
  export const TurboModuleRegistry: {
    get: <T extends TurboModule>(name: string) => T | null;
  };

  export type PropsWithChildren<P = {}> = P & {children?: ReactNode};
}
