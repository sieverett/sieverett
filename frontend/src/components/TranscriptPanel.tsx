import React, { useEffect, useRef } from 'react';

export interface TranscriptEntry {
  id: number;
  text: string;
  isFinal: boolean;
}

interface TranscriptPanelProps {
  entries: TranscriptEntry[];
}

export const TranscriptPanel: React.FC<TranscriptPanelProps> = ({ entries }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  return (
    <div className="flex flex-col h-full bg-gray-800 rounded-lg border border-gray-700">
      <div className="px-4 py-3 border-b border-gray-700">
        <h2 className="text-lg font-semibold text-gray-200">Live Transcript</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {entries.length === 0 ? (
          <p className="text-gray-500 text-center mt-8">
            Start a session to see the live transcript...
          </p>
        ) : (
          entries.map((entry) => (
            <p
              key={entry.id}
              className={
                entry.isFinal
                  ? 'text-white leading-relaxed'
                  : 'text-gray-400 italic leading-relaxed'
              }
            >
              {entry.text}
            </p>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};
