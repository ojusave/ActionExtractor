import zoomSdk from '@zoom/appssdk';
import agentActions from './agent-actions.js';

(async () => {
    try {
        const configResponse = await zoomSdk.config({
            capabilities: ['startRTMS', 'stopRTMS'],
        });

        console.debug('Zoom JS SDK Configuration', configResponse);

        // Add WebSocket connection for transcripts
        const transcriptDisplay = document.getElementById('transcript-display');
        if (transcriptDisplay) {
          const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          const wsUrl = `${wsProtocol}//${window.location.host}/transcript-ws`;
          console.log('Connecting to transcript WebSocket:', wsUrl);
          const ws = new WebSocket(wsUrl);

          ws.onopen = () => {
            console.log('Transcript WebSocket connected.');
            transcriptDisplay.innerHTML = '<p>Connected. Waiting for transcripts...</p>';
          };

          ws.onmessage = (event) => {
            console.log('Transcript message received:', event.data);
            
            // Process the message for both transcript display and action items
            try {
                const data = JSON.parse(event.data);
                if (data.type === 'actionConfirmation') {
                    agentActions.processTranscriptMessage(event.data);
                } else {
                    // Regular transcript message
                    const p = document.createElement('p');
                    p.textContent = event.data;
                    transcriptDisplay.appendChild(p);
                }
            } catch (e) {
                // Not a JSON message, treat as regular transcript
                const p = document.createElement('p');
                p.textContent = event.data;
                transcriptDisplay.appendChild(p);
            }
            
            // Auto-scroll transcript display
            transcriptDisplay.scrollTop = transcriptDisplay.scrollHeight;
          };

          ws.onerror = (error) => {
            console.error('Transcript WebSocket error:', error);
            transcriptDisplay.innerHTML = '<p>Error connecting to transcript service.</p>';
          };

          ws.onclose = () => {
            console.log('Transcript WebSocket closed.');
            // You might want to add retry logic here
          };
        } else {
          console.error('Transcript display element not found!');
        }

        const { runningContext } = configResponse;
        if (runningContext === 'inMeeting') {
            const rtmsResponse = await zoomSdk.callZoomApi('startRTMS');
            console.debug('RTMS Start Response:', rtmsResponse);
        }
    } catch (e) {
        console.error('Error in Zoom SDK:', e);
    }
})();
