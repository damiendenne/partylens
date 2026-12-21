import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, BackHandler, FlatList, Image, Linking, Modal, PermissionsAndroid, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View, useColorScheme, useWindowDimensions } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { WebView } from 'react-native-webview';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { LinearGradient } from 'expo-linear-gradient';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useEventListener } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, LogOut, Plus, QrCode, Settings, Star, UserRound, X } from 'lucide-react-native';
import { useFonts, Cookie_400Regular } from '@expo-google-fonts/cookie';
import { SITE, eventUrl, internal, invitation } from './src/links';
import { appUiBridge } from './src/appUiBridge';

const pink = '#d8799e';
const AVATAR_STORAGE_KEY = 'partylens.native.account-avatar.v1';
const SETTINGS_STORAGE_KEY = 'partylens.native.settings.v1';
const REMINDER_IDS_KEY = 'partylens.native.notification-reminders.v1';
const DEFAULT_SETTINGS = { theme:'system', largerText:false, reduceMotion:false, language:'system', notifications:{ reminders:false, photos:false, music:false } };
const AVATAR_SHEETS = {
  disney: { source:require('./assets/avatars-disney.png'), width:648, height:473 },
  prime: { source:require('./assets/avatars-prime.png'), width:1920, height:1080 },
};
const AVATAR_PRESETS = [
  ...[['Elsa',60,87],['Simba',145,87],['Minnie',230,87],['Vaiana',319,87],['Olaf',408,87],['Jack Skellington',497,87],['Stitch',586,87]].map(([label,cx,cy],i)=>({id:`disney-${i}`,label,sheet:'disney',x:cx-40,y:cy-40,w:80,h:80,group:'Disney'})),
  ...[['Forky',60],['Dash',145],['Buzz',230],['Boo',319],['Woody',408],['Dory',497],['Violette',586]].map(([label,cx],i)=>({id:`pixar-${i}`,label,sheet:'disney',x:cx-40,y:158,w:80,h:80,group:'Pixar'})),
  ...[['Groot',60],['Iron Man',145],['Spider-Man',230],['Hulk',319],['Black Panther',408],['Thanos',497],['Ant-Man',586]].map(([label,cx],i)=>({id:`marvel-${i}`,label,sheet:'disney',x:cx-40,y:278,w:80,h:80,group:'Marvel'})),
  ...[['Baby Yoda',247],['Midge',603],['Maeve',960],['Jack Ryan',1317],['Homelander',1673],['Soldier Boy',247],['Borat',603],['Hanna',960],['The Expanse',1317],['Starlight',1673],['Fallout',247],['The Boys',603],['Invincible',960],['Reacher',1317],['Maisel',1673]].map(([label,cx],i)=>({id:`stream-${i}`,label,sheet:'prime',x:cx-158,y:[26,383,741][Math.floor(i/5)],w:316,h:316,group:'Séries & films'})),
];

export default function App() {
  return <SafeAreaProvider><PartyLensApp /></SafeAreaProvider>;
}

function PartyLensApp() {
  useFonts({ Cookie_400Regular });
  const [url, setUrl] = useState(`${SITE}/admin`);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [canGoBack, setCanGoBack] = useState(false);
  const [currentPath, setCurrentPath] = useState('/admin');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [avatar, setAvatar] = useState(null);
  const [preferences, setPreferences] = useState(DEFAULT_SETTINGS);
  const [siteStorageBytes, setSiteStorageBytes] = useState(null);
  const [knownEvents, setKnownEvents] = useState([]);
  const [firebaseIdToken, setFirebaseIdToken] = useState(null);
  const [devicePushToken, setDevicePushToken] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [pendingInviteUrl, setPendingInviteUrl] = useState(null);
  const scannedRef = useRef(false);
  const webViewRef = useRef(null);
  const splashPlayer = useVideoPlayer(require('./assets/partylens-intro-portrait.mp4'), player => {
    player.muted = true;
    player.loop = false;
    player.play();
  });
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const splashFinishTimer = useRef(null);
  const splashFinished = useRef(false);
  const [splashVisible, setSplashVisible] = useState(true);
  const [webReady, setWebReady] = useState(false);
  const [gallery, setGallery] = useState(null);
  const galleryIndex = useRef(0);
  const scheme = useColorScheme();
  const deviceLanguage = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('en') ? 'en' : 'fr'; }
    catch { return 'fr'; }
  })();
  const effectiveLanguage = preferences.language === 'system' ? deviceLanguage : preferences.language;
  const dark = preferences.theme === 'system' ? scheme !== 'light' : preferences.theme === 'dark';
  const colors = dark
    ? { bg: '#100b15', surface: '#1d1421', text: '#fff7fb', muted: '#d7becd', line: '#60455a' }
    : { bg: '#fffafd', surface: '#fff', text: '#301927', muted: '#68485b', line: '#dfbdcc' };
  const styles = makeStyles(colors);
  const nativeUiScript = appUiBridge(dark, effectiveLanguage);

  useEffect(() => {
    AsyncStorage.getItem(AVATAR_STORAGE_KEY).then(value => {
      if (value) setAvatar(JSON.parse(value));
    }).catch(() => {});
    AsyncStorage.getItem(SETTINGS_STORAGE_KEY).then(value => {
      if (value) {
        const saved = JSON.parse(value);
        setPreferences(current => ({ ...current, ...saved, language:saved.language === 'en' ? 'en' : 'system', notifications:{ ...current.notifications, ...(saved.notifications || {}) } }));
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner:true, shouldShowList:true, shouldPlaySound:true, shouldSetBadge:false }),
    });
    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync('partylens', {
        name: 'PartyLens', importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 250, 200, 250], lightColor: pink,
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android' || !Object.values(preferences.notifications).some(Boolean)) return;
    let active = true;
    Notifications.getDevicePushTokenAsync().then(result => {
      if (active && result?.data) setDevicePushToken(String(result.data));
    }).catch(error => console.warn('Jeton push indisponible :', error?.message || error));
    return () => { active = false; };
  }, [preferences.notifications.reminders, preferences.notifications.photos, preferences.notifications.music]);

  useEffect(() => {
    if (!firebaseIdToken || !devicePushToken) return;
    fetch(`${SITE}/api/push/register`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${firebaseIdToken}` },
      body:JSON.stringify({ token:devicePushToken, preferences:preferences.notifications }),
    }).catch(() => {});
  }, [firebaseIdToken, devicePushToken, preferences.notifications.reminders, preferences.notifications.photos, preferences.notifications.music]);

  const saveAvatar = async value => {
    setAvatar(value);
    try { await AsyncStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(value)); } catch {}
  };

  const updatePreference = async (key, value) => {
    const next = { ...preferences, [key]:value };
    setPreferences(next);
    try { await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next)); } catch {}
  };

  const updateNotificationPreference = async (key, value) => {
    if (value) {
      const existing = await Notifications.getPermissionsAsync();
      const permission = existing.granted ? existing : await Notifications.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Notifications désactivées', 'Autorise les notifications PartyLens dans les réglages Android pour activer cette préférence.');
        return;
      }
    }
    const next = { ...preferences, notifications:{ ...preferences.notifications, [key]:value } };
    setPreferences(next);
    try { await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next)); } catch {}
  };

  const chooseAvatarPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      await saveAvatar({ type:'photo', uri:result.assets[0].uri });
    }
  };

  const finishSplash = useCallback(() => {
    if (splashFinished.current) return;
    splashFinished.current = true;
    Animated.timing(splashOpacity, { toValue: 0, duration: 420, useNativeDriver: true })
      .start(({ finished }) => { if (finished) setSplashVisible(false); });
  }, [splashOpacity]);
  const armSplashFinish = useCallback(() => {
    if (splashFinishTimer.current) return;
    splashFinishTimer.current = setTimeout(finishSplash, 8700);
  }, [finishSplash]);
  useEventListener(splashPlayer, 'playToEnd', finishSplash);
  useEffect(() => {
    const fallback = setTimeout(finishSplash, 10000);
    return () => {
      clearTimeout(fallback);
      if (splashFinishTimer.current) clearTimeout(splashFinishTimer.current);
    };
  }, [finishSplash]);

  useEffect(() => {
    webViewRef.current?.injectJavaScript(`window.__partylensApplyNativeTheme?.('${dark ? 'dark' : 'light'}'); (()=>{let s=document.getElementById('partylens-native-accessibility');if(!s){s=document.createElement('style');s.id='partylens-native-accessibility';document.head.appendChild(s)}s.textContent='${preferences.largerText ? 'html{font-size:112%!important} button,input,textarea,select{font-size:1.08em!important}' : ''}${preferences.reduceMotion ? '*,:before,:after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}' : ''}';})(); true;`);
    webViewRef.current?.injectJavaScript(nativeUiScript);
  }, [dark, preferences.largerText, preferences.reduceMotion, preferences.language, nativeUiScript]);

  useEffect(() => {
    const linking = require('expo-linking');
    const openInvitation = link => {
      const id = invitation(link);
      if (id) { setUrl(eventUrl(id)); setScannerOpen(false); }
    };
    const sub = linking.addEventListener('url', ({ url: link }) => openInvitation(link));
    linking.getInitialURL().then(link => { if (link) openInvitation(link); });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      const eventId = response.notification.request.content.data?.eventId;
      if (typeof eventId === 'string' && /^[a-zA-Z0-9_-]{1,160}$/.test(eventId)) {
        setCanGoBack(true);
        setUrl(`${SITE}/admin/${eventId}/dashboard`);
      } else {
        setUrl(`${SITE}/admin`);
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const sendSpeechEvent = (name, payload = {}) => {
      webViewRef.current?.injectJavaScript(
        `window.__partylensNativeSpeechEvent?.(${JSON.stringify(name)},${JSON.stringify(payload)}); true;`
      );
    };
    const subscriptions = [
      ExpoSpeechRecognitionModule.addListener('result', event => sendSpeechEvent('result', event)),
      ExpoSpeechRecognitionModule.addListener('error', event => sendSpeechEvent('error', event)),
      ExpoSpeechRecognitionModule.addListener('start', event => sendSpeechEvent('start', event)),
      ExpoSpeechRecognitionModule.addListener('end', event => sendSpeechEvent('end', event)),
    ];
    return () => {
      subscriptions.forEach(subscription => subscription.remove());
      ExpoSpeechRecognitionModule.abort();
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (gallery) { setGallery(null); return true; }
      if (scannerOpen) { setScannerOpen(false); return true; }
      if (webViewRef.current?.canGoBack) { webViewRef.current.goBack(); return true; }
      return true;
    });
    return () => sub.remove();
  }, [gallery, scannerOpen]);

  // Let CameraView fully unmount before the WebView navigates to the scanned event.
  // Updating both in the same React render can crash some Android camera stacks.
  useEffect(() => {
    if (scannerOpen || !pendingInviteUrl) return undefined;
    const timer = setTimeout(() => {
      setCanGoBack(true);
      setUrl(pendingInviteUrl);
      setPendingInviteUrl(null);
    }, 500);
    return () => clearTimeout(timer);
  }, [scannerOpen, pendingInviteUrl]);

  const startScanner = async () => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) return;
    }
    scannedRef.current = false;
    setCameraError('');
    setScannerOpen(true);
  };

  const openScannedInvitation = data => {
    if (scannedRef.current) return;
    const id = invitation(data);
    if (!id) return;
    scannedRef.current = true;
    setScannerOpen(false);
    setPendingInviteUrl(eventUrl(id));
  };

  const goBack = () => {
    if (gallery) { setGallery(null); return; }
    if (scannerOpen) { setScannerOpen(false); return; }
    if (canGoBack && webViewRef.current?.canGoBack) {
      webViewRef.current.goBack();
      return;
    }
    // SPA routes may not update WebView's native history state on every device.
    webViewRef.current?.injectJavaScript(`if(location.pathname==='/'||location.pathname==='/index.html'){location.replace('${SITE}/admin')}else if(history.length>1){history.back()}else{location.replace('${SITE}/admin')}; true;`);
  };

  const openBottomAction = action => {
    if (action === 'scan') { startScanner(); return; }
    const scripts = {
      account: `location.assign('/admin/profil');`,
      reviews: `location.assign('/avis');`,
      create: `sessionStorage.setItem('__partylensNativeAction','create'); location.assign('/admin');`,
      logout: `sessionStorage.setItem('__partylensNativeAction','logout'); location.assign('/admin');`,
    };
    if (scripts[action]) webViewRef.current?.injectJavaScript(`${scripts[action]} true;`);
  };

  const handleWebMessage = async event => {
    let message;
    try { message = JSON.parse(event.nativeEvent.data); } catch { return; }
    if (message?.type === 'partylens-storage-usage') {
      setSiteStorageBytes(Number(message.bytes) || 0);
      return;
    }
    if (message?.type === 'partylens-events' && Array.isArray(message.events)) {
      setKnownEvents(message.events);
      return;
    }
    if (message?.type === 'partylens-auth-token') {
      if (!message.token && firebaseIdToken && devicePushToken) {
        fetch(`${SITE}/api/push/register`, {
          method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${firebaseIdToken}` },
          body:JSON.stringify({ token:devicePushToken, preferences:{ reminders:false, photos:false, music:false } }),
        }).catch(() => {});
      }
      setFirebaseIdToken(message.token || null);
      return;
    }
    if (message?.type === 'partylens-gallery-open' && Array.isArray(message.items) && message.items.length) {
      const items = message.items.filter(item => typeof item === 'string' && /^https:\/\//.test(item));
      if (!items.length) return;
      galleryIndex.current = Math.max(0, Math.min(message.index || 0, items.length - 1));
      setGallery(items);
      return;
    }
    if (message?.type === 'partylens-speech-recognition') {
      try {
        if (message.action === 'stop') {
          ExpoSpeechRecognitionModule.stop();
          return;
        }
        if (message.action === 'abort') {
          ExpoSpeechRecognitionModule.abort();
          return;
        }
        if (message.action === 'start') {
          const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
          if (!permission.granted) {
            webViewRef.current?.injectJavaScript("window.__partylensNativeSpeechEvent?.('error',{error:'not-allowed',message:'Autorisation du micro refusée'}); true;");
            return;
          }
          if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
            webViewRef.current?.injectJavaScript("window.__partylensNativeSpeechEvent?.('error',{error:'service-not-allowed',message:'Aucun service de reconnaissance vocale disponible'}); true;");
            return;
          }
          ExpoSpeechRecognitionModule.start({
            lang: message.lang || 'fr-FR',
            interimResults: message.interimResults !== false,
            continuous: message.continuous !== false,
            maxAlternatives: 1,
          });
        }
      } catch (error) {
        const detail = String(error?.message || 'Échec de la reconnaissance vocale').replace(/[\\\\'\n\r]/g, ' ');
        webViewRef.current?.injectJavaScript(`window.__partylensNativeSpeechEvent?.('error',{error:'service-not-allowed',message:${JSON.stringify(detail)}}); true;`);
      }
      return;
    }
    if (message?.type !== 'partylens-media-permission' || !message.id) return;
    let granted = true;
    if (Platform.OS === 'android') {
      const requested = [];
      if (message.audio) requested.push(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (message.video) requested.push(PermissionsAndroid.PERMISSIONS.CAMERA);
      if (requested.length) {
        const results = await PermissionsAndroid.requestMultiple(requested);
        granted = requested.every(permission => results[permission] === PermissionsAndroid.RESULTS.GRANTED);
      }
    }
    webViewRef.current?.injectJavaScript(`window.__partylensResolveMedia?.(${JSON.stringify(message.id)},${granted}); true;`);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      let oldIds = [];
      try { oldIds = JSON.parse((await AsyncStorage.getItem(REMINDER_IDS_KEY)) || '[]'); } catch {}
      await Promise.all(oldIds.map(id => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
      if (!active || !preferences.notifications.reminders || !knownEvents.length) {
        await AsyncStorage.setItem(REMINDER_IDS_KEY, '[]').catch(() => {});
        return;
      }
      const permission = await Notifications.getPermissionsAsync();
      if (!permission.granted) return;
      const now = Date.now();
      const ids = [];
      for (const item of knownEvents) {
        if (!item.date) continue;
        const eventTime = new Date(item.date).getTime();
        const reminderTime = eventTime - 24 * 60 * 60 * 1000;
        if (!Number.isFinite(reminderTime) || reminderTime <= now) continue;
        const id = await Notifications.scheduleNotificationAsync({
          content: { title: 'PartyLens · rappel', body: `Ta soirée « ${item.name} » est demain.`, data: { category: 'reminders', eventId: item.id }, sound: true },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(reminderTime), channelId: 'partylens' },
        });
        ids.push(id);
      }
      await AsyncStorage.setItem(REMINDER_IDS_KEY, JSON.stringify(ids));
    })();
    return () => { active = false; };
  }, [knownEvents, preferences.notifications.reminders]);

  const mediaPermissionBridge = `(() => {
    if (window.ReactNativeWebView && !window.__partylensNativeSpeechBridge) {
      class PartyLensSpeechRecognition {
        constructor() {
          this.lang = 'fr-FR'; this.interimResults = false; this.continuous = false;
          this.maxAlternatives = 1; this.onresult = null; this.onerror = null;
          this.onstart = null; this.onend = null; this._finalTranscript = '';
          window.__partylensSpeechRecognizer = this;
        }
        start() {
          this._finalTranscript = '';
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'partylens-speech-recognition', action: 'start', lang: this.lang || 'fr-FR', interimResults: this.interimResults, continuous: this.continuous }));
        }
        stop() { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'partylens-speech-recognition', action: 'stop' })); }
        abort() { this._finalTranscript = ''; window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'partylens-speech-recognition', action: 'abort' })); }
      }
      window.SpeechRecognition = window.webkitSpeechRecognition = PartyLensSpeechRecognition;
      window.__partylensNativeSpeechEvent = (name, payload) => {
        const recognition = window.__partylensSpeechRecognizer;
        if (!recognition) return;
        if (name === 'result') {
          const nativeResult = payload?.results?.[0];
          const text = nativeResult?.transcript?.trim();
          if (!text) return;
          if (payload.isFinal || nativeResult.isFinal) {
            recognition._finalTranscript = [recognition._finalTranscript, text].filter(Boolean).join(' ');
          }
          const transcript = payload.isFinal || nativeResult.isFinal
            ? recognition._finalTranscript
            : [recognition._finalTranscript, text].filter(Boolean).join(' ');
          const alternative = { transcript, confidence: nativeResult.confidence ?? 0 };
          const result = [alternative]; result.isFinal = !!(payload.isFinal || nativeResult.isFinal);
          result.item = index => result[index];
          const results = [result]; results.item = index => results[index];
          const speechEvent = { results, resultIndex: 0 };
          recognition.onresult?.(speechEvent);
          return;
        }
        if (name === 'error') { recognition.onerror?.({ error: payload?.error || 'unknown', message: payload?.message || '' }); return; }
        if (name === 'start') { recognition.onstart?.({}); return; }
        if (name === 'end') recognition.onend?.({});
      };
      window.__partylensNativeSpeechBridge = true;
    }
    const filterDescriptor = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'filter');
    if (filterDescriptor?.get && filterDescriptor?.set && !CanvasRenderingContext2D.prototype.__partylensFilterWrapped) {
      Object.defineProperty(CanvasRenderingContext2D.prototype, 'filter', {
        configurable: filterDescriptor.configurable,
        enumerable: filterDescriptor.enumerable,
        get: filterDescriptor.get,
        set(value) { filterDescriptor.set.call(this, String(value).replace(/brightness\\s*\\(\\s*4(?:\\.0+)?\\s*\\)/gi, 'brightness(0.95)')); }
      });
      CanvasRenderingContext2D.prototype.__partylensFilterWrapped = true;
    }
    const media = navigator.mediaDevices;
    if (!media || !media.getUserMedia || media.__partylensWrapped) return true;
    const original = media.getUserMedia.bind(media);
    let nextId = 0;
    const pending = new Map();
    window.__partylensResolveMedia = (id, granted) => {
      const item = pending.get(id); if (!item) return;
      pending.delete(id);
      if (!granted) { item.reject(new DOMException('Autorisation refusée', 'NotAllowedError')); return; }
      original(item.constraints).then(item.resolve, item.reject);
    };
    media.getUserMedia = constraints => {
      if (!window.ReactNativeWebView) return original(constraints);
      const id = String(++nextId);
      return new Promise((resolve, reject) => {
        pending.set(id, { constraints, resolve, reject });
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'partylens-media-permission', id, audio: !!constraints.audio, video: !!constraints.video }));
      });
    };
    media.__partylensWrapped = true;
    return true;
  })(); true;`;

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={colors.surface} translucent={false} />
    <View style={styles.header}>
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Retour dans PartyLens" style={styles.back}>
        <ArrowLeft size={20} color={colors.text} />
      </Pressable>
      <View style={styles.brand}>
        <Image source={require('./assets/logo-partylens.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Logo PartyLens" />
        <Text style={styles.brandName}>PartyLens</Text>
      </View>
      {currentPath === '/admin' ? <Pressable onPress={() => setSettingsOpen(true)} accessibilityRole="button" accessibilityLabel="Paramètres de l’application" style={styles.back}>
        <Settings size={20} color={colors.text} />
      </Pressable> : <View style={styles.headerRightSpacer} />}
    </View>
    <View style={scannerOpen ? styles.webHidden : styles.webContainer}>
      <WebView
        ref={webViewRef}
        source={{ uri: url }}
        originWhitelist={['https://www.partylens.fr', 'https://partylens.fr']}
        onShouldStartLoadWithRequest={request => {
          if (!internal(request.url)) return false;
          try {
            const parsed = new URL(request.url);
            if (parsed.pathname === '/' || parsed.pathname === '/index.html') {
              webViewRef.current?.injectJavaScript(`location.replace('${SITE}/admin'); true;`);
              return false;
            }
          } catch {}
          return true;
        }}
        onNavigationStateChange={nav => {
          setCanGoBack(nav.canGoBack);
          try {
            const parsed = new URL(nav.url);
            if (internal(nav.url)) setCurrentPath(parsed.pathname);
            if (internal(nav.url) && (parsed.pathname === '/' || parsed.pathname === '/index.html')) {
              webViewRef.current?.injectJavaScript(`location.replace('${SITE}/admin'); true;`);
            }
          } catch {}
        }}
        injectedJavaScriptBeforeContentLoaded={`${mediaPermissionBridge}\n${nativeUiScript}`}
        injectedJavaScript={`${mediaPermissionBridge}\n${nativeUiScript}`}
        onMessage={handleWebMessage}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsBackForwardNavigationGestures
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        startInLoadingState
        onLoadEnd={() => {
          setWebReady(true);
          // On Android the pre-load injection can run before <head> exists.
          // Re-apply the native app adaptations once the page DOM is ready.
          webViewRef.current?.injectJavaScript(`${mediaPermissionBridge}\n${nativeUiScript} true;`);
        }}
        renderLoading={() => <View style={styles.loading}><ActivityIndicator color={pink} /></View>}
      />
    </View>
    {!scannerOpen && !gallery && <View style={styles.bottomBar}>
      {/^(login|register|forgot-password|reset-password|verify-email)$/i.test(currentPath.split('/').filter(Boolean)[0] || '') ? (
        <Pressable onPress={() => openBottomAction('scan')} accessibilityRole="button" accessibilityLabel="Scanner votre QR code invité" style={styles.bottomScanSolo}>
          <QrCode size={28} color="#fff" strokeWidth={2.5} />
        </Pressable>
      ) : <>
        <Pressable onPress={() => openBottomAction('logout')} accessibilityRole="button" accessibilityLabel="Déconnexion" style={styles.bottomIconButton}>
          <LogOut size={23} color="#a2386b" strokeWidth={2.25} />
        </Pressable>
        <Pressable onPress={() => openBottomAction('account')} accessibilityRole="button" accessibilityLabel="Mon compte" style={styles.bottomIconButton}>
          <AccountAvatar avatar={avatar} />
        </Pressable>
        <Pressable onPress={() => openBottomAction('scan')} accessibilityRole="button" accessibilityLabel="Scanner votre QR code invité" style={styles.bottomScanButton}>
          <QrCode size={31} color="#fff" strokeWidth={2.5} />
        </Pressable>
        <Pressable onPress={() => openBottomAction('reviews')} accessibilityRole="button" accessibilityLabel="Avis PartyLens" style={styles.bottomIconButton}>
          <Star size={23} color="#a2386b" strokeWidth={2.25} />
        </Pressable>
        <Pressable onPress={() => openBottomAction('create')} accessibilityRole="button" accessibilityLabel="Créer une soirée" style={styles.bottomIconButton}>
          <Plus size={25} color="#a2386b" strokeWidth={2.5} />
        </Pressable>
      </>}
    </View>}
    <Modal visible={splashVisible} transparent={false} animationType="none" statusBarTranslucent={false} onRequestClose={() => {}}>
    <Animated.View pointerEvents="auto" style={[styles.splash, { opacity: splashOpacity }]}>
      <VideoView style={StyleSheet.absoluteFill} player={splashPlayer} contentFit="cover" nativeControls={false} onFirstFrameRender={armSplashFinish} accessibilityLabel="Animation de démarrage PartyLens" />
    </Animated.View>
    </Modal>
    <Modal visible={settingsOpen} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setSettingsOpen(false)}>
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={colors.surface} translucent={false} />
        <View style={styles.header}>
          <Pressable onPress={() => setSettingsOpen(false)} accessibilityRole="button" accessibilityLabel="Fermer les paramètres" style={styles.back}>
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <Text style={{ flex:1, textAlign:'center', color:colors.text, fontSize:18, fontWeight:'900' }}>Paramètres</Text>
          <View style={styles.headerRightSpacer} />
        </View>
        <ScrollView contentContainerStyle={{ padding:20, gap:16 }}>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Avatar Mon compte</Text>
            <Text style={{ color:colors.muted, fontSize:14, marginTop:8, lineHeight:20 }}>Choisis un logo de plateforme ou une photo de ton téléphone. Il remplacera l’icône Mon compte dans la barre du bas.</Text>
            {[...new Set(AVATAR_PRESETS.map(item => item.group))].map(group => <View key={group} style={{ marginTop:15 }}>
              <Text style={{ color:colors.muted, fontSize:12, fontWeight:'900', marginBottom:9 }}>{group}</Text>
              <View style={{ flexDirection:'row', flexWrap:'wrap', gap:9 }}>
                {AVATAR_PRESETS.filter(item => item.group === group).map(item => {
                  const selected = avatar?.type === 'platform' && avatar.id === item.id;
                  return <Pressable key={item.id} onPress={() => saveAvatar({ type:'platform', id:item.id })} accessibilityRole="button" accessibilityLabel={`Avatar ${item.label}${selected ? ', sélectionné' : ''}`} style={{ width:58, alignItems:'center', padding:3, borderRadius:32, borderWidth:selected ? 2 : 1, borderColor:selected ? pink : colors.line, backgroundColor:colors.bg }}>
                    <AvatarPortrait item={item} size={48} />
                  </Pressable>;
                })}
              </View>
            </View>)}
            <View style={{ flexDirection:'row', gap:10, marginTop:14 }}>
              <Pressable onPress={chooseAvatarPhoto} accessibilityRole="button" style={{ flex:1, padding:14, alignItems:'center', borderRadius:15, backgroundColor:'#a2386b' }}>
                <Text style={{ color:'#fff', fontSize:14, fontWeight:'900' }}>Choisir une photo</Text>
              </Pressable>
              {avatar && <Pressable onPress={() => saveAvatar(null)} accessibilityRole="button" style={{ padding:14, alignItems:'center', borderRadius:15, borderWidth:1, borderColor:colors.line }}>
                <Text style={{ color:colors.text, fontSize:14, fontWeight:'800' }}>Réinitialiser</Text>
              </Pressable>}
            </View>
          </View>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Apparence</Text>
            <Text style={{ color:colors.muted, fontSize:14, marginTop:8, lineHeight:20 }}>Choisis le thème de PartyLens.</Text>
            <View style={{ flexDirection:'row', gap:8, marginTop:14 }}>
              {[['light','Clair'],['dark','Sombre'],['system','Automatique']].map(([value,label]) => <Pressable key={value} onPress={() => updatePreference('theme',value)} accessibilityRole="button" accessibilityState={{ selected:preferences.theme===value }} style={{ flex:1, paddingVertical:11, alignItems:'center', borderRadius:13, borderWidth:1, borderColor:preferences.theme===value ? pink : colors.line, backgroundColor:preferences.theme===value ? `${pink}22` : colors.bg }}><Text style={{ color:colors.text, fontSize:12, fontWeight:'800' }}>{label}</Text></Pressable>)}
            </View>
          </View>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Notifications</Text>
            <Text style={{ color:colors.muted, fontSize:14, marginTop:8, lineHeight:20 }}>Le rappel 24 h avant est programmé sur ce téléphone. Les nouvelles photos et demandes musicales peuvent être signalées même lorsque l’application est fermée, après activation des notifications et connexion au compte PartyLens.</Text>
            {[["reminders","Rappel avant l’événement"],["photos","Nouvelles photos"],["music","Demandes musicales"]].map(([key,label])=><SettingSwitch key={key} label={label} value={preferences.notifications[key]} onValueChange={value=>updateNotificationPreference(key,value)} colors={colors} />)}
          </View>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Accessibilité</Text>
            <SettingSwitch label="Texte plus grand" value={preferences.largerText} onValueChange={value => updatePreference('largerText',value)} colors={colors} />
            <SettingSwitch label="Réduire les animations" value={preferences.reduceMotion} onValueChange={value => updatePreference('reduceMotion',value)} colors={colors} />
          </View>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Langue</Text>
            <Text style={{ color:colors.muted, fontSize:14, marginTop:8, lineHeight:20 }}>Par défaut, PartyLens suit la langue du téléphone.</Text>
            <View style={{ flexDirection:'row', gap:9, marginTop:13 }}>
              {[['system','Auto'],['fr','Français'],['en','English']].map(([value,label])=><Pressable key={value} onPress={()=>updatePreference('language',value)} accessibilityRole="button" accessibilityState={{ selected:preferences.language===value }} style={{ flex:1, padding:12, alignItems:'center', borderRadius:13, borderWidth:1, borderColor:preferences.language===value?pink:colors.line, backgroundColor:preferences.language===value?`${pink}22`:colors.bg }}><Text style={{ color:colors.text, fontSize:13, fontWeight:'800' }}>{label}</Text></Pressable>)}
            </View>
          </View>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Stockage</Text>
            <Text style={{ color:colors.muted, fontSize:13, marginTop:7, lineHeight:19 }}>Données locales du site : {siteStorageBytes == null ? 'non mesurées' : `${(siteStorageBytes / 1024).toFixed(1)} Ko`}</Text>
            <View style={{ flexDirection:'row', gap:9, marginTop:13 }}>
              <Pressable onPress={() => webViewRef.current?.injectJavaScript(`(()=>{let bytes=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);bytes+=(k.length+localStorage.getItem(k).length)*2}}catch{}window.ReactNativeWebView?.postMessage(JSON.stringify({type:'partylens-storage-usage',bytes}));})();true;`)} accessibilityRole="button" style={{ flex:1, padding:13, alignItems:'center', borderRadius:14, borderWidth:1, borderColor:colors.line }}><Text style={{ color:colors.text, fontSize:13, fontWeight:'800' }}>Voir l’espace utilisé</Text></Pressable>
              <Pressable onPress={() => { webViewRef.current?.injectJavaScript(`try{caches?.keys().then(keys=>keys.forEach(key=>caches.delete(key)))}catch{}true;`); webViewRef.current?.clearCache(true); webViewRef.current?.clearFormData(); Alert.alert('Cache vidé','Le cache temporaire des pages PartyLens a été supprimé.'); }} accessibilityRole="button" style={{ flex:1, padding:13, alignItems:'center', borderRadius:14, backgroundColor:'#a2386b' }}><Text style={{ color:'#fff', fontSize:13, fontWeight:'900' }}>Vider le cache</Text></Pressable>
            </View>
          </View>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Aide et assistance</Text>
            <Text style={{ color:colors.muted, fontSize:13, marginTop:7 }}>PartyLens Android · version 1.0.0</Text>
            <View style={{ flexDirection:'row', gap:9, marginTop:13 }}>
              <Pressable onPress={() => setTutorialOpen(true)} accessibilityRole="button" style={{ flex:1, padding:12, alignItems:'center', borderRadius:14, borderWidth:1, borderColor:colors.line }}><Text style={{ color:colors.text, fontSize:13, fontWeight:'800' }}>Tutoriel vidéo</Text></Pressable>
              <Pressable onPress={() => Linking.openURL('mailto:contact@partylens.fr?subject=Signalement%20PartyLens%20Android')} accessibilityRole="button" style={{ flex:1, padding:12, alignItems:'center', borderRadius:14, backgroundColor:'#a2386b' }}><Text style={{ color:'#fff', fontSize:13, fontWeight:'900' }}>Signaler un problème</Text></Pressable>
            </View>
            <Pressable onPress={() => Linking.openURL(`${SITE}/contact`)} accessibilityRole="button" style={{ marginTop:9, padding:12, alignItems:'center', borderRadius:14, borderWidth:1, borderColor:colors.line }}><Text style={{ color:colors.text, fontSize:13, fontWeight:'800' }}>Contacter PartyLens</Text></Pressable>
          </View>
          <View style={{ padding:20, borderRadius:22, backgroundColor:colors.surface, borderWidth:1, borderColor:colors.line }}>
            <Text style={{ color:colors.text, fontSize:17, fontWeight:'900' }}>Autorisations</Text>
            <Text style={{ color:colors.muted, fontSize:14, marginTop:8, lineHeight:20 }}>Gère les autorisations de la caméra et du microphone dans les réglages Android.</Text>
            <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button" style={{ marginTop:16, padding:14, alignItems:'center', borderRadius:15, backgroundColor:'#a2386b' }}>
              <Text style={{ color:'#fff', fontSize:14, fontWeight:'900' }}>Ouvrir les réglages du téléphone</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
    <TutorialVideo visible={tutorialOpen} onClose={() => setTutorialOpen(false)} colors={colors} />
    {scannerOpen && <View style={styles.scanner}>
      <View style={styles.scannerHeader}>
        <View style={styles.scannerHeading}><Text style={styles.scannerTitle}>Scanner votre QR code invité</Text><Text style={styles.scannerHint}>Centrez le code de votre invitation dans le cadre.</Text></View>
        <Pressable onPress={() => setScannerOpen(false)} accessibilityRole="button" accessibilityLabel="Fermer le scanner" style={styles.closeButton}><X color={colors.text} /></Pressable>
      </View>
      <View style={styles.cameraShell}>
        <CameraView style={styles.camera} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => openScannedInvitation(data)} onMountError={({ message }) => setCameraError(message || 'La caméra ne démarre pas. Vérifiez son autorisation.')} />
        {!cameraError && <View pointerEvents="none" style={styles.scanGuideWrap}>
          <Text style={styles.scanGuideLabel}>PLACEZ LE QR CODE ICI</Text>
          <View style={styles.scanGuide}>{['tl','tr','bl','br'].map(pos => <View key={pos} style={[styles.corner, styles[pos]]} />)}</View>
          <Text style={styles.scanGuideFoot}>La lecture démarre automatiquement</Text>
        </View>}
        {!!cameraError && <View style={styles.cameraError}><QrCode size={34} color={pink} /><Text style={styles.cameraErrorText}>Scanner indisponible</Text><Text style={styles.scannerHint}>{cameraError}</Text></View>}
      </View>
    </View>}
    {gallery?.length > 0 && <GalleryViewer items={gallery} initialIndex={galleryIndex.current} onClose={() => setGallery(null)} colors={colors} styles={styles} />}
  </SafeAreaView>;
}

const TUTORIAL_VIDEO = require('./assets/tutorial-complet.mp4');

function TutorialVideo({ visible, onClose, colors }) {
  const [playing, setPlaying] = useState(false);
  const player = useVideoPlayer(TUTORIAL_VIDEO, current => {
    current.loop = false;
    current.muted = true;
  });
  useEffect(() => {
    if (!visible) { player.pause(); setPlaying(false); return undefined; }
    player.currentTime = 0;
    setPlaying(true);
    player.play();
    return () => player.pause();
  }, [visible, player]);
  useEffect(() => {
    const subscription = player.addListener('playToEnd', () => setPlaying(false));
    return () => subscription.remove();
  }, [player]);
  const togglePlayback = () => {
    if (playing) { player.pause(); setPlaying(false); return; }
    if (player.duration > 0 && player.currentTime >= player.duration - 0.2) player.currentTime = 0;
    player.play(); setPlaying(true);
  };
  return <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
    <SafeAreaView style={{ flex:1, minHeight:0, backgroundColor:'#120b16' }}>
      <View style={{ flexDirection:'row', alignItems:'center', paddingHorizontal:20, paddingTop:10, gap:12 }}>
        <Text style={{ flex:1, color:'#fff', fontSize:17, fontWeight:'900' }}>Tutoriel vidéo PartyLens</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer le tutoriel" style={{ width:42,height:42,borderRadius:21,alignItems:'center',justifyContent:'center',backgroundColor:'#2b1d30' }}><X size={21} color="#fff" /></Pressable>
      </View>
      <View style={{ flex:1,minHeight:0,marginHorizontal:12,marginTop:8,backgroundColor:'#09060b',borderRadius:18,overflow:'hidden',alignItems:'center',justifyContent:'center' }}>
        <VideoView style={{ width:'100%',height:'100%' }} player={player} nativeControls={false} contentFit="contain" accessibilityLabel="Tutoriel vidéo PartyLens avec démonstrations filmées dans l’application" />
      </View>
      <View style={{ flexDirection:'row', alignItems:'center', justifyContent:'center', paddingVertical:8 }}>
        <Pressable onPress={togglePlayback} accessibilityRole="button" accessibilityLabel={playing ? 'Mettre en pause' : 'Lire la vidéo'} style={{ width:64,height:64,borderRadius:32,alignItems:'center',justifyContent:'center',backgroundColor:'#e783aa' }}>
          <Text style={{ color:'#301927', fontSize:23, fontWeight:'900' }}>{playing ? 'Ⅱ' : '▶'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  </Modal>;
}

function SettingSwitch({ label, value, onValueChange, colors }) {
  return <View style={{ minHeight:48, flexDirection:'row', alignItems:'center', justifyContent:'space-between', gap:12, borderBottomWidth:1, borderBottomColor:colors.line }}>
    <Text style={{ flex:1, color:colors.text, fontSize:14, fontWeight:'700' }}>{label}</Text>
    <Switch value={!!value} onValueChange={onValueChange} trackColor={{ false:colors.line, true:'#d8799e' }} thumbColor={value ? '#a2386b' : '#f5f5f5'} />
  </View>;
}

function AvatarPortrait({ item, size = 40 }) {
  if (!item) return null;
  const sheet = AVATAR_SHEETS[item.sheet];
  if (!sheet) return null;
  const scale = size / item.w;
  return <View style={{ width:size, height:size, borderRadius:size / 2, overflow:'hidden', backgroundColor:'#202330' }}>
    <Image source={sheet.source} resizeMode="stretch" style={{ position:'absolute', width:sheet.width * scale, height:sheet.height * scale, left:-item.x * scale, top:-item.y * scale }} />
  </View>;
}

function AccountAvatar({ avatar }) {
  if (avatar?.type === 'photo' && avatar.uri) {
    return <Image source={{ uri:avatar.uri }} style={{ width:32, height:32, borderRadius:16, borderWidth:2, borderColor:'#a2386b' }} />;
  }
  if (avatar?.type === 'platform') {
    const item = AVATAR_PRESETS.find(candidate => candidate.id === avatar.id);
    if (item) return <AvatarPortrait item={item} size={32} />;
  }
  return <UserRound size={23} color="#a2386b" strokeWidth={2.25} />;
}

function GalleryViewer({ items, initialIndex, onClose, colors, styles }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(initialIndex);
  const listRef = useRef(null);
  const indexRef = useRef(initialIndex);
  useEffect(() => {
    requestAnimationFrame(() => listRef.current?.scrollToIndex({ index:initialIndex, animated:false }));
  }, [initialIndex, width]);
  const step = delta => {
    const next = (indexRef.current + delta + items.length) % items.length;
    listRef.current?.scrollToIndex({ index:next, animated:true });
  };
  const onScrollEnd = event => {
    const next = Math.max(0, Math.min(items.length - 1, Math.round(event.nativeEvent.contentOffset.x / width)));
    indexRef.current = next;
    setIndex(next);
  };
  return <View style={styles.galleryViewer}>
    <Pressable onPress={onClose} style={styles.galleryClose} accessibilityLabel="Fermer la photo"><X color="white" size={26} /></Pressable>
    {items.length > 1 && <Pressable onPress={() => step(-1)} style={[styles.galleryArrow, { left:12 }]} accessibilityLabel="Photo précédente"><ArrowLeft color="white" size={25} /></Pressable>}
    <FlatList ref={listRef} data={items} horizontal pagingEnabled initialScrollIndex={initialIndex} getItemLayout={(_data, itemIndex) => ({ length:width, offset:width * itemIndex, index:itemIndex })} keyExtractor={(item, itemIndex) => `${itemIndex}:${item}`} renderItem={({ item }) => <View style={{ width, height:'100%', alignItems:'center', justifyContent:'center' }}><Image source={{ uri:item }} style={styles.galleryImage} resizeMode="contain" /></View>} onMomentumScrollEnd={onScrollEnd} showsHorizontalScrollIndicator={false} decelerationRate="fast" windowSize={3} initialNumToRender={2} maxToRenderPerBatch={3} removeClippedSubviews style={{ width:'100%', height:'100%' }} />
    {items.length > 1 && <Pressable onPress={() => step(1)} style={[styles.galleryArrow, { right:12 }]} accessibilityLabel="Photo suivante"><ArrowLeft color="white" size={25} style={{transform:[{rotate:'180deg'}]}} /></Pressable>}
    <View pointerEvents="none" style={[styles.galleryCount, { backgroundColor:colors.surface }]}><Text style={{color:colors.text,fontWeight:'800'}}>{index + 1} / {items.length}</Text></View>
  </View>;
}

function makeStyles(c) {
  return StyleSheet.create({
    safe:{flex:1,backgroundColor:c.bg},
    header:{height:58,paddingHorizontal:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:c.surface,borderBottomWidth:1,borderBottomColor:c.line},
    back:{width:42,height:42,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:c.bg},backDisabled:{opacity:0.45},
    brand:{minWidth:0,flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},logo:{width:46,height:46},brandName:{fontFamily:'Cookie_400Regular',fontSize:34,color:'#c75280'},
    headerRightSpacer:{width:42,height:42},
    bottomBar:{height:76,flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingHorizontal:9,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#ead1dc',elevation:14,shadowColor:'#4b1732',shadowOpacity:0.11,shadowRadius:8,shadowOffset:{width:0,height:-3}},
    bottomIconButton:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'#fff6fa',borderWidth:1,borderColor:'#efcfdd'},
    bottomScanButton:{width:62,height:62,borderRadius:31,alignItems:'center',justifyContent:'center',backgroundColor:'#a2386b',borderWidth:4,borderColor:'#fff',elevation:6,shadowColor:'#6e244a',shadowOpacity:0.2,shadowRadius:5,shadowOffset:{width:0,height:2}},
    bottomScanSolo:{width:62,height:62,borderRadius:31,alignItems:'center',justifyContent:'center',backgroundColor:'#a2386b',elevation:5},
    webContainer:{flex:1},webHidden:{display:'none'},loading:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',backgroundColor:c.bg},
    splash:{flex:1,zIndex:100,elevation:1000,backgroundColor:'#ffffff'},
    scanner:{...StyleSheet.absoluteFillObject,zIndex:10,padding:18,paddingTop:24,backgroundColor:c.bg},scannerHeader:{minHeight:76,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:18},scannerHeading:{flex:1},scannerTitle:{fontSize:21,fontWeight:'900',color:c.text},scannerHint:{fontSize:13,color:c.muted,marginTop:6,lineHeight:19},closeButton:{width:42,height:42,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:c.surface,borderWidth:1,borderColor:c.line},cameraShell:{flex:1,minHeight:260,maxHeight:680,borderRadius:24,overflow:'hidden',backgroundColor:'#100b15',borderWidth:1,borderColor:c.line},camera:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},scanGuideWrap:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center'},scanGuideLabel:{position:'absolute',top:'18%',color:'#fff',fontSize:13,fontWeight:'900',letterSpacing:1,backgroundColor:'#160d19bb',paddingHorizontal:16,paddingVertical:9,borderRadius:20,overflow:'hidden'},scanGuide:{width:260,height:260,position:'relative'},corner:{position:'absolute',width:42,height:42,borderColor:'#fff',borderWidth:5},tl:{top:0,left:0,borderRightWidth:0,borderBottomWidth:0,borderTopLeftRadius:14},tr:{top:0,right:0,borderLeftWidth:0,borderBottomWidth:0,borderTopRightRadius:14},bl:{bottom:0,left:0,borderRightWidth:0,borderTopWidth:0,borderBottomLeftRadius:14},br:{bottom:0,right:0,borderLeftWidth:0,borderTopWidth:0,borderBottomRightRadius:14},scanGuideFoot:{position:'absolute',bottom:'14%',color:'#fff',fontSize:12,fontWeight:'700',backgroundColor:'#160d19bb',paddingHorizontal:15,paddingVertical:9,borderRadius:18,overflow:'hidden'},cameraError:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',padding:28,backgroundColor:c.surface,gap:12},cameraErrorText:{fontSize:18,fontWeight:'900',color:c.text},galleryViewer:{...StyleSheet.absoluteFillObject,zIndex:30,backgroundColor:'#08050a',alignItems:'center',justifyContent:'center'},galleryImage:{width:'100%',height:'100%'},galleryClose:{position:'absolute',right:14,top:14,zIndex:2,width:46,height:46,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'#3a2638'},galleryArrow:{position:'absolute',top:'47%',zIndex:2,width:46,height:46,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'#3a2638'},galleryCount:{position:'absolute',bottom:18,zIndex:2,borderRadius:20,paddingHorizontal:14,paddingVertical:9}
  });
}
