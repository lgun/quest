import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { Linking, StyleProp, ViewStyle } from 'react-native';
import RNWebView, { WebViewProps } from 'react-native-webview';

import { colors } from '../theme';
import { PAGE_ORIGIN } from './config';
import type { FrameHandle, FrameMessage } from './types';

// 라이브러리 타입이 새 TypeScript 에서 never 로 풀려서, 쓰는 만큼만 다시 적어요.
type WebViewHandle = { injectJavaScript: (js: string) => void };
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;

/** 폰: 지도·장소 검색 페이지를 WebView 로 띄우고 메시지를 주고받아요. 웹은 Frame.web.tsx */
export const Frame = forwardRef<
  FrameHandle,
  { html: string; onMessage: (m: FrameMessage) => void; style?: StyleProp<ViewStyle> }
>(function Frame({ html, onMessage, style }, ref) {
  const web = useRef<WebViewHandle>(null);
  useImperativeHandle(
    ref,
    () => ({ send: (m) => web.current?.injectJavaScript(`window.__recv(${JSON.stringify(m)});true;`) }),
    [],
  );
  return (
    <WebView
      ref={web}
      source={{ html, baseUrl: PAGE_ORIGIN }}
      originWhitelist={['*']}
      onMessage={(e) => {
        try {
          onMessage(JSON.parse(e.nativeEvent.data));
        } catch {}
      }}
      // 지도 출처 같은 링크는 지도 안에서 열지 않고 밖(브라우저)으로 보내요.
      onShouldStartLoadWithRequest={(req) => {
        if (req.url.startsWith(PAGE_ORIGIN) || req.url.startsWith('about:')) return true;
        if (req.isTopFrame !== false) Linking.openURL(req.url).catch(() => {});
        return false;
      }}
      setSupportMultipleWindows={false}
      overScrollMode="never"
      bounces={false}
      style={[{ backgroundColor: colors.mapGround }, style]}
    />
  );
});
