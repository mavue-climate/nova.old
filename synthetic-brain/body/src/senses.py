"""
Senses Module - Platform Detection & Camera
============================================
Detects hardware platform (Mac/PC vs Raspberry Pi) and provides camera access.
"""

import platform
import asyncio
from typing import Optional

# Detect hardware platform
# ARM architecture excluding macOS (Apple Silicon)
IS_PI = (
    ("aarch64" in platform.machine() or "arm" in platform.machine())
    and platform.system() != "Darwin"
)

PLATFORM_NAME = "Raspberry Pi" if IS_PI else "Mac/PC"


class Eyes:
    """
    Camera capture - automatically uses the right method for each platform.
    - Raspberry Pi: libcamera-still (lightweight, no OpenCV needed)
    - Mac/PC: OpenCV
    """
    
    def __init__(self):
        print(f"📷 Eyes: Initializing on {PLATFORM_NAME}")
        self.cam = None
        self._setup_camera()
    
    def _setup_camera(self):
        """Initialize camera based on platform."""
        if IS_PI:
            # Pi: libcamera handles capture per-frame, no init needed
            print("📷 Eyes: Using libcamera (Raspberry Pi)")
        else:
            # Mac/PC: OpenCV webcam
            try:
                import cv2
                self.cam = cv2.VideoCapture(0)
                if self.cam.isOpened():
                    print("📷 Eyes: Using OpenCV webcam")
                else:
                    print("⚠️  Eyes: Could not open webcam")
                    self.cam = None
            except ImportError:
                print("⚠️  Eyes: OpenCV not installed (pip install opencv-python)")
                self.cam = None
    
    async def capture_frame(self) -> Optional[bytes]:
        """
        Capture a single frame from the camera.
        
        Returns:
            JPEG bytes, or None if capture fails
        """
        if IS_PI:
            return await self._capture_pi()
        else:
            return self._capture_opencv()
    
    async def _capture_pi(self) -> Optional[bytes]:
        """Capture using libcamera on Raspberry Pi."""
        try:
            proc = await asyncio.create_subprocess_exec(
                "libcamera-still",
                "-o", "-",           # Output to stdout
                "-t", "1",           # Minimal timeout
                "-n",                # No preview
                "--width", "640",
                "--height", "480",
                "-q", "70",          # JPEG quality (lower = smaller)
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL
            )
            stdout, _ = await proc.communicate()
            
            if proc.returncode == 0 and stdout:
                return stdout
            return None
            
        except FileNotFoundError:
            print("⚠️  Eyes: libcamera-still not found")
            return None
        except Exception as e:
            print(f"⚠️  Eyes: Pi camera error: {e}")
            return None
    
    def _capture_opencv(self) -> Optional[bytes]:
        """Capture using OpenCV on Mac/PC."""
        if self.cam is None:
            return None
        
        try:
            import cv2
            ret, frame = self.cam.read()
            if ret:
                _, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
                return buffer.tobytes()
            return None
        except Exception as e:
            print(f"⚠️  Eyes: Webcam error: {e}")
            return None
    
    def cleanup(self):
        """Release camera resources."""
        if self.cam is not None:
            self.cam.release()
            print("📷 Eyes: Released")


# Quick test
if __name__ == "__main__":
    import asyncio
    
    async def test():
        print(f"Platform: {PLATFORM_NAME}")
        print(f"IS_PI: {IS_PI}")
        
        eyes = Eyes()
        
        print("\nCapturing frame...")
        frame = await eyes.capture_frame()
        
        if frame:
            print(f"✅ Captured {len(frame)} bytes")
            with open("test_frame.jpg", "wb") as f:
                f.write(frame)
            print("💾 Saved to test_frame.jpg")
        else:
            print("❌ Failed to capture")
        
        eyes.cleanup()
    
    asyncio.run(test())
