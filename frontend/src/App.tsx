import React, { useState, useCallback, useEffect } from 'react';
import { useAudioCapture } from './hooks/useAudioCapture';
import { useWebSocket, TranscriptMessage } from './hooks/useWebSocket';
import { TranscriptPanel, TranscriptEntry } from './components/TranscriptPanel';
import { ContextPanel } from './components/ContextPanel';
import { RecordingIndicator } from './components/RecordingIndicator';

let entryIdCounter = 0;

function App() {
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [transcriptEntries, setTranscriptEntries] = useState<TranscriptEntry[]>([]);

  const { connect, disconnect, sendAudio, isConnected, lastMessage } = useWebSocket();

  const handleAudioData = useCallback(
    (pcmData: ArrayBuffer) => {
      sendAudio(pcmData);
    },
    [sendAudio]
  );

  const { startCapture, stopCapture, isRecording } = useAudioCapture({
    onAudioData: handleAudioData,
  });

  // Handle incoming transcript messages
  useEffect(() => {
    if (!lastMessage) return;

    const msg: TranscriptMessage = lastMessage;

    if (msg.type === 'transcript') {
      setTranscriptEntries((prev) => {
        // If this is a final result, replace the last interim entry (if any) with the final one
        if (msg.is_final) {
          const lastEntry = prev[prev.length - 1];
          if (lastEntry && !lastEntry.isFinal) {
            return [
              ...prev.slice(0, -1),
              { id: lastEntry.id, text: msg.text, isFinal: true },
            ];
          }
          return [...prev, { id: ++entryIdCounter, text: msg.text, isFinal: true }];
        }

        // Interim result: replace the last interim or add new
        const lastEntry = prev[prev.length - 1];
        if (lastEntry && !lastEntry.isFinal) {
          return [
            ...prev.slice(0, -1),
            { id: lastEntry.id, text: msg.text, isFinal: false },
          ];
        }
        return [...prev, { id: ++entryIdCounter, text: msg.text, isFinal: false }];
      });
    }
  }, [lastMessage]);

  const handleToggleSession = useCallback(async () => {
    if (isSessionActive) {
      stopCapture();
      disconnect();
      setIsSessionActive(false);
    } else {
      connect();
      await startCapture();
      setIsSessionActive(true);
    }
  }, [isSessionActive, startCapture, stopCapture, connect, disconnect]);

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-gray-800 border-b border-gray-700 shrink-0">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold text-white tracking-tight">
            Converse AI
          </h1>
          <RecordingIndicator isRecording={isRecording} />
        </div>

        <div className="flex items-center space-x-4">
          {isSessionActive && (
            <span
              className={`text-xs font-medium px-2 py-1 rounded ${
                isConnected
                  ? 'bg-green-900/50 text-green-400'
                  : 'bg-yellow-900/50 text-yellow-400'
              }`}
            >
              {isConnected ? 'Connected' : 'Reconnecting...'}
            </span>
          )}
          <button
            onClick={handleToggleSession}
            className={`px-5 py-2 rounded-lg font-semibold text-sm transition-colors ${
              isSessionActive
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {isSessionActive ? 'Stop Session' : 'Start Session'}
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex flex-1 overflow-hidden p-4 gap-4">
        {/* Transcript panel — 70% */}
        <div className="w-[70%]">
          <TranscriptPanel entries={transcriptEntries} />
        </div>

        {/* Context cards panel — 30% */}
        <div className="w-[30%]">
          <ContextPanel />
        </div>
      </main>
    </div>
  );
}

export default App;
