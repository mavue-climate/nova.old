import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useEffect, useState } from "react";

interface VoiceInterfaceProps {
  onWakeWordDetected: () => void;
  isEnabled: boolean;
}

export function useVoiceInterface({ onWakeWordDetected, isEnabled }: VoiceInterfaceProps) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);

  // ✅ Create recorder with the built-in HIGH_QUALITY preset
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const isRecording = recorderState?.isRecording ?? false;

  // ✅ Check and request permission
  const checkPermission = async () => {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        setPermissionGranted(false);
        setError("Microphone permission denied. Please enable it in settings.");
        return false;
      }
      setPermissionGranted(true);
      setError(null);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown permission error";
      setError(`Permission error: ${msg}`);
      setPermissionGranted(false);
      return false;
    }
  };

  // ✅ Initialize audio when enabled
  useEffect(() => {
    const init = async () => {
      if (!isEnabled) {
        setIsListening(false);
        if (isRecording) {
          await recorder.stop();
        }
        return;
      }

      const granted = await checkPermission();
      if (granted) {
        await setAudioModeAsync({
          playsInSilentMode: true,
          allowsRecording: true,
        });
        console.log("Audio mode set and permission granted");
      }
    };

    init();

    return () => {
      recorder.stop().catch(() => {});
    };
  }, [isEnabled]);

  // ✅ Start recording
  const startRecording = async () => {
    try {
      if (!permissionGranted) {
        const ok = await checkPermission();
        if (!ok) throw new Error("Microphone permission required.");
      }

      if (isRecording) {
        await recorder.stop();
      }

      console.log("Preparing recorder...");
      await recorder.prepareToRecordAsync();
      console.log("Starting recording...");
      recorder.record();

      setIsListening(true);
      setError(null);
      console.log("Recording started");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown recording error";
      setError(`Failed to start recording: ${msg}`);
      console.error("Recording start error:", err);
      setIsListening(false);
    }
  };

  // ✅ Stop recording
  const stopRecording = async () => {
    try {
      if (!isRecording) return;
      console.log("Stopping recording...");
      await recorder.stop();
      setIsListening(false);
      console.log("Recording stopped. URI:", recorder.uri);
      return recorder.uri;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown stop error";
      setError(`Failed to stop recording: ${msg}`);
      console.error("Recording stop error:", err);
      setIsListening(false);
    }
  };

  // ✅ Simulated wake word trigger
  const simulateWakeWord = async () => {
    if (isEnabled && permissionGranted) {
      console.log("Wake word simulated!");
      if (!isRecording) {
        await startRecording();
      }
      onWakeWordDetected();
    }
  };

  return {
    isListening,
    isRecording,
    permissionGranted,
    error,
    startRecording,
    stopRecording,
    requestPermission: checkPermission,
    simulateWakeWord,
  };
}
