import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

import { colors } from '../theme';
import type { FrameHandle, FrameMessage } from './types';

/**
 * 웹: 지도·장소 검색 페이지를 iframe 으로 띄워요.
 * 카카오 장소 검색은 페이지 주소를 보고 막기 때문에, srcdoc·blob 이 아니라 앱 주소의
 * public/map-frame.html 을 띄운 뒤 그 안에 HTML 을 써 넣어요.
 */
export const Frame = forwardRef<
  FrameHandle,
  { html: string; onMessage: (m: FrameMessage) => void; style?: StyleProp<ViewStyle> }
>(function Frame({ html, onMessage, style }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const handler = useRef(onMessage);
  handler.current = onMessage;
  const htmlRef = useRef(html);
  htmlRef.current = html;

  useImperativeHandle(
    ref,
    () => ({ send: (m) => frame.current?.contentWindow?.postMessage(JSON.stringify({ ...m, __q: 1 }), '*') }),
    [],
  );

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow || typeof e.data !== 'string') return;
      let m: FrameMessage;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'shell') frame.current.contentWindow?.postMessage({ __page: htmlRef.current }, '*');
      else handler.current(m);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  return (
    <View style={style}>
      <iframe
        ref={frame}
        src="/map-frame.html"
        title="지도"
        style={{ border: 0, width: '100%', height: '100%', display: 'block', background: colors.mapGround }}
      />
    </View>
  );
});
