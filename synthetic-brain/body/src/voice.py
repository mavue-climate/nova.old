"""
Voice Module - Audio Output Handler
===================================
This file handles audio output (text-to-speech playback) from the Brain.
Receives audio tracks from LiveKit and plays them through the speaker.
"""

import asyncio
import struct
from typing import Optional
from livekit import rtc


class Voice:
    """
    Audio output handler for playing Brain responses.
    Receives audio frames from LiveKit and plays through speakers.
    """
    
    # Audio settings (LiveKit typically sends 48kHz stereo, but we'll handle what we get)
    DEFAULT_SAMPLE_RATE = 48000
    DEFAULT_CHANNELS = 1
    FRAMES_PER_BUFFER = 960  # 20ms at 48kHz
    
    def __init__(self):
        """Initialize the Voice output system."""
        self.pa = None
        self.output_stream = None
        self.current_track: Optional[rtc.AudioTrack] = None
        self.is_playing = False
        self._audio_task: Optional[asyncio.Task] = None
        
        self._setup_audio_output()
    
    def _setup_audio_output(self):
        """Initialize PyAudio for speaker output."""
        try:
            import pyaudio
            
            self.pa = pyaudio.PyAudio()
            print("🔊 Voice: Audio output system initialized")
            
        except Exception as e:
            print(f"⚠️  Voice: Failed to initialize audio output: {e}")
            self.pa = None
    
    def _open_output_stream(self, sample_rate: int, channels: int):
        """Open an output stream with the given parameters."""
        if self.pa is None:
            return False
        
        try:
            import pyaudio
            
            # Close existing stream if open
            if self.output_stream is not None:
                self.output_stream.close()
            
            self.output_stream = self.pa.open(
                rate=sample_rate,
                channels=channels,
                format=pyaudio.paInt16,
                output=True,
                frames_per_buffer=self.FRAMES_PER_BUFFER
            )
            print(f"🔊 Voice: Output stream opened ({sample_rate}Hz, {channels}ch)")
            return True
            
        except Exception as e:
            print(f"⚠️  Voice: Failed to open output stream: {e}")
            return False
    
    async def play_audio_track(self, track: rtc.AudioTrack):
        """
        Start playing audio from a LiveKit audio track.
        
        Args:
            track: The LiveKit AudioTrack to play
        """
        if self.pa is None:
            print("⚠️  Voice: Cannot play - audio output not initialized")
            return
        
        # Stop any existing playback
        await self.stop()
        
        self.current_track = track
        self.is_playing = True
        
        print("🔊 Voice: Starting audio playback from Brain...")
        
        # Create audio stream to receive frames
        audio_stream = rtc.AudioStream(track)
        
        # Start the playback task
        self._audio_task = asyncio.create_task(
            self._playback_loop(audio_stream)
        )
    
    async def _playback_loop(self, audio_stream: rtc.AudioStream):
        """
        Main loop for receiving and playing audio frames.
        
        Args:
            audio_stream: The LiveKit AudioStream to read from
        """
        stream_opened = False
        frame_count = 0
        total_bytes = 0
        
        try:
            print("🔊 Voice: Waiting for audio frames...")
            
            async for frame_event in audio_stream:
                if not self.is_playing:
                    print("🔊 Voice: Playback stopped by flag")
                    break
                
                frame: rtc.AudioFrame = frame_event.frame
                frame_count += 1
                
                # Debug: Log first few frames and then periodically
                if frame_count <= 5 or frame_count % 100 == 0:
                    print(f"🔊 Voice: Frame #{frame_count} - {frame.sample_rate}Hz, {frame.num_channels}ch, samples={frame.samples_per_channel}, data_len={len(frame.data)}")
                
                # Extra debug for first frame and periodically check for audio
                if frame_count == 1:
                    import numpy as np
                    print(f"   DEBUG: frame.data type = {type(frame.data)}")
                    audio_bytes = frame.data.tobytes()
                    print(f"   DEBUG: tobytes() length = {len(audio_bytes)}")
                    samples_arr = np.frombuffer(audio_bytes, dtype=np.int16)
                    print(f"   DEBUG: First 10 samples: {samples_arr[:10]}")
                    print(f"   DEBUG: Max amplitude: {np.max(np.abs(samples_arr))}")
                
                # Check every 50 frames if we got real audio yet
                if frame_count % 50 == 0:
                    import numpy as np
                    samples_arr = np.frombuffer(frame.data.tobytes(), dtype=np.int16)
                    max_amp = np.max(np.abs(samples_arr))
                    if max_amp > 0:
                        print(f"   🔊 AUDIO DETECTED at frame #{frame_count}! Max amplitude: {max_amp}")
                
                # Open output stream with correct parameters on first frame
                if not stream_opened:
                    print(f"🔊 Voice: First frame received! Opening output stream...")
                    print(f"   Sample rate: {frame.sample_rate}Hz")
                    print(f"   Channels: {frame.num_channels}")
                    print(f"   Samples per frame: {frame.samples_per_channel}")
                    
                    if self._open_output_stream(frame.sample_rate, frame.num_channels):
                        stream_opened = True
                    else:
                        print("⚠️  Voice: Could not open output stream")
                        break
                
                # Convert audio frame to bytes and play DIRECTLY (no executor)
                audio_data = frame.data.tobytes()
                total_bytes += len(audio_data)
                
                # Write to speaker directly - PyAudio write is fast enough for real-time
                if self.output_stream is not None:
                    self.output_stream.write(audio_data)
            
            print(f"🔊 Voice: Stream ended after {frame_count} frames ({total_bytes} bytes)")
                    
        except asyncio.CancelledError:
            print(f"🔊 Voice: Playback cancelled after {frame_count} frames")
        except Exception as e:
            print(f"⚠️  Voice: Playback error after {frame_count} frames: {e}")
            import traceback
            traceback.print_exc()
        finally:
            self.is_playing = False
            print(f"🔊 Voice: Playback ended (total: {frame_count} frames, {total_bytes} bytes)")
    
    async def stop(self):
        """Stop current audio playback."""
        self.is_playing = False
        
        if self._audio_task is not None:
            self._audio_task.cancel()
            try:
                await self._audio_task
            except asyncio.CancelledError:
                pass
            self._audio_task = None
        
        self.current_track = None
    
    def cleanup(self):
        """Release all audio resources."""
        self.is_playing = False
        
        if self.output_stream is not None:
            self.output_stream.close()
            self.output_stream = None
        
        if self.pa is not None:
            self.pa.terminate()
            self.pa = None
        
        print("🔊 Voice: Audio output released")


# Allow testing this module directly
if __name__ == "__main__":
    import numpy as np
    
    async def test():
        """Test the voice output with a simple tone."""
        voice = Voice()
        
        if voice.pa is None:
            print("❌ Audio output not available")
            return
        
        print("\n🔊 Testing speaker output with a 440Hz tone...")
        
        # Generate a simple test tone
        import pyaudio
        
        sample_rate = 48000
        duration = 2  # seconds
        frequency = 440  # Hz (A4 note)
        
        # Open output stream
        if not voice._open_output_stream(sample_rate, 1):
            print("❌ Could not open output stream")
            voice.cleanup()
            return
        
        # Generate sine wave
        t = np.linspace(0, duration, int(sample_rate * duration), False)
        tone = np.sin(2 * np.pi * frequency * t)
        
        # Convert to 16-bit PCM
        audio_data = (tone * 32767).astype(np.int16).tobytes()
        
        print(f"🔊 Playing {frequency}Hz tone for {duration}s...")
        
        # Play the tone
        voice.output_stream.write(audio_data)
        
        print("✅ Tone playback complete")
        voice.cleanup()
    
    asyncio.run(test())
