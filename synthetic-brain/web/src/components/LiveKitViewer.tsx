import {
    isTrackReference,
    RoomAudioRenderer,
    RoomContext,
    useParticipants,
    useRoomContext,
    useTracks,
    VideoTrack,
} from '@livekit/components-react'
import '@livekit/components-styles'
import { ConnectionState, Room, Track } from 'livekit-client'
import { useEffect, useState } from 'react'

interface LiveKitViewerProps {
  serverUrl: string
  token: string
}

function VideoDisplay() {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: false },
      { source: Track.Source.Microphone, withPlaceholder: false },
    ],
    { onlySubscribed: true }
  )

  const videoTracks = tracks.filter(
    (track) => track.source === Track.Source.Camera && isTrackReference(track)
  )

  const participants = useParticipants()

  if (videoTracks.length === 0) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-800 rounded-lg">
        <div className="text-center">
          <div className="animate-pulse text-cyan-400 text-lg mb-2">
            Waiting for video stream...
          </div>
          <div className="text-gray-400 text-sm">
            {participants.length} participant(s) in room
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-4 h-full">
      {videoTracks.map((trackRef) =>
        isTrackReference(trackRef) ? (
          <div
            key={trackRef.publication.trackSid}
            className="relative bg-slate-900 rounded-lg overflow-hidden"
          >
            <VideoTrack
              trackRef={trackRef}
              className="w-full h-full object-contain"
            />
            <div className="absolute bottom-2 left-2 bg-black/50 px-2 py-1 rounded text-white text-sm">
              {trackRef.participant.identity || 'Unknown'}
            </div>
          </div>
        ) : null
      )}
    </div>
  )
}

function ConnectionStatus() {
  const room = useRoomContext()
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    room.state
  )

  useEffect(() => {
    const handleStateChange = (state: ConnectionState) => {
      setConnectionState(state)
    }

    room.on('connectionStateChanged', handleStateChange)
    return () => {
      room.off('connectionStateChanged', handleStateChange)
    }
  }, [room])

  const stateColors: Record<ConnectionState, string> = {
    [ConnectionState.Connected]: 'bg-green-500',
    [ConnectionState.Connecting]: 'bg-yellow-500',
    [ConnectionState.Disconnected]: 'bg-red-500',
    [ConnectionState.Reconnecting]: 'bg-orange-500',
    [ConnectionState.SignalReconnecting]: 'bg-orange-500',
  }

  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-3 h-3 rounded-full ${stateColors[connectionState] || 'bg-gray-500'}`}
      />
      <span className="text-sm text-gray-300 capitalize">
        {connectionState}
      </span>
    </div>
  )
}

export function LiveKitViewer({ serverUrl, token }: LiveKitViewerProps) {
  const [room] = useState(
    () =>
      new Room({
        adaptiveStream: true,
        dynacast: true,
      })
  )
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true

    const connect = async () => {
      try {
        if (mounted) {
          await room.connect(serverUrl, token)
          setIsConnected(true)
          setError(null)
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to connect')
          setIsConnected(false)
        }
      }
    }

    connect()

    return () => {
      mounted = false
      room.disconnect()
    }
  }, [room, serverUrl, token])

  if (error) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-900 rounded-lg p-8">
        <div className="text-center">
          <div className="text-red-400 text-lg mb-2">Connection Error</div>
          <div className="text-gray-400 text-sm">{error}</div>
        </div>
      </div>
    )
  }

  if (!isConnected) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-900 rounded-lg p-8">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full mx-auto mb-4" />
          <div className="text-gray-300">Connecting to LiveKit...</div>
        </div>
      </div>
    )
  }

  return (
    <RoomContext.Provider value={room}>
      <div
        data-lk-theme="default"
        className="h-full flex flex-col bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <h2 className="text-white font-semibold">Live Stream</h2>
          <ConnectionStatus />
        </div>

        <div className="flex-1 p-4">
          <VideoDisplay />
        </div>

        {/* RoomAudioRenderer handles all room audio automatically */}
        <RoomAudioRenderer />
      </div>
    </RoomContext.Provider>
  )
}

export default LiveKitViewer
