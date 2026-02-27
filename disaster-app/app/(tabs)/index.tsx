  import React, { useState, useEffect, useRef } from 'react';
  import { 
    StyleSheet, Text, View, TouchableOpacity, Alert, Image, ActivityIndicator,
    Animated, Dimensions, SafeAreaView, StatusBar 
  } from 'react-native';
  import * as Location from 'expo-location';
  import * as ImagePicker from 'expo-image-picker';
  import * as SMS from 'expo-sms';
  import { io } from 'socket.io-client';
  import { Audio } from 'expo-av';

  // ⚠️ IMPORTANT: Change this to your computer's actual Wi-Fi IP Address
  const SERVER_URL = 'https://tech-titans-api-x86h.onrender.com/api/incidents';

  const socket = io('https://tech-titans-api-x86h.onrender.com');
  

  const { width } = Dimensions.get('window');

  // --- THEME COLORS ---
  const COLORS = {
    bg: '#0D1117',            
    surface: '#161B22',       
    surfaceVariant: '#21262D',
    border: '#30363D',
    panicRed: '#FF1744',
    safeGreen: '#00E676',
    warningAmber: '#FFD740',
    textMain: '#FFFFFF',
    textSub: '#8B949E'
  };

  interface LocationCoords {
    lat: number;
    lng: number;
  }

  const SEVERITIES = [
    { id: 'FIRE', emoji: '🔥', color: COLORS.panicRed },
    { id: 'MEDICAL', emoji: '🏥', color: COLORS.warningAmber },
    { id: 'CRIME', emoji: '🚔', color: '#3b82f6' },
    { id: 'ACCIDENT', emoji: '💥', color: '#FF9800' },
  ];

  export default function App() {
    const [category, setCategory] = useState<string>('Fire');
    const [location, setLocation] = useState<LocationCoords | null>(null);
    const [image, setImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [status, setStatus] = useState<string>('SYSTEM SECURE');
    const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
    const pulseAnim = useRef(new Animated.Value(1)).current;

    // 1. Initial Setup: Pulse Animation & GPS Lock
    // 1. Initial Setup: Pulse Animation, GPS Lock & Socket Listener

    
    useEffect(() => {
      // Start pulsing aura
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.06, duration: 1200, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
        ])
      ).start();

      // Get GPS Permissions
      (async () => {
        setStatus('LOCATING SATELLITES...');
        let { status: locStatus } = await Location.requestForegroundPermissionsAsync();
        if (locStatus !== 'granted') {
          Alert.alert('Permission Denied', 'We need your location to send emergency help.');
          setStatus('GPS FAILED');
          return;
        }
        let currentLocation = await Location.getCurrentPositionAsync({});
        setLocation({
          lat: currentLocation.coords.latitude,
          lng: currentLocation.coords.longitude,
        });
        setStatus('SYSTEM SECURE - GPS LOCKED');
      })();

      // 👇 3. ADD THE SOCKET LISTENER HERE 👇
      socket.on('help_on_the_way', () => {
        setStatus('🟢 HELP IS ON THE WAY - ETA UNKNOWN');
      });

      // 👇 4. CLEANUP THE LISTENER 👇
      return () => {
        socket.off('help_on_the_way');
      };
    }, []);

    // 2. Camera Logic
    const takePhoto = async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera access is required to take photos.');
        return;
      }

      let result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled) {
        setImage(result.assets[0]);
      }
    };


    // --- TACTICAL WIRETAP LOGIC ---
  const recordAudio = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') return Alert.alert('Mic Permission Denied');

      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      
      setStatus('🎙️ RECORDING AMBIENT AUDIO (5s)...');
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);

      // Auto-stop after 5 seconds
      setTimeout(async () => {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        setRecording(null);
        
        // Convert to Base64
        if (uri) {
          const response = await fetch(uri);
          const blob = await response.blob();
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = () => {
            const base64data = (reader.result as string).split(',')[1];
            setAudioBase64(base64data);
            setStatus('SYSTEM SECURE - AUDIO INTEL ACQUIRED');
          };
        }
      }, 5000);
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  };

    // 3. Main Network Logic
    const sendAlert = async () => {
      if (!location) {
        Alert.alert('Hold on', 'Still fetching your exact GPS location...');
        return;
      }

      setLoading(true);
      setStatus('BROADCASTING TO HQ...');

      const payload = {
        type: category,
        lat: location.lat,
        lng: location.lng,
        imageBase64: image ? image.base64 : null,
      };

      try {
        const response = await fetch(SERVER_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          Alert.alert('SUCCESS', 'Emergency services have been notified!');
          setStatus('ALERT DISPATCHED');
        } else {
          throw new Error('Server Error');
        }
      } catch (error) {
        console.log('Internet failed. Starting SMS backup...');
        setStatus('NETWORK FAILED - USING SMS');
        triggerOfflineFallback();
      } finally {
        setLoading(false);
        setTimeout(() => setStatus('SYSTEM SECURE - GPS LOCKED'), 5000);
      }
    };

    // 4. Offline Fallback Logic
    const triggerOfflineFallback = async () => {
      const isAvailable = await SMS.isAvailableAsync();
      if (isAvailable && location) {
        const message = `EMERGENCY: ${category} at Lat: ${location.lat.toFixed(4)}, Lng: ${location.lng.toFixed(4)}. Need immediate help!`;
        
        const { result } = await SMS.sendSMSAsync(['112'], message);
        
        if (result === 'sent') {
          Alert.alert('Offline Mode', 'Emergency request sent via SMS!');
        }
      } else {
        Alert.alert('Critical Error', 'No internet and SMS is unavailable on this device.');
      }
    };

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

        {/* BACKGROUND ORBS */}
        <View style={[styles.orb, styles.orbRed]} />
        <View style={[styles.orb, styles.orbAmber]} />

        {/* HEADER */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>AUTHORITY TERMINAL</Text>
          <Text style={[
            styles.statusText, 
            { color: status.includes('SECURE') || status.includes('DISPATCHED') ? COLORS.safeGreen : COLORS.warningAmber }
          ]}>
            ● {status}
          </Text>
        </View>

        {/* SEVERITY SELECTION */}
        <View style={styles.severitySection}>
          <Text style={styles.sectionLabel}>INCIDENT TYPE</Text>
          <View style={styles.severityRow}>
            {SEVERITIES.map((sev) => (
              <TouchableOpacity 
                key={sev.id}
                activeOpacity={0.7}
                onPress={() => setCategory(sev.id)}
                style={[
                  styles.severityCard, 
                  category === sev.id && { 
                    borderColor: sev.color, 
                    backgroundColor: COLORS.surfaceVariant,
                    // --- NEW GLOW EFFECT ---
                    shadowColor: sev.color,
                    shadowOffset: { width: 0, height: 0 },
                    shadowOpacity: 0.8,
                    shadowRadius: 12,
                    elevation: 8, // Adds glow on Android
                  }
                ]}
              >
                <Text style={styles.emoji}>{sev.emoji}</Text>
                <Text style={[
                  styles.severityText, 
                  category === sev.id && { color: sev.color, fontWeight: '900', letterSpacing: 1 }
                ]}>
                  {sev.id}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* CAMERA ATTACHMENT */}
        {/* CAMERA ATTACHMENT */}
        <View style={styles.mediaSection}>
          <TouchableOpacity style={styles.cameraBtn} onPress={takePhoto} activeOpacity={0.7}>
            <Text style={styles.cameraBtnText}>
              {image ? '[ ✔ ] INTEL SECURED - TAP TO UPDATE' : 'CAPTURE VISUAL INTEL'}
            </Text>
          </TouchableOpacity>
          {image && (
            <Image source={{ uri: image.uri }} style={styles.previewImage} />
          )}
        </View>

        {/* MAIN PANIC BUTTON */}
        {/* MAIN PANIC BUTTON */}
        <View style={styles.panicContainer}>
          {/* The outer aura is now a static design element */}
          <View style={styles.panicAura} />
          
          {/* The main button now breathes and glows */}
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity 
              activeOpacity={0.8} 
              onPress={sendAlert}
              disabled={loading}
              style={styles.panicButton}
            >
              {loading ? (
                <ActivityIndicator size="large" color={COLORS.textMain} />
              ) : (
                <>
                  <Text style={styles.panicIcon}>🚨</Text>
                  <Text style={styles.panicText}>SOS</Text>
                </>
              )}
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* PERMISSION GATE */}
        <View style={styles.permissionGate}>
          <Text style={styles.gateTitle}>ACTIVE PROTOCOLS</Text>
          <View style={styles.gateRow}>
            <Text style={styles.gateIcon}>📍</Text>
            <Text style={styles.gateDesc}>
              {location ? `GPS Locked: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}` : 'Acquiring GPS Signal...'}
            </Text>
          </View>
          <View style={styles.gateRow}>
            <Text style={styles.gateIcon}>📡</Text>
            <Text style={styles.gateDesc}>Auto-SMS Fallback is STANDBY.</Text>
          </View>
        </View>

        {/* FOOTER */}
        <Text style={styles.footerText}>MADE WITH ❤️ BY TECH_TITANS</Text>

      </SafeAreaView>
    );
  }

  // --- STYLES ---
  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.bg },
    orb: { position: 'absolute', width: 250, height: 250, borderRadius: 125, opacity: 0.15 },
    orbRed: { top: -50, left: -50, backgroundColor: COLORS.panicRed },
    orbAmber: { bottom: -50, right: -50, backgroundColor: COLORS.warningAmber },
    header: { padding: 24, marginTop: 10, alignItems: 'center' },
    headerTitle: { color: COLORS.textMain, fontSize: 22, fontWeight: '900', letterSpacing: 4 },
    statusText: { marginTop: 8, fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5, textTransform: 'uppercase' },
    
    severitySection: { paddingHorizontal: 20, marginTop: 10 },
    sectionLabel: { color: COLORS.textSub, fontSize: 12, fontWeight: '700', letterSpacing: 2, marginBottom: 12, marginLeft: 4 },
    severityRow: { flexDirection: 'row', justifyContent: 'space-between' },
    severityCard: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 16, paddingVertical: 14, alignItems: 'center', width: (width - 60) / 4 },
    emoji: { fontSize: 20, marginBottom: 6 },
    severityText: { color: COLORS.textSub, fontSize: 11, fontWeight: '600' },
    
    mediaSection: { paddingHorizontal: 20, marginTop: 24, alignItems: 'center', width: '100%' },
    cameraBtn: { backgroundColor: 'rgba(33, 38, 45, 0.4)', borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.textSub, paddingVertical: 16, borderRadius: 12, width: '100%', alignItems: 'center' },
    cameraBtnText: { color: COLORS.textSub, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
    previewImage: { width: '100%', height: 110, borderRadius: 8, marginTop: 12, borderWidth: 2, borderColor: COLORS.border, opacity: 0.85 },

    panicContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
    panicAura: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255, 23, 68, 0.2)', borderWidth: 1, borderColor: 'rgba(255, 23, 68, 0.5)' },
    panicButton: { width: 180, height: 180, borderRadius: 90, backgroundColor: COLORS.panicRed, justifyContent: 'center', alignItems: 'center', shadowColor: COLORS.panicRed, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.6, shadowRadius: 20, elevation: 15, borderWidth: 4, borderColor: '#FF5252' },
    panicIcon: { fontSize: 45, marginBottom: -5 },
    panicText: { color: COLORS.textMain, fontSize: 28, fontWeight: '900', letterSpacing: 4 },
    
    permissionGate: { marginHorizontal: 16, marginTop: 'auto', marginBottom: 16, padding: 12, backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 16 },
    gateTitle: { color: COLORS.textSub, fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginBottom: 8 },
    gateRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
    gateIcon: { fontSize: 14, marginRight: 8 },
    gateDesc: { color: COLORS.textMain, fontSize: 10, opacity: 0.7, flex: 1 },
    footerText: { textAlign: 'center', color: COLORS.textSub, fontSize: 9, fontWeight: 'bold', letterSpacing: 2, opacity: 0.5, marginBottom: 12 },
  });

























  // import React, { useState, useEffect } from 'react';
  // // Added ActivityIndicator for a loading spinner
  // import { StyleSheet, Text, View, TouchableOpacity, Alert, Image, ActivityIndicator } from 'react-native';
  // import * as Location from 'expo-location';
  // import * as ImagePicker from 'expo-image-picker';
  // // 1. We import the SMS tool
  // import * as SMS from 'expo-sms';

  // interface Location {
  //   lat: number;
  //   lng: number;
  // }

  // export default function App() {
  //   const [category, setCategory] = useState('Fire');
  //   const [location, setLocation] = useState<Location | null>(null);
  //   const [image, setImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
    
  //   // 2. State to track if we are currently sending data
  //   const [loading, setLoading] = useState(false);
    
  //   const categories = ['Fire', 'Accident', 'Crime', 'Medical'];

  //   useEffect(() => {
  //     (async () => {
  //       let { status } = await Location.requestForegroundPermissionsAsync();
  //       if (status !== 'granted') {
  //         Alert.alert('Permission Denied', 'We need your location to send emergency help.');
  //         return;
  //       }
  //       let currentLocation = await Location.getCurrentPositionAsync({});
  //       setLocation({
  //         lat: currentLocation.coords.latitude,
  //         lng: currentLocation.coords.longitude,
  //       });
  //     })();
  //   }, []);

  //   const takePhoto = async () => {
  //     const { status } = await ImagePicker.requestCameraPermissionsAsync();
  //     if (status !== 'granted') {
  //       Alert.alert('Permission Denied', 'Camera access is required to take photos.');
  //       return;
  //     }

  //     let result = await ImagePicker.launchCameraAsync({
  //       mediaTypes: ImagePicker.MediaTypeOptions.Images,
  //       quality: 0.5,
  //       base64: true,
  //     });

  //     if (!result.canceled) {
  //       setImage(result.assets[0]);
  //     }
  //   };

  //   // 3. The logic to send the alert over the internet
  //   const sendAlert = async () => {
  //     // Prevent sending if we don't have GPS yet
  //     if (!location) {
  //       Alert.alert('Hold on', 'Still fetching your exact GPS location...');
  //       return;
  //     }

  //     // Start the loading spinner
  //     setLoading(true);

  //     // Package the data up neatly
  //     const payload = {
  //       type: category,
  //       lat: location.lat,
  //       lng: location.lng,
  //       imageBase64: image ? image.base64 : null,
  //     };

  //     try {
  //       // We try to talk to our server (We will build this server next!)
  //       // Right now, this is a fake URL so it will intentionally fail to test our SMS backup
  //       const response = await fetch('http://192.168.31.200:3002/api/incidents', {
  //         method: 'POST',
  //         headers: { 'Content-Type': 'application/json' },
  //         body: JSON.stringify(payload),
  //       });

  //       if (response.ok) {
  //         Alert.alert('SUCCESS', 'Emergency services have been notified!');
  //       } else {
  //         throw new Error('Server Error');
  //       }
  //     } catch (error) {
  //       // 4. If the internet fails, we catch the error and run our backup plan
  //       console.log('Internet failed. Starting SMS backup...');
  //       triggerOfflineFallback();
  //     } finally {
  //       // Stop the loading spinner
  //       setLoading(false);
  //     }
  //   };

  //   // 5. The Offline Fallback function
  //   const triggerOfflineFallback = async () => {
  //     const isAvailable = await SMS.isAvailableAsync();
  //     if (isAvailable && location) {
  //       // Create a short, critical message
  //       const message = `EMERGENCY: ${category} at Lat: ${location.lat.toFixed(4)}, Lng: ${location.lng.toFixed(4)}. Need immediate help!`;
        
  //       // Open the phone's SMS app with the message pre-typed to '112' (India's emergency number)
  //       const { result } = await SMS.sendSMSAsync(['112'], message);
        
  //       if (result === 'sent') {
  //         Alert.alert('Offline Mode', 'Emergency request sent via SMS!');
  //       }
  //     } else {
  //       Alert.alert('Critical Error', 'No internet and SMS is unavailable on this device.');
  //     }
  //   };

  //   return (
  //     <View style={styles.container}>
  //       <Text style={styles.header}>Disaster Reporter</Text>

  //       <Text style={styles.subHeader}>1. Select Emergency Type:</Text>
  //       <View style={styles.categoryContainer}>
  //         {categories.map((item) => (
  //           <TouchableOpacity
  //             key={item}
  //             style={[styles.categoryBtn, category === item && styles.categoryBtnActive]}
  //             onPress={() => setCategory(item)}
  //           >
  //             <Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>
  //               {item}
  //             </Text>
  //           </TouchableOpacity>
  //         ))}
  //       </View>

  //       <TouchableOpacity style={styles.cameraBtn} onPress={takePhoto}>
  //         <Text style={styles.cameraBtnText}>📷 2. Take Photo (Optional)</Text>
  //       </TouchableOpacity>

  //       {image && (
  //         <Image source={{ uri: image.uri }} style={styles.previewImage} />
  //       )}

  //       {location ? (
  //         <Text style={styles.locationText}>
  //           📍 GPS Locked: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
  //         </Text>
  //       ) : (
  //         <Text style={styles.locationText}>📍 Locating satellites...</Text>
  //       )}

  //       {/* 6. The Panic Button now shows a loading spinner when pressed */}
  //       <TouchableOpacity style={styles.panicBtn} onPress={sendAlert} disabled={loading}>
  //         {loading ? (
  //           <ActivityIndicator color="#fff" />
  //         ) : (
  //           <Text style={styles.panicBtnText}>🚨 3. SEND EMERGENCY ALERT</Text>
  //         )}
  //       </TouchableOpacity>
  //     </View>
  //   );
  // }

  // const styles = StyleSheet.create({
  //   container: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#f8f9fa', marginTop: 40 },
  //   header: { fontSize: 28, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: '#1a1a1a' },
  //   subHeader: { fontSize: 16, marginBottom: 10, color: '#333', fontWeight: 'bold' },
  //   categoryContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 20 },
  //   categoryBtn: { padding: 12, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, width: '48%', marginBottom: 10, alignItems: 'center', backgroundColor: '#fff' },
  //   categoryBtnActive: { backgroundColor: '#0056b3', borderColor: '#0056b3' },
  //   categoryText: { color: '#333', fontWeight: '600' },
  //   categoryTextActive: { color: '#fff' },
  //   cameraBtn: { backgroundColor: '#e0e0e0', padding: 15, borderRadius: 8, alignItems: 'center', marginBottom: 20 },
  //   cameraBtnText: { fontSize: 16, fontWeight: '600', color: '#333' },
  //   previewImage: { width: '100%', height: 200, borderRadius: 8, marginBottom: 20 },
  //   locationText: { textAlign: 'center', marginBottom: 20, color: '#28a745', fontWeight: 'bold', fontSize: 16 },
  //   panicBtn: { backgroundColor: '#dc3545', padding: 20, borderRadius: 12, alignItems: 'center', elevation: 5 },
  //   panicBtnText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  // });

