import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { type ComponentType, type Ref, useCallback, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView as WebViewClass, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

import { parseVideoId } from '@/api/youtube';
import { colors, fonts, space } from '@/theme';

/** react-native-webview's class typing does not satisfy React 19's JSX checks; this is the same component. */
const WebView = WebViewClass as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewClass> }>;

/** YouTube's own mobile site. The page is YouTube's, untouched: we only read its address. */
const HOME = 'https://m.youtube.com';

/** YouTube is a single-page app, so address changes are not always reported: report them ourselves. */
const WATCH_URL = `
  (function () {
    var last = '';
    setInterval(function () {
      // While the song screen is open on top, the page's own video must stay silent.
      if (window.__hold) document.querySelectorAll('video').forEach(function (v) { if (!v.paused) v.pause(); });
      if (location.href !== last) {
        last = location.href;
        window.ReactNativeWebView.postMessage(last);
      }
    }, 400);
  })();
  true;
`;

const HOLD = 'window.__hold = true; true;';
const RELEASE = 'window.__hold = false; true;';

/**
 * Search and browse YouTube inside the app. Opening a video opens its chords right away.
 */
export default function YouTubeBrowser() {
  const web = useRef<WebViewClass>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  /** The video we already opened, so the same page does not open the chords twice (or again on return). */
  const opened = useRef<string | null>(null);

  // Back from the song screen: the page may play again.
  useFocusEffect(
    useCallback(() => {
      web.current?.injectJavaScript(RELEASE);
    }, []),
  );

  /** Every address YouTube reports: a video page opens its chords at once. */
  const onUrl = (url: string) => {
    const id = parseVideoId(url);
    if (!id) {
      opened.current = null; // left the video page: the same video may be opened again later
      return;
    }
    if (id === opened.current) return;
    opened.current = id;
    web.current?.injectJavaScript(HOLD); // our own player plays it from here
    router.push({ pathname: '/song/[id]', params: { id } });
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.bar}>
        <Pressable
          hitSlop={8}
          onPress={() => (canGoBack ? web.current?.goBack() : router.back())}
          accessibilityLabel={canGoBack ? 'Back in YouTube' : 'Close'}
        >
          <Ionicons name={canGoBack ? 'chevron-back' : 'close'} size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.barTitle}>Pick a song</Text>
        <View style={{ width: 26 }} />
      </View>

      {Platform.OS === 'web' ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackText}>The YouTube browser runs in the phone app. On the web, paste a link on the Browse tab.</Text>
        </View>
      ) : (
        <WebView
          ref={web}
          source={{ uri: HOME }}
          style={styles.web}
          injectedJavaScript={WATCH_URL}
          onMessage={(e: WebViewMessageEvent) => onUrl(e.nativeEvent.data)}
          onNavigationStateChange={(s: { canGoBack: boolean; url: string }) => {
            setCanGoBack(s.canGoBack);
            onUrl(s.url);
          }}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
        />
      )}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(3) },
  barTitle: { color: colors.text, fontSize: 17, fontFamily: fonts.bold },
  web: { flex: 1, backgroundColor: colors.bg },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space(8) },
  fallbackText: { color: colors.textMuted, fontSize: 15, fontFamily: fonts.medium, textAlign: 'center', lineHeight: 21 },
});
