import { getConversationId } from "@/utils/conversationStorage";
import {
  createAudioPlayer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState
} from "expo-audio";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";

// Helper function to play OpenAI TTS audio data URLs
const playOpenAIAudio = async (audioDataUrl: string): Promise<void> => {
  try {
    if (Platform.OS === 'web') {
      // On web, use the native Audio API
      const audio = new Audio(audioDataUrl);
      await audio.play();
      console.log("OpenAI TTS audio played successfully on web");
    } else {
      // On native platforms, use expo-audio createAudioPlayer
      const player = createAudioPlayer({ uri: audioDataUrl });
      await player.play();
      console.log("OpenAI TTS audio played successfully on native");

      // Clean up the player after playback
      player.addListener('playbackStatusUpdate', (status: any) => {
        if (status.didJustFinish) {
          player.release();
        }
      });
    }
  } catch (error) {
    console.warn("Failed to play OpenAI TTS audio:", error);
    throw error;
  }
};

// ✅ Your deployed n8n webhook URL
const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function SmartGlassesScreen() {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] = useMicrophonePermissions();

  const [isRecording, setIsRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [caption, setCaption] = useState('Say: "Hey Nova, what do I check for this car?"');
  const [isListening, setIsListening] = useState(false);

  const cameraRef = useRef<CameraView>(null);

  // ✅ Create recorder using expo-audio
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);


  useEffect(() => {
    setupAudio();
    requestPermissions();
  }, []);


  const setupAudio = async () => {
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        console.warn("Microphone permission not granted");
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
    } catch (error) {
      console.error("Error setting up audio:", error);
    }
  };

  const requestPermissions = async () => {
    if (!cameraPermission?.granted) await requestCameraPermission();
    if (!microphonePermission?.granted) await requestMicrophonePermission();
  };

  // ✅ Start recording
  const startRecording = async () => {
    try {
      setIsRecording(true);
      setIsListening(true);
      setCaption("Listening...");

      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (error) {
      console.error("Failed to start recording:", error);
      setCaption("Microphone error. Please check permissions.");
      setIsRecording(false);
      setIsListening(false);
    }
  };

  // ✅ Stop recording and send to backend
  const stopRecordingAndSend = async (alsoSnap = false) => {
    try {
      if (!recorderState?.isRecording) return;

      setLoading(true);
      setIsListening(false);
      setCaption("Thinking…");

      await recorder.stop();
      const uri = recorder.uri;
      setIsRecording(false);

      if (!uri) {
        setCaption("Recording failed. Please try again.");
        setLoading(false);
        return;
      }

      // Get conversation ID
      const conversationId = await getConversationId();
      console.log('Using conversation ID:', conversationId);

      // Optional: take photo if requested
      let imageUri: string | undefined;
      if (alsoSnap && cameraRef.current) {
        try {
          const photo = await cameraRef.current.takePictureAsync({
            quality: 0.6,
            base64: false,
          });
          imageUri = photo?.uri;
        } catch (err) {
          console.warn("Photo capture failed:", err);
        }
      }

      // Build form data for backend
      const formData = new FormData();
      formData.append("conversationId", conversationId);
      formData.append("audio", {
        uri,
        type: "audio/m4a",
        name: "audio.m4a",
      } as any);

      if (imageUri) {
        formData.append("image", {
          uri: imageUri,
          type: "image/jpeg",
          name: "frame.jpg",
        } as any);
      }

      formData.append(
        "meta",
        JSON.stringify({
          timestamp: new Date().toISOString(),
          platform: Platform.OS,
        })
      );

      // ✅ Send to backend webhook endpoint
      const backendUrl = `${API_URL}/webhook`;
      const response = await fetch(backendUrl, {
        method: "POST",
        body: formData,
      });

      console.log("Backend response:", response);

      if (response.ok) {
        const json = await response.json();
        const text = json.text ?? "Sorry, I didn't catch that.";
        setCaption(text);
        playOpenAIAudio(json.audioUrl).catch(err => {
          console.warn("Failed to play proactive audio:", err);
        });
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.error("Error in stopRecordingAndSend:", error);
      setCaption("Processing error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!cameraPermission || !microphonePermission) {
    return (
      <View style={styles.permissionContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.permissionText}>Requesting permissions...</Text>
      </View>
    );
  }

  if (!cameraPermission.granted || !microphonePermission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>
          Nova needs camera and microphone permissions to work.
        </Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermissions}>
          <Text style={styles.permissionButtonText}>Grant Permissions</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      <StatusBar style="light" />

      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" mode="picture" />

      {isListening && (
        <View style={styles.listeningIndicator}>
          <View style={styles.listeningDot} />
          <Text style={styles.listeningText}>LISTENING</Text>
        </View>
      )}

      <View style={styles.hudOverlay}>
        <View style={styles.captionContainer}>
          <Text style={styles.captionText}>{caption}</Text>
          {loading && <ActivityIndicator style={styles.loadingIndicator} color="#ffffff" />}
        </View>

        <View style={styles.controlContainer}>
          <TouchableOpacity
            onPressIn={startRecording}
            onPressOut={() => stopRecordingAndSend(true)}
            style={[
              styles.recordButton,
              {
                backgroundColor: loading ? "#666666" : isRecording ? "#ff4d4f" : "#ffffff20",
                opacity: loading ? 0.6 : 1
              },
            ]}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <View style={styles.buttonContent}>
                <View style={[styles.buttonDot, { backgroundColor: isRecording ? "#ffffff" : "transparent" }]} />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  permissionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000",
    padding: 24,
  },
  permissionText: {
    color: "white",
    fontSize: 18,
    textAlign: "center",
    marginBottom: 24,
  },
  permissionButton: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  permissionButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  listeningIndicator: {
    position: "absolute",
    top: Platform.OS === "ios" ? 60 : 40,
    left: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ff4d4f40",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    zIndex: 10,
  },
  listeningDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ff4d4f",
    marginRight: 8,
  },
  listeningText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
  hudOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: Platform.OS === "ios" ? 40 : 20,
    paddingHorizontal: 20,
    zIndex: 5,
  },
  captionContainer: {
    backgroundColor: "#00000080",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 20,
    minHeight: 60,
    justifyContent: "center",
    alignItems: "center",
  },
  captionText: {
    color: "white",
    fontSize: 16,
    textAlign: "center",
    lineHeight: 22,
  },
  loadingIndicator: {
    marginTop: 8,
  },
  controlContainer: {
    flexDirection: "row",
    gap: 16,
    justifyContent: "center",
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  snapButton: {
    backgroundColor: "#ffffff20",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 25,
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  heyNovaButton: {
    backgroundColor: "#00ff8020",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 20,
    marginTop: 12,
    alignItems: "center",
    borderColor: "#00ff80",
    borderWidth: 1,
  },
  heyNovaButtonText: {
    color: "#00ff80",
    fontSize: 14,
    fontWeight: "600",
  },
  notificationIndicator: {
    position: "absolute",
    top: Platform.OS === "ios" ? 100 : 80,
    left: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#007AFF40",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    zIndex: 10,
  },
  notificationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#007AFF",
    marginRight: 8,
  },
  notificationText: {
    color: "white",
    fontSize: 12,
    fontWeight: "600",
  },
  connectionIndicator: {
    position: "absolute",
    top: Platform.OS === "ios" ? 140 : 120,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ff6b3540",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    zIndex: 10,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ff6b35",
    marginRight: 8,
  },
  connectionText: {
    color: "white",
    fontSize: 10,
    fontWeight: "600",
  },
});
