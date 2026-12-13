import React, { useState, useCallback } from 'react';
import AiVoiceIdentification from './AiVoiceIdentification.jsx';
import IndependentAudioPlayers from './IndependentAudioPlayers.jsx';

/**
 * Self-contained AI Voice Identification tab workspace:
 * 1. In front: Start Listening / Stop Listening / Reset, waveform & AI classification portrait
 * 2. Below: Voice Regulation Controls + Original Message Audio & Recovered Demodulated Audio
 *    driven directly from the listening voice recording.
 */
export default function AiVoiceIdSection() {
  const [listeningVoice, setListeningVoice] = useState(null);

  const handleVoiceRecorded = useCallback((playbackAudio) => {
    setListeningVoice(playbackAudio);
  }, []);

  const handleVoiceReset = useCallback(() => {
    setListeningVoice(null);
  }, []);

  return (
    <div className="w-full flex-1 flex flex-col gap-5">
      <AiVoiceIdentification
        defaultExpanded
        onVoiceRecorded={handleVoiceRecorded}
        onVoiceReset={handleVoiceReset}
      />
      <IndependentAudioPlayers listeningVoice={listeningVoice} />
    </div>
  );
}
