import React from 'react';

interface RecordingIndicatorProps {
  isRecording: boolean;
}

export const RecordingIndicator: React.FC<RecordingIndicatorProps> = ({ isRecording }) => {
  if (!isRecording) return null;

  return (
    <div className="flex items-center space-x-2">
      <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse-dot" />
      <span className="text-red-400 text-sm font-medium">Recording</span>
    </div>
  );
};
