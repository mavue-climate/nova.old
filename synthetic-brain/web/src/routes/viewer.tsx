import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { LiveKitViewer } from '../components/LiveKitViewer'

export const Route = createFileRoute('/viewer')({
  component: ViewerPage,
})

function ViewerPage() {
  // LiveKit configuration - you can also load these from environment variables
  // or from URL query parameters
  const [config, setConfig] = useState({
    serverUrl: import.meta.env.VITE_LIVEKIT_URL || 'wss://your-livekit-server.livekit.cloud',
    token: import.meta.env.VITE_LIVEKIT_TOKEN || '',
  })
  
  const [showConfig, setShowConfig] = useState(!config.token)

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault()
    setShowConfig(false)
  }

  if (showConfig) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-6">
        <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-8 w-full max-w-md">
          <h1 className="text-2xl font-bold text-white mb-6">LiveKit Viewer</h1>
          <p className="text-gray-400 mb-6">
            Enter your LiveKit connection details to view the stream from your Python producer.
          </p>
          
          <form onSubmit={handleConnect} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                LiveKit Server URL
              </label>
              <input
                type="text"
                value={config.serverUrl}
                onChange={(e) => setConfig({ ...config, serverUrl: e.target.value })}
                placeholder="wss://your-server.livekit.cloud"
                className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Access Token
              </label>
              <textarea
                value={config.token}
                onChange={(e) => setConfig({ ...config, token: e.target.value })}
                placeholder="Paste your LiveKit access token here..."
                rows={4}
                className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 font-mono text-sm"
              />
              <p className="text-xs text-gray-500 mt-2">
                Generate a token using: <code className="bg-slate-700 px-1 rounded">./generate_token.sh viewer your-room</code>
              </p>
            </div>
            
            <button
              type="submit"
              disabled={!config.serverUrl || !config.token}
              className="w-full py-3 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
            >
              Connect
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-white">LiveKit Stream Viewer</h1>
          <button
            onClick={() => setShowConfig(true)}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
          >
            Settings
          </button>
        </div>
        
        <div className="h-[calc(100vh-140px)]">
          <LiveKitViewer serverUrl={config.serverUrl} token={config.token} />
        </div>
      </div>
    </div>
  )
}
