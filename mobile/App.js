import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, PermissionsAndroid, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { WebView } from 'react-native-webview';
import { ArrowLeft, QrCode, X } from 'lucide-react-native';
import { useFonts, Cookie_400Regular } from '@expo-google-fonts/cookie';
import { SITE, eventUrl, internal, invitation } from './src/links';

const pink = '#d8799e';

export default function App() {
  useFonts({ Cookie_400Regular });
  const [url, setUrl] = useState(SITE);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [canGoBack, setCanGoBack] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [pendingInviteUrl, setPendingInviteUrl] = useState(null);
  const scannedRef = useRef(false);
  const webViewRef = useRef(null);
  const scheme = useColorScheme();
  const dark = scheme !== 'light';
  const colors = dark
    ? { bg: '#100b15', surface: '#1d1421', text: '#fff7fb', muted: '#d7becd', line: '#60455a' }
    : { bg: '#fffafd', surface: '#fff', text: '#301927', muted: '#68485b', line: '#dfbdcc' };
  const styles = makeStyles(colors);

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
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (scannerOpen) { setScannerOpen(false); return true; }
      if (webViewRef.current?.canGoBack) { webViewRef.current.goBack(); return true; }
      return true;
    });
    return () => sub.remove();
  }, [scannerOpen]);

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
    if (scannerOpen) { setScannerOpen(false); return; }
    if (canGoBack && webViewRef.current?.canGoBack) {
      webViewRef.current.goBack();
      return;
    }
    // SPA routes may not update WebView's native history state on every device.
    webViewRef.current?.injectJavaScript("if(history.length > 1){history.back()}else{location.href='https://www.partylens.fr'}; true;");
  };

  const handleWebMessage = async event => {
    let message;
    try { message = JSON.parse(event.nativeEvent.data); } catch { return; }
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

  const mediaPermissionBridge = `(() => {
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
    if (HTMLCanvasElement.prototype.toBlob && !HTMLCanvasElement.prototype.__partylensToBlobWrapped) {
      const originalToBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function(callback, type, quality) {
        return originalToBlob.call(this, callback, type || 'image/jpeg', typeof quality === 'number' ? quality : 0.84);
      };
      HTMLCanvasElement.prototype.__partylensToBlobWrapped = true;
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
    <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={colors.surface} />
    <View style={styles.header}>
      <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Retour dans PartyLens" style={styles.back}>
        <ArrowLeft size={20} color={colors.text} />
      </Pressable>
      <View style={styles.brand}>
        <Image source={require('./assets/logo-partylens.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Logo PartyLens" />
        <Text style={styles.brandName}>PartyLens</Text>
      </View>
      <Pressable onPress={startScanner} accessibilityRole="button" accessibilityLabel="Scanner le QR code de l’invitation d’un invité" style={styles.scanButton}>
        <QrCode size={18} color="#311225" />
        <Text style={styles.scanButtonText}>Scanner QR invité</Text>
      </Pressable>
    </View>
    <View style={scannerOpen ? styles.webHidden : styles.webContainer}>
      <WebView
        ref={webViewRef}
        source={{ uri: url }}
        originWhitelist={['https://www.partylens.fr', 'https://partylens.fr']}
        onShouldStartLoadWithRequest={request => internal(request.url)}
        onNavigationStateChange={nav => setCanGoBack(nav.canGoBack)}
        injectedJavaScriptBeforeContentLoaded={mediaPermissionBridge}
        injectedJavaScript={mediaPermissionBridge}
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
        renderLoading={() => <View style={styles.loading}><ActivityIndicator color={pink} /></View>}
      />
    </View>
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
  </SafeAreaView>;
}

function makeStyles(c) {
  return StyleSheet.create({
    safe:{flex:1,backgroundColor:c.bg},
    header:{height:64,paddingHorizontal:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:c.surface,borderBottomWidth:1,borderBottomColor:c.line},
    back:{width:42,height:42,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:c.bg},backDisabled:{opacity:0.45},
    brand:{minWidth:0,flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},logo:{width:46,height:46},brandName:{fontFamily:'Cookie_400Regular',fontSize:34,color:'#c75280'},
    scanButton:{height:42,paddingHorizontal:14,borderRadius:14,backgroundColor:'#f0a0c0',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},scanButtonText:{color:'#311225',fontWeight:'900',fontSize:13},
    webContainer:{flex:1},webHidden:{display:'none'},loading:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',backgroundColor:c.bg},
    scanner:{...StyleSheet.absoluteFillObject,zIndex:10,padding:18,paddingTop:24,backgroundColor:c.bg},scannerHeader:{minHeight:76,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:18},scannerHeading:{flex:1},scannerTitle:{fontSize:21,fontWeight:'900',color:c.text},scannerHint:{fontSize:13,color:c.muted,marginTop:6,lineHeight:19},closeButton:{width:42,height:42,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:c.surface,borderWidth:1,borderColor:c.line},cameraShell:{flex:1,minHeight:260,maxHeight:680,borderRadius:24,overflow:'hidden',backgroundColor:'#100b15',borderWidth:1,borderColor:c.line},camera:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},scanGuideWrap:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center'},scanGuideLabel:{position:'absolute',top:'18%',color:'#fff',fontSize:13,fontWeight:'900',letterSpacing:1,backgroundColor:'#160d19bb',paddingHorizontal:16,paddingVertical:9,borderRadius:20,overflow:'hidden'},scanGuide:{width:260,height:260,position:'relative'},corner:{position:'absolute',width:42,height:42,borderColor:'#fff',borderWidth:5},tl:{top:0,left:0,borderRightWidth:0,borderBottomWidth:0,borderTopLeftRadius:14},tr:{top:0,right:0,borderLeftWidth:0,borderBottomWidth:0,borderTopRightRadius:14},bl:{bottom:0,left:0,borderRightWidth:0,borderTopWidth:0,borderBottomLeftRadius:14},br:{bottom:0,right:0,borderLeftWidth:0,borderTopWidth:0,borderBottomRightRadius:14},scanGuideFoot:{position:'absolute',bottom:'14%',color:'#fff',fontSize:12,fontWeight:'700',backgroundColor:'#160d19bb',paddingHorizontal:15,paddingVertical:9,borderRadius:18,overflow:'hidden'},cameraError:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',padding:28,backgroundColor:c.surface,gap:12},cameraErrorText:{fontSize:18,fontWeight:'900',color:c.text}
  });
}
